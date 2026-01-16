import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, FindOptionsWhere } from 'typeorm';
import { Order, SyncLog, WebhookEvent } from '../database/entities';
import { OrderStatus } from '../database/enums';
import { SyncService } from '../sync/sync.service';
import { UpdateOrderDto, OrderQueryDto } from './dto';

@Injectable()
export class OrdersService {
    private readonly logger = new Logger(OrdersService.name);

    constructor(
        @InjectRepository(Order)
        private orderRepo: Repository<Order>,
        @InjectRepository(SyncLog)
        private syncLogRepo: Repository<SyncLog>,
        @InjectRepository(WebhookEvent)
        private webhookEventRepo: Repository<WebhookEvent>,
        private syncService: SyncService,
    ) { }

    /**
     * Get all orders with pagination and filtering
     */
    async findAll(
        query: OrderQueryDto,
    ): Promise<{ orders: Order[]; total: number; page: number; limit: number }> {
        const { status, search, page = 1, limit = 20 } = query;

        const where: FindOptionsWhere<Order> = {};

        if (status) {
            where.status = status;
        }

        if (search) {
            // Search in customer name, email, or order number
            // Note: For production, consider using full-text search
        }

        const [orders, total] = await this.orderRepo.findAndCount({
            where,
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { orders, total, page, limit };
    }

    /**
     * Get a single order by ID
     */
    async findOne(id: string): Promise<Order> {
        const order = await this.orderRepo.findOne({ where: { id } });
        if (!order) {
            throw new NotFoundException(`Order with ID ${id} not found`);
        }
        return order;
    }

    /**
     * Get order by Shopify ID
     */
    async findByShopifyId(shopifyId: string): Promise<Order> {
        const order = await this.orderRepo.findOne({ where: { shopifyId } });
        if (!order) {
            throw new NotFoundException(`Order with Shopify ID ${shopifyId} not found`);
        }
        return order;
    }

    /**
     * Update an order manually (UI edit)
     */
    async update(
        id: string,
        updateOrderDto: UpdateOrderDto,
    ): Promise<{ order: Order; conflict: boolean; serverVersion?: number }> {
        const result = await this.syncService.updateOrderManually(
            id,
            {
                shippingAddress: updateOrderDto.shippingAddress as Order['shippingAddress'],
                status: updateOrderDto.status,
                courierPartnerId: updateOrderDto.courierPartnerId,
            },
            updateOrderDto.clientVersion,
        );

        if (!result.order) {
            throw new NotFoundException(`Order with ID ${id} not found`);
        }

        return { order: result.order, conflict: result.conflict, serverVersion: result.serverVersion };
    }

    /**
     * Get order history (sync logs)
     */
    async getOrderHistory(orderId: string): Promise<{
        order: Order;
        eventCount: number;
        syncLogs: SyncLog[];
        webhookEvents: WebhookEvent[];
    }> {
        const order = await this.findOne(orderId);

        const [syncLogs, webhookEvents] = await Promise.all([
            this.syncLogRepo.find({
                where: { orderId },
                order: { createdAt: 'DESC' },
                take: 50,
            }),
            this.webhookEventRepo.find({
                where: { orderId },
                order: { receivedAt: 'DESC' },
                take: 50,
            }),
        ]);

        return {
            order,
            eventCount: webhookEvents.length,
            syncLogs,
            webhookEvents,
        };
    }

    /**
     * Get order statistics
     */
    async getStatistics(): Promise<{
        total: number;
        byStatus: Record<OrderStatus, number>;
        todayCount: number;
    }> {
        const total = await this.orderRepo.count();

        const statusCounts = await this.orderRepo
            .createQueryBuilder('order')
            .select('order.status', 'status')
            .addSelect('COUNT(*)', 'count')
            .groupBy('order.status')
            .getRawMany();

        const byStatus = Object.values(OrderStatus).reduce(
            (acc, status) => {
                const found = statusCounts.find((s) => s.status === status);
                acc[status] = found ? parseInt(found.count, 10) : 0;
                return acc;
            },
            {} as Record<OrderStatus, number>,
        );

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayCount = await this.orderRepo
            .createQueryBuilder('order')
            .where('order.createdAt >= :today', { today })
            .getCount();

        return { total, byStatus, todayCount };
    }

    /**
     * Get recent orders for dashboard
     */
    async getRecentOrders(limit = 10): Promise<Order[]> {
        return this.orderRepo.find({
            order: { updatedAt: 'DESC' },
            take: limit,
        });
    }
}
