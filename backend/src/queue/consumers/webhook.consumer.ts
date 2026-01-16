import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { WEBHOOK_QUEUE } from '../producers/webhook.producer';
import { SyncService } from '../../sync/sync.service';
import { WebhooksService } from '../../webhooks/webhooks.service';
import { EventStatus, WebhookTopic } from '../../database/enums';
import { CourierStatusUpdateDto } from '../../webhooks/dto';

interface WebhookJobData {
    idempotencyKey: string;
    topic: WebhookTopic;
    source: 'shopify';
}

interface CourierJobData {
    idempotencyKey: string;
    payload: CourierStatusUpdateDto;
    source: 'courier';
}

@Processor(WEBHOOK_QUEUE)
export class WebhookConsumer {
    private readonly logger = new Logger(WebhookConsumer.name);

    constructor(
        private readonly syncService: SyncService,
        private readonly webhooksService: WebhooksService,
    ) { }

    @Process('process-webhook')
    async processWebhook(job: Job<WebhookJobData>): Promise<void> {
        const { idempotencyKey, topic } = job.data;
        this.logger.log(`Processing webhook job: ${idempotencyKey}`);

        try {
            // Get the stored webhook event
            const webhookEvent = await this.webhooksService.getWebhookEvent(idempotencyKey);

            if (!webhookEvent) {
                this.logger.warn(`Webhook event not found: ${idempotencyKey}`);
                return;
            }

            // Update status to processing
            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.PROCESSING,
            );

            // Process based on topic
            switch (topic) {
                case WebhookTopic.ORDERS_CREATE:
                    await this.syncService.handleOrderCreate(webhookEvent.payload);
                    break;
                case WebhookTopic.ORDERS_UPDATED:
                    await this.syncService.handleOrderUpdate(
                        webhookEvent.orderId,
                        webhookEvent.payload,
                        webhookEvent.shopifyTimestamp,
                    );
                    break;
                case WebhookTopic.ORDERS_FULFILLED:
                    await this.syncService.handleOrderFulfilled(
                        webhookEvent.orderId,
                        webhookEvent.payload,
                        webhookEvent.shopifyTimestamp,
                    );
                    break;
                case WebhookTopic.ORDERS_CANCELLED:
                    await this.syncService.handleOrderCancelled(
                        webhookEvent.orderId,
                        webhookEvent.payload,
                        webhookEvent.shopifyTimestamp,
                    );
                    break;
                default:
                    this.logger.warn(`Unhandled topic: ${topic}`);
            }

            // Mark as processed
            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.PROCESSED,
            );

            this.logger.log(`Webhook processed successfully: ${idempotencyKey}`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            this.logger.error(`Failed to process webhook: ${idempotencyKey}`, errorMessage);

            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.FAILED,
                errorMessage,
            );

            throw error; // Let Bull handle retry
        }
    }

    @Process('process-courier-update')
    async processCourierUpdate(job: Job<CourierJobData>): Promise<void> {
        const { idempotencyKey, payload } = job.data;
        this.logger.log(`Processing courier update job: ${idempotencyKey}`);

        try {
            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.PROCESSING,
            );

            await this.syncService.handleCourierStatusUpdate(payload);

            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.PROCESSED,
            );

            this.logger.log(`Courier update processed: ${idempotencyKey}`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            this.logger.error(`Failed to process courier update: ${idempotencyKey}`, errorMessage);

            await this.webhooksService.updateWebhookStatus(
                idempotencyKey,
                EventStatus.FAILED,
                errorMessage,
            );

            throw error;
        }
    }
}
