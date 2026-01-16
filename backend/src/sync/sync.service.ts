import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Order, SyncLog, ShippingFeeLog } from '../database/entities';
import { OrderStatus, SyncDirection } from '../database/enums';
import { CourierStatusUpdateDto } from '../webhooks/dto';
import { WebhookProducer } from '../queue/producers/webhook.producer';
import { EventsGateway } from '../gateway/events.gateway';

@Injectable()
export class SyncService {
    private readonly logger = new Logger(SyncService.name);

    constructor(
        @InjectRepository(Order)
        private orderRepo: Repository<Order>,
        @InjectRepository(SyncLog)
        private syncLogRepo: Repository<SyncLog>,
        @InjectRepository(ShippingFeeLog)
        private shippingFeeLogRepo: Repository<ShippingFeeLog>,
        private dataSource: DataSource,
        private webhookProducer: WebhookProducer,
        private eventsGateway: EventsGateway,
    ) { }

    /**
     * Handle order creation from Shopify
     */
    async handleOrderCreate(payload: Record<string, unknown>): Promise<Order> {
        const shopifyId = String(payload.id);
        this.logger.log(`Creating order from Shopify: ${shopifyId}`);

        // Check if order already exists
        const existing = await this.orderRepo.findOne({ where: { shopifyId } });
        if (existing) {
            this.logger.log(`Order ${shopifyId} already exists, skipping create`);
            return existing;
        }

        const order = this.orderRepo.create({
            id: uuidv4(),
            shopifyId,
            shopifyOrderNumber: String(payload.order_number || ''),
            shippingAddress: this.extractShippingAddress(payload),
            status: OrderStatus.PENDING,
            shippingFee: this.extractShippingFee(payload),
            totalPrice: parseFloat(String(payload.total_price || '0')),
            customerEmail: this.extractCustomerEmail(payload),
            customerName: this.extractCustomerName(payload),
            lastEventTimestamp: Date.now(),
            rawShopifyData: payload,
        });

        await this.orderRepo.save(order);

        // Log the sync
        await this.logSync(order.id, SyncDirection.SHOPIFY_TO_FINCART, 'order_create', null, order);

        // Emit real-time update
        this.eventsGateway.emitOrderUpdate(order);

        this.logger.log(`Order created: ${order.id}`);
        return order;
    }

