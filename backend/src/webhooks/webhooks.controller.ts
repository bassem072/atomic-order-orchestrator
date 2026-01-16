import {
    Controller,
    Post,
    Body,
    Headers,
    HttpCode,
    HttpStatus,
    Logger,
    BadRequestException,
} from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { ShopifyWebhookPayloadDto, CourierStatusUpdateDto } from './dto';
import { WebhookTopic } from '../database/enums';

@Controller('webhooks')
export class WebhooksController {
    private readonly logger = new Logger(WebhooksController.name);

    constructor(private readonly webhooksService: WebhooksService) { }

    /**
     * Handle incoming Shopify webhooks
     * Headers include: X-Shopify-Topic, X-Shopify-Hmac-Sha256
     */
    @Post('shopify')
    @HttpCode(HttpStatus.OK)
    async handleShopifyWebhook(
        @Headers('x-shopify-topic') topic: string,
        @Headers('x-shopify-hmac-sha256') hmac: string,
        @Body() payload: ShopifyWebhookPayloadDto,
    ) {
        this.logger.log(`Received Shopify webhook: ${topic}`);

        if (!topic) {
            throw new BadRequestException('Missing X-Shopify-Topic header');
        }

        // Validate topic is one we handle
        const validTopics = Object.values(WebhookTopic);
        if (!validTopics.includes(topic as WebhookTopic)) {
            this.logger.warn(`Ignoring unsupported webhook topic: ${topic}`);
            return { accepted: false, message: `Unsupported topic: ${topic}` };
        }

        // In production, verify HMAC signature
        // For development, we skip this validation

        const result = await this.webhooksService.handleShopifyWebhook(
            topic as WebhookTopic,
            payload,
        );

        return result;
    }

    /**
     * Handle courier status updates
     */
    @Post('courier')
    @HttpCode(HttpStatus.OK)
    async handleCourierStatusUpdate(@Body() payload: CourierStatusUpdateDto) {
        this.logger.log(`Received courier status update for order: ${payload.orderId}`);

        const result = await this.webhooksService.handleCourierStatusUpdate(payload);

        return result;
    }

    /**
     * Simulate Shopify webhook for testing
     */
    @Post('simulate/shopify')
    @HttpCode(HttpStatus.OK)
    async simulateShopifyWebhook(
        @Body() body: { topic: WebhookTopic; payload: ShopifyWebhookPayloadDto },
    ) {
        this.logger.log(`Simulating Shopify webhook: ${body.topic}`);

        const result = await this.webhooksService.handleShopifyWebhook(
            body.topic,
            body.payload,
        );

        return result;
    }
}
