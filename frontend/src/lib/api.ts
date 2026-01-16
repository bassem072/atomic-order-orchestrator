import axios from 'axios';
import { Order, OrderStatistics, QueueStatus } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const api = axios.create({
    baseURL: `${API_URL}/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});

export interface OrdersResponse {
    orders: Order[];
    total: number;
    page: number;
    limit: number;
}

export interface UpdateOrderResponse {
    success: boolean;
    conflict: boolean;
    serverVersion?: number;
    message?: string;
    order: Order;
}

export interface OrderHistoryResponse {
    order: Order;
    eventCount: number;
    syncLogs: unknown[];
    webhookEvents: unknown[];
}

export const ordersApi = {
    getOrders: async (params?: {
        status?: string;
        page?: number;
        limit?: number;
    }): Promise<OrdersResponse> => {
        const { data } = await api.get('/orders', { params });
        return data;
    },

    getOrder: async (id: string): Promise<Order> => {
        const { data } = await api.get(`/orders/${id}`);
        return data;
    },

    getRecentOrders: async (limit = 20): Promise<Order[]> => {
        const { data } = await api.get('/orders/recent', { params: { limit } });
        return data;
    },

    getStatistics: async (): Promise<OrderStatistics> => {
        const { data } = await api.get('/orders/statistics');
        return data;
    },

    getQueueStatus: async (): Promise<QueueStatus> => {
        const { data } = await api.get('/orders/queue/status');
        return data;
    },

    getOrderHistory: async (id: string): Promise<OrderHistoryResponse> => {
        const { data } = await api.get(`/orders/${id}/history`);
        return data;
    },

    updateOrder: async (
        id: string,
        updates: Partial<Order> & { clientVersion?: number }
    ): Promise<UpdateOrderResponse> => {
        const { data } = await api.put(`/orders/${id}`, updates);
        return data;
    },

    // Simulate webhook for testing
    simulateWebhook: async (topic: string, payload: unknown): Promise<unknown> => {
        const { data } = await api.post('/webhooks/simulate/shopify', {
            topic,
            payload,
        });
        return data;
    },
};

export default api;
