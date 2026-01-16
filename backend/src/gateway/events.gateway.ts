import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
    MessageBody,
    ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { Order } from '../database/entities';

@WebSocketGateway({
    cors: {
        origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
        credentials: true,
    },
    namespace: '/events',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly logger = new Logger(EventsGateway.name);

    @WebSocketServer()
    server: Server;

    private connectedClients = new Map<string, Socket>();

    handleConnection(client: Socket) {
        this.connectedClients.set(client.id, client);
        this.logger.log(`Client connected: ${client.id}`);

        // Send initial connection success
        client.emit('connected', { clientId: client.id });
    }

    handleDisconnect(client: Socket) {
        this.connectedClients.delete(client.id);
        this.logger.log(`Client disconnected: ${client.id}`);
    }

    /**
     * Emit order update to all connected clients
     */
    emitOrderUpdate(order: Order): void {
        this.server.emit('order:updated', {
            type: 'order:updated',
            data: this.serializeOrder(order),
            timestamp: new Date().toISOString(),
        });
        this.logger.debug(`Emitted order update: ${order.id}`);
    }

    /**
     * Emit new order created
     */
    emitOrderCreated(order: Order): void {
        this.server.emit('order:created', {
            type: 'order:created',
            data: this.serializeOrder(order),
            timestamp: new Date().toISOString(),
        });
        this.logger.debug(`Emitted order created: ${order.id}`);
    }

    /**
     * Emit conflict notification to a specific client
     */
    emitConflict(clientId: string, orderId: string, serverVersion: number): void {
        const client = this.connectedClients.get(clientId);
        if (client) {
            client.emit('order:conflict', {
                type: 'order:conflict',
                orderId,
                serverVersion,
                timestamp: new Date().toISOString(),
            });
            this.logger.debug(`Emitted conflict to client ${clientId} for order ${orderId}`);
        }
    }

    /**
     * Emit queue status update
     */
    emitQueueStatus(status: {
        webhookQueue: { waiting: number; active: number };
        outboundQueue: { waiting: number; active: number };
    }): void {
        this.server.emit('queue:status', {
            type: 'queue:status',
            data: status,
            timestamp: new Date().toISOString(),
        });
    }

    /**
     * Subscribe client to specific order updates
     */
    @SubscribeMessage('subscribe:order')
    handleSubscribeOrder(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { orderId: string },
    ): void {
        client.join(`order:${data.orderId}`);
        this.logger.debug(`Client ${client.id} subscribed to order ${data.orderId}`);
    }

    /**
     * Unsubscribe client from specific order updates
     */
    @SubscribeMessage('unsubscribe:order')
    handleUnsubscribeOrder(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { orderId: string },
    ): void {
        client.leave(`order:${data.orderId}`);
        this.logger.debug(`Client ${client.id} unsubscribed from order ${data.orderId}`);
    }

    /**
     * Ping handler for connection health check
     */
    @SubscribeMessage('ping')
    handlePing(@ConnectedSocket() client: Socket): { event: string; data: string } {
        return { event: 'pong', data: 'ok' };
    }

    private serializeOrder(order: Order): Record<string, unknown> {
        return {
            id: order.id,
            shopifyId: order.shopifyId,
            shopifyOrderNumber: order.shopifyOrderNumber,
            shippingAddress: order.shippingAddress,
            status: order.status,
            shippingFee: order.shippingFee,
            totalPrice: order.totalPrice,
            courierPartnerId: order.courierPartnerId,
            trackingInfo: order.trackingInfo,
            customerEmail: order.customerEmail,
            customerName: order.customerName,
            version: order.version,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        };
    }

    /**
     * Get count of connected clients
     */
    getConnectedClientsCount(): number {
        return this.connectedClients.size;
    }
}
