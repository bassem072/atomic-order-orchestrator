import {
    Controller,
    Get,
    Put,
    Param,
    Body,
    Query,
    HttpStatus,
    HttpCode,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { UpdateOrderDto, OrderQueryDto } from './dto';
import { WebhookProducer } from '../queue/producers/webhook.producer';

@Controller('orders')
export class OrdersController {
    constructor(
        private readonly ordersService: OrdersService,
        private readonly webhookProducer: WebhookProducer,
    ) { }

    /**
     * Get all orders with pagination
     */
    @Get()
    async findAll(@Query() query: OrderQueryDto) {
        return this.ordersService.findAll(query);
    }

    /**
     * Get order statistics for dashboard
     */
    @Get('statistics')
    async getStatistics() {
        return this.ordersService.getStatistics();
    }

    /**
     * Get recent orders for live feed
     */
    @Get('recent')
    async getRecentOrders(@Query('limit') limit?: number) {
        return this.ordersService.getRecentOrders(limit);
    }

    /**
     * Get queue status
     */
    @Get('queue/status')
    async getQueueStatus() {
        return this.webhookProducer.getQueueStats();
    }

    /**
     * Get a single order
     */
    @Get(':id')
    async findOne(@Param('id') id: string) {
        return this.ordersService.findOne(id);
    }

    /**
     * Get order history (sync logs and webhook events)
     */
    @Get(':id/history')
    async getOrderHistory(@Param('id') id: string) {
        return this.ordersService.getOrderHistory(id);
    }

    /**
     * Update an order
     * Returns conflict info if optimistic lock fails
     */
    @Put(':id')
    @HttpCode(HttpStatus.OK)
    async update(
        @Param('id') id: string,
        @Body() updateOrderDto: UpdateOrderDto,
    ) {
        const result = await this.ordersService.update(id, updateOrderDto);

        if (result.conflict) {
            return {
                success: false,
                conflict: true,
                serverVersion: result.serverVersion,
                message: 'Order was modified by another process. Please refresh and try again.',
                order: result.order,
            };
        }

        return {
            success: true,
            conflict: false,
            order: result.order,
        };
    }
}
