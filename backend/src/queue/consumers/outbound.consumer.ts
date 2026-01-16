import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job } from 'bull';
import { OUTBOUND_QUEUE } from '../producers/webhook.producer';
import { LeakyBucketService } from '../rate-limiter/leaky-bucket.service';

interface OutboundJobData {
    orderId: string;
    action: string;
    data: Record<string, unknown>;
    timestamp: number;
}

@Processor(OUTBOUND_QUEUE)
export class OutboundConsumer {
    private readonly logger = new Logger(OutboundConsumer.name);

    constructor(private readonly leakyBucketService: LeakyBucketService) { }

    @Process('sync-to-shopify')
    async syncToShopify(job: Job<OutboundJobData>): Promise<void> {
        const { orderId, action, data } = job.data;
        this.logger.log(`Processing outbound sync for order: ${orderId}`);

        try {
            // Use leaky bucket to rate limit the request
            await this.leakyBucketService.executeWithRateLimit(async () => {
                // In a real implementation, this would call the Shopify Admin API
                // For this demo, we simulate the API call
                await this.mockShopifyApiCall(orderId, action, data);
            });

            this.logger.log(`Outbound sync completed for order: ${orderId}`);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            this.logger.error(`Failed outbound sync for order: ${orderId}`, errorMessage);
            throw error;
        }
    }

    private async mockShopifyApiCall(
        orderId: string,
        action: string,
        data: Record<string, unknown>,
    ): Promise<void> {
        // Simulate API latency
        await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

        this.logger.log(`[MOCK] Shopify API called: ${action} for order ${orderId}`);
        this.logger.debug(`[MOCK] Data: ${JSON.stringify(data)}`);
    }
}
