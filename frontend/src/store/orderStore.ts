import { create } from 'zustand';
import { Order, OrderStatistics, QueueStatus, ConflictInfo } from '@/types';
import { ordersApi } from '@/lib/api';

interface OrderState {
    orders: Record<string, Order>;
    ordersList: Order[];
    statistics: OrderStatistics | null;
    queueStatus: QueueStatus | null;
    conflict: ConflictInfo | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    fetchOrders: () => Promise<void>;
    fetchStatistics: () => Promise<void>;
    fetchQueueStatus: () => Promise<void>;
    updateOrder: (order: Order) => void;
    addOrder: (order: Order) => void;
    setConflict: (conflict: ConflictInfo | null) => void;
    resolveConflict: (resolution: 'keep_local' | 'accept_server') => Promise<void>;
}

export const useOrderStore = create<OrderState>((set, get) => ({
    orders: {},
    ordersList: [],
    statistics: null,
    queueStatus: null,
    conflict: null,
    isLoading: false,
    error: null,

    fetchOrders: async () => {
        set({ isLoading: true, error: null });
        try {
            const response = await ordersApi.getOrders({ limit: 100 });
            const ordersMap: Record<string, Order> = {};
            response.orders.forEach((order) => {
                ordersMap[order.id] = order;
            });
            set({
                orders: ordersMap,
                ordersList: response.orders,
                isLoading: false,
            });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Failed to fetch orders',
                isLoading: false,
            });
        }
    },

    fetchStatistics: async () => {
        try {
            const statistics = await ordersApi.getStatistics();
            set({ statistics });
        } catch (error) {
            console.error('Failed to fetch statistics:', error);
        }
    },

    fetchQueueStatus: async () => {
        try {
            const queueStatus = await ordersApi.getQueueStatus();
            set({ queueStatus });
        } catch (error) {
            console.error('Failed to fetch queue status:', error);
        }
    },

    updateOrder: (order: Order) => {
        set((state) => {
            const newOrders = { ...state.orders, [order.id]: order };
            const newOrdersList = state.ordersList.map((o) =>
                o.id === order.id ? order : o
            );
            // If order doesn't exist in list, add it at the beginning
            if (!state.orders[order.id]) {
                newOrdersList.unshift(order);
            }
            return { orders: newOrders, ordersList: newOrdersList };
        });
    },

    addOrder: (order: Order) => {
        set((state) => ({
            orders: { ...state.orders, [order.id]: order },
            ordersList: [order, ...state.ordersList],
        }));
    },

    setConflict: (conflict: ConflictInfo | null) => {
        set({ conflict });
    },

    resolveConflict: async (resolution: 'keep_local' | 'accept_server') => {
        const { conflict } = get();
        if (!conflict) return;

        if (resolution === 'accept_server') {
            // Refresh the order from server
            try {
                const order = await ordersApi.getOrder(conflict.orderId);
                get().updateOrder(order);
            } catch (error) {
                console.error('Failed to refresh order:', error);
            }
        } else {
            // Retry with new version
            try {
                const order = get().orders[conflict.orderId];
                const response = await ordersApi.updateOrder(conflict.orderId, {
                    ...conflict.localChanges,
                    clientVersion: conflict.serverVersion,
                });
                if (!response.conflict) {
                    get().updateOrder(response.order);
                }
            } catch (error) {
                console.error('Failed to apply local changes:', error);
            }
        }

        set({ conflict: null });
    },
}));
