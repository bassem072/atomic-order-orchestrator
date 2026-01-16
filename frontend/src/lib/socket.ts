import { io, Socket } from 'socket.io-client';
import { Order } from '@/types';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

class SocketClient {
    private socket: Socket | null = null;
    private listeners: Map<string, Set<(data: unknown) => void>> = new Map();

    connect(): void {
        if (this.socket?.connected) return;

        this.socket = io(`${WS_URL}/events`, {
            transports: ['websocket', 'polling'],
            autoConnect: true,
        });

        this.socket.on('connect', () => {
            console.log('WebSocket connected:', this.socket?.id);
        });

        this.socket.on('disconnect', () => {
            console.log('WebSocket disconnected');
        });

        this.socket.on('order:updated', (data: { data: Order }) => {
            this.emit('order:updated', data.data);
        });

        this.socket.on('order:created', (data: { data: Order }) => {
            this.emit('order:created', data.data);
        });

        this.socket.on('order:conflict', (data: unknown) => {
            this.emit('order:conflict', data);
        });

        this.socket.on('queue:status', (data: { data: unknown }) => {
            this.emit('queue:status', data.data);
        });
    }

    disconnect(): void {
        this.socket?.disconnect();
        this.socket = null;
    }

    private emit(event: string, data: unknown): void {
        const eventListeners = this.listeners.get(event);
        if (eventListeners) {
            eventListeners.forEach((listener) => listener(data));
        }
    }

    on(event: string, callback: (data: unknown) => void): () => void {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event)!.add(callback);

        return () => {
            this.listeners.get(event)?.delete(callback);
        };
    }

    subscribeToOrder(orderId: string): void {
        this.socket?.emit('subscribe:order', { orderId });
    }

    unsubscribeFromOrder(orderId: string): void {
        this.socket?.emit('unsubscribe:order', { orderId });
    }

    isConnected(): boolean {
        return this.socket?.connected ?? false;
    }
}

export const socketClient = new SocketClient();