    /**
     * Handle order update with atomic transaction and out-of-order protection
     */
    async handleOrderUpdate(
        shopifyId: string,
        payload: Record<string, unknown>,
        eventTimestamp: number,
    ): Promise<Order | null> {
        this.logger.log(`Updating order: ${shopifyId}`);

        return this.dataSource.transaction(async (manager) => {
            // Get order with pessimistic lock
            const order = await manager.findOne(Order, {
                where: { shopifyId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!order) {
                // Order doesn't exist yet - this could be an out-of-order event
                // Create the order instead
                this.logger.log(`Order ${shopifyId} not found, creating from update event`);
                return this.handleOrderCreate(payload);
            }

            // Out-of-order check: skip if this event is older than the last processed
            if (eventTimestamp < order.lastEventTimestamp) {
                this.logger.warn(
                    `Out-of-order event ignored for order ${shopifyId}. ` +
                    `Event timestamp: ${eventTimestamp}, Last: ${order.lastEventTimestamp}`,
                );

                await this.logSync(
                    order.id,
                    SyncDirection.SHOPIFY_TO_FINCART,
                    'order_update_skipped',
                    order,
                    order,
                    false,
                    'Out-of-order event',
                );

                return order;
            }

            const previousState = { ...order };
            const newShippingFee = this.extractShippingFee(payload);

            // Update order fields
            order.shippingAddress = this.extractShippingAddress(payload);
            order.shippingFee = newShippingFee;
            order.totalPrice = parseFloat(String(payload.total_price || order.totalPrice));
            order.customerEmail = this.extractCustomerEmail(payload) || order.customerEmail;
            order.customerName = this.extractCustomerName(payload) || order.customerName;
            order.lastEventTimestamp = eventTimestamp;
            order.rawShopifyData = payload;

            // If shipping fee changed, log it atomically
            if (previousState.shippingFee !== newShippingFee) {
                const feeLog = manager.create(ShippingFeeLog, {
                    orderId: order.id,
                    previousAmount: previousState.shippingFee,
                    newAmount: newShippingFee,
                    orderStatus: order.status,
                    reason: 'Shopify webhook update',
                });
                await manager.save(feeLog);
            }

            await manager.save(order);

            // Log the sync
            await this.logSync(
                order.id,
                SyncDirection.SHOPIFY_TO_FINCART,
                'order_update',
                previousState,
                order,
            );

            // Emit real-time update
            this.eventsGateway.emitOrderUpdate(order);

            this.logger.log(`Order updated: ${order.id}`);
            return order;
        });
    }

    /**
     * Handle order fulfilled event
     */
    async handleOrderFulfilled(
        shopifyId: string,
        payload: Record<string, unknown>,
        eventTimestamp: number,
    ): Promise<Order | null> {
        this.logger.log(`Order fulfilled: ${shopifyId}`);

        return this.dataSource.transaction(async (manager) => {
            const order = await manager.findOne(Order, {
                where: { shopifyId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!order) {
                this.logger.warn(`Order not found for fulfillment: ${shopifyId}`);
                return null;
            }

            if (eventTimestamp < order.lastEventTimestamp) {
                this.logger.warn(`Out-of-order fulfillment event ignored for ${shopifyId}`);
                return order;
            }

            const previousState = { ...order };
            order.status = OrderStatus.SHIPPED;
            order.lastEventTimestamp = eventTimestamp;

            await manager.save(order);

            await this.logSync(
                order.id,
                SyncDirection.SHOPIFY_TO_FINCART,
                'order_fulfilled',
                previousState,
                order,
            );

            this.eventsGateway.emitOrderUpdate(order);

            return order;
        });
    }

    /**
     * Handle order cancelled event
     */
    async handleOrderCancelled(
        shopifyId: string,
        payload: Record<string, unknown>,
        eventTimestamp: number,
    ): Promise<Order | null> {
        this.logger.log(`Order cancelled: ${shopifyId}`);

        return this.dataSource.transaction(async (manager) => {
            const order = await manager.findOne(Order, {
                where: { shopifyId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!order) {
                this.logger.warn(`Order not found for cancellation: ${shopifyId}`);
                return null;
            }

            if (eventTimestamp < order.lastEventTimestamp) {
                this.logger.warn(`Out-of-order cancellation event ignored for ${shopifyId}`);
                return order;
            }

            const previousState = { ...order };
            order.status = OrderStatus.CANCELLED;
            order.lastEventTimestamp = eventTimestamp;

            await manager.save(order);

            await this.logSync(
                order.id,
                SyncDirection.SHOPIFY_TO_FINCART,
                'order_cancelled',
                previousState,
                order,
            );

            this.eventsGateway.emitOrderUpdate(order);

            return order;
        });
    }

    /**
     * Handle courier status update with atomic transaction
     */
    async handleCourierStatusUpdate(
        payload: CourierStatusUpdateDto,
    ): Promise<Order | null> {
        this.logger.log(`Courier status update for order: ${payload.orderId}`);

        return this.dataSource.transaction(async (manager) => {
            const order = await manager.findOne(Order, {
                where: { id: payload.orderId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!order) {
                this.logger.warn(`Order not found for courier update: ${payload.orderId}`);
                return null;
            }

            const timestamp = payload.timestamp
                ? new Date(payload.timestamp).getTime()
                : Date.now();

            if (timestamp < order.lastEventTimestamp) {
                this.logger.warn(`Out-of-order courier update ignored for ${payload.orderId}`);
                return order;
            }

            const previousState = { ...order };
            const newStatus = this.mapCourierStatusToOrderStatus(payload.status);

            order.status = newStatus;
            order.trackingInfo = {
                trackingNumber: payload.trackingNumber,
                trackingUrl: payload.trackingUrl,
                carrier: payload.carrier,
                estimatedDelivery: payload.estimatedDelivery,
            };
            order.courierPartnerId = payload.carrier || order.courierPartnerId;
            order.lastEventTimestamp = timestamp;

            await manager.save(order);

            await this.logSync(
                order.id,
                SyncDirection.COURIER_TO_FINCART,
                'courier_status_update',
                previousState,
                order,
            );

            // Queue outbound sync to Shopify
            await this.webhookProducer.addOutboundSyncToQueue(
                order.shopifyId,
                'update_fulfillment',
                {
                    status: newStatus,
                    trackingInfo: order.trackingInfo,
                },
            );

            this.eventsGateway.emitOrderUpdate(order);

            return order;
        });
    }

    /**
     * Update order manually (for UI edits)
     */
    async updateOrderManually(
        orderId: string,
        updates: Partial<Order>,
        clientVersion?: number,
    ): Promise<{ order: Order | null; conflict: boolean; serverVersion?: number }> {
        return this.dataSource.transaction(async (manager) => {
            const order = await manager.findOne(Order, {
                where: { id: orderId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!order) {
                return { order: null, conflict: false };
            }

            // Optimistic locking check
            if (clientVersion !== undefined && order.version !== clientVersion) {
                this.logger.warn(
                    `Version conflict for order ${orderId}. ` +
                    `Client: ${clientVersion}, Server: ${order.version}`,
                );
                return { order, conflict: true, serverVersion: order.version };
            }

            const previousState = { ...order };

            // Apply updates
            if (updates.shippingAddress) {
                order.shippingAddress = updates.shippingAddress;
            }
            if (updates.status) {
                order.status = updates.status;
            }
            if (updates.courierPartnerId) {
                order.courierPartnerId = updates.courierPartnerId;
            }

            order.lastEventTimestamp = Date.now();

            await manager.save(order);

            await this.logSync(
                order.id,
                SyncDirection.FINCART_TO_SHOPIFY,
                'manual_update',
                previousState,
                order,
            );

            // Queue sync to Shopify
            await this.webhookProducer.addOutboundSyncToQueue(
                order.shopifyId,
                'update_order',
                {
                    shippingAddress: order.shippingAddress,
                    status: order.status,
                },
            );

            this.eventsGateway.emitOrderUpdate(order);

            return { order, conflict: false };
        });
    }

    // Helper methods
    private extractShippingAddress(payload: Record<string, unknown>): Order['shippingAddress'] {
        const addr = payload.shipping_address as Record<string, unknown> | undefined;
        return {
            firstName: String(addr?.first_name || ''),
            lastName: String(addr?.last_name || ''),
            address1: String(addr?.address1 || ''),
            address2: String(addr?.address2 || ''),
            city: String(addr?.city || ''),
            province: String(addr?.province || ''),
            country: String(addr?.country || ''),
            zip: String(addr?.zip || ''),
            phone: String(addr?.phone || ''),
        };
    }

    private extractShippingFee(payload: Record<string, unknown>): number {
        const priceSet = payload.total_shipping_price_set as Record<string, unknown> | undefined;
        const shopMoney = priceSet?.shop_money as Record<string, unknown> | undefined;
        return parseFloat(String(shopMoney?.amount || payload.total_shipping || '0'));
    }

    private extractCustomerEmail(payload: Record<string, unknown>): string {
        const customer = payload.customer as Record<string, unknown> | undefined;
        return String(payload.email || customer?.email || '');
    }

    private extractCustomerName(payload: Record<string, unknown>): string {
        const customer = payload.customer as Record<string, unknown> | undefined;
        if (customer) {
            return `${customer.first_name || ''} ${customer.last_name || ''}`.trim();
        }
        return '';
    }

    private mapCourierStatusToOrderStatus(courierStatus: string): OrderStatus {
        const statusMap: Record<string, OrderStatus> = {
            picked_up: OrderStatus.SHIPPED,
            in_transit: OrderStatus.IN_TRANSIT,
            out_for_delivery: OrderStatus.OUT_FOR_DELIVERY,
            delivered: OrderStatus.DELIVERED,
            failed: OrderStatus.FAILED,
            returned: OrderStatus.RETURNED,
        };
        return statusMap[courierStatus.toLowerCase()] || OrderStatus.PROCESSING;
    }

    private async logSync(
        orderId: string,
        direction: SyncDirection,
        eventType: string,
        previousState: Order | Record<string, unknown> | null,
        newState: Order | Record<string, unknown>,
        success = true,
        errorMessage?: string,
    ): Promise<void> {
        const syncLog = this.syncLogRepo.create({
            orderId,
            direction,
            eventType,
            previousState: previousState ? JSON.parse(JSON.stringify(previousState)) : undefined,
            newState: JSON.parse(JSON.stringify(newState)),
            success,
            errorMessage,
        });
        await this.syncLogRepo.save(syncLog);
    }
}
