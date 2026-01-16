import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { WebhookEvent } from '../database/entities';
import { EventStatus, WebhookTopic } from '../database/enums';
import { ShopifyWebhookPayloadDto, CourierStatusUpdateDto } from './dto';
import { WebhookProducer } from '../queue/producers/webhook.producer';

@Injectable()
export class WebhooksService {
    private readonly logger = new Logger(WebhooksService.name);

    constructor(
        @InjectRepository(WebhookEvent)
        private webhookEventRepo: Repository<WebhookEvent>,
        private webhookProducer: WebhookProducer,
    ) { }

    /**
     * Generate a unique idempotency key from webhook data
     * Uses SHA256 hash of topic + order_id + timestamp
     */
    private generateIdempotencyKey(
        topic: string,
        orderId: string,
        timestamp: string,
    ): string {
        const data = `${topic}:${orderId}:${timestamp}`;
        return createHash('sha256').update(data).digest('hex');
    }

    /**
     * Handle incoming Shopify webhook with idempotency
     */
    async handleShopifyWebhook(
        topic: WebhookTopic,
        payload: ShopifyWebhookPayloadDto,
    ): Promise<{ accepted: boolean; idempotencyKey: string; message: string }> {
        const orderId = payload.id.toString();
        const timestamp = payload.updated_at || payload.created_at || new Date().toISOString();
        const idempotencyKey = this.generateIdempotencyKey(topic, orderId, timestamp);

        this.logger.log(`Processing webhook: ${topic} for order ${orderId}`);

        // Check for duplicate webhook
        const existing = await this.webhookEventRepo.findOne({
            where: { idempotencyKey },
        });

        if (existing) {
            this.logger.log(`Duplicate webhook ignored: ${idempotencyKey}`);
            return {
                accepted: false,
                idempotencyKey,
                message: 'Duplicate webhook - already processed or pending',
            };
        }

        // Store the event for processing
        const webhookEvent = this.webhookEventRepo.create({
            idempotencyKey,
            topic,
            orderId,
            payload: payload as unknown as Record<string, unknown>,
            shopifyTimestamp: new Date(timestamp).getTime(),
            status: EventStatus.PENDING,
        });

        await this.webhookEventRepo.save(webhookEvent);
        this.logger.log(`Webhook event stored: ${idempotencyKey}`);

        // Queue for processing
        await this.webhookProducer.addWebhookToQueue(idempotencyKey, topic);

        return {
            accepted: true,
            idempotencyKey,
            message: 'Webhook accepted and queued for processing',
        };
    }

    /**
     * Handle courier status update
     */
    async handleCourierStatusUpdate(
        payload: CourierStatusUpdateDto,
    ): Promise<{ accepted: boolean; message: string }> {
        const topic = 'courier/status_update';
        const timestamp = payload.timestamp || new Date().toISOString();
        const idempotencyKey = this.generateIdempotencyKey(
            topic,
            payload.orderId,
            timestamp,
        );

        this.logger.log(`Processing courier update for order ${payload.orderId}`);

        const existing = await this.webhookEventRepo.findOne({
            where: { idempotencyKey },
        });

        if (existing) {
            this.logger.log(`Duplicate courier update ignored: ${idempotencyKey}`);
            return {
                accepted: false,
                message: 'Duplicate update - already processed or pending',
            };
        }

        const webhookEvent = this.webhookEventRepo.create({
            idempotencyKey,
            topic: WebhookTopic.ORDERS_UPDATED,
            orderId: payload.orderId,
            payload: payload as unknown as Record<string, unknown>,
            shopifyTimestamp: new Date(timestamp).getTime(),
            status: EventStatus.PENDING,
        });

        await this.webhookEventRepo.save(webhookEvent);

        await this.webhookProducer.addCourierUpdateToQueue(idempotencyKey, payload);

        return {
            accepted: true,
            message: 'Courier update accepted and queued for processing',
        };
    }

    /**
     * Get webhook event by idempotency key
     */
    async getWebhookEvent(idempotencyKey: string): Promise<WebhookEvent | null> {
        return this.webhookEventRepo.findOne({ where: { idempotencyKey } });
    }

    /**
     * Get webhook events for an order
     */
    async getWebhookEventsForOrder(orderId: string): Promise<WebhookEvent[]> {
        return this.webhookEventRepo.find({
            where: { orderId },
            order: { receivedAt: 'DESC' },
        });
    }

    /**
     * Update webhook event status
     */
    async updateWebhookStatus(
        idempotencyKey: string,
        status: EventStatus,
        errorMessage?: string,
    ): Promise<void> {
        const updateData: Record<string, unknown> = {
            status,
            processedAt: status === EventStatus.PROCESSED ? new Date() : null,
        };

        if (errorMessage) {
            updateData.errorMessage = errorMessage;
        }

        await this.webhookEventRepo.update({ idempotencyKey }, updateData as any);
    }
}
