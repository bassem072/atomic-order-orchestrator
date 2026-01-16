import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { WebhookTopic } from '../../database/enums';
import { CourierStatusUpdateDto } from '../../webhooks/dto';

export const WEBHOOK_QUEUE = 'webhook-processing';
export const OUTBOUND_QUEUE = 'outbound-sync';

@Injectable()
export class WebhookProducer {
    private readonly logger = new Logger(WebhookProducer.name);

    constructor(
        @InjectQueue(WEBHOOK_QUEUE) private webhookQueue: Queue,
        @InjectQueue(OUTBOUND_QUEUE) private outboundQueue: Queue,
    ) { }

    /**
     * Add a webhook event to the processing queue
     */
    async addWebhookToQueue(
        idempotencyKey: string,
        topic: WebhookTopic,
    ): Promise<void> {
        await this.webhookQueue.add(
            'process-webhook',
            {
                idempotencyKey,
                topic,
                source: 'shopify',
            },
            {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 1000,
                },
                removeOnComplete: 100,
                removeOnFail: 1000,
            },
        );
        this.logger.log(`Webhook queued: ${idempotencyKey}`);
    }

    /**
     * Add a courier status update to the processing queue
     */
    async addCourierUpdateToQueue(
        idempotencyKey: string,
        payload: CourierStatusUpdateDto,
    ): Promise<void> {
        await this.webhookQueue.add(
            'process-courier-update',
            {
                idempotencyKey,
                payload,
                source: 'courier',
            },
            {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 1000,
                },
                removeOnComplete: 100,
                removeOnFail: 1000,
            },
        );
        this.logger.log(`Courier update queued: ${idempotencyKey}`);
    }

    /**
     * Add an outbound sync request to the rate-limited queue
     */
    async addOutboundSyncToQueue(
        orderId: string,
        action: string,
        data: Record<string, unknown>,
    ): Promise<void> {
        await this.outboundQueue.add(
            'sync-to-shopify',
            {
                orderId,
                action,
                data,
                timestamp: Date.now(),
            },
            {
                attempts: 5,
                backoff: {
                    type: 'exponential',
                    delay: 2000,
                },
                removeOnComplete: 100,
                removeOnFail: 1000,
            },
        );
        this.logger.log(`Outbound sync queued for order: ${orderId}`);
    }

    /**
     * Get queue statistics
     */
    async getQueueStats(): Promise<{
        webhookQueue: { waiting: number; active: number; completed: number; failed: number };
        outboundQueue: { waiting: number; active: number; completed: number; failed: number };
    }> {
        const [webhookWaiting, webhookActive, webhookCompleted, webhookFailed] =
            await Promise.all([
                this.webhookQueue.getWaitingCount(),
                this.webhookQueue.getActiveCount(),
                this.webhookQueue.getCompletedCount(),
                this.webhookQueue.getFailedCount(),
            ]);

        const [outboundWaiting, outboundActive, outboundCompleted, outboundFailed] =
            await Promise.all([
                this.outboundQueue.getWaitingCount(),
                this.outboundQueue.getActiveCount(),
                this.outboundQueue.getCompletedCount(),
                this.outboundQueue.getFailedCount(),
            ]);

        return {
            webhookQueue: {
                waiting: webhookWaiting,
                active: webhookActive,
                completed: webhookCompleted,
                failed: webhookFailed,
            },
            outboundQueue: {
                waiting: outboundWaiting,
                active: outboundActive,
                completed: outboundCompleted,
                failed: outboundFailed,
            },
        };
    }
}
