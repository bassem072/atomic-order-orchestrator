'use client';

import { useEffect, useCallback } from 'react';
import { socketClient } from '@/lib/socket';
import { useOrderStore } from '@/store/orderStore';
import { Order } from '@/types';

export function useWebSocket() {
    const updateOrder = useOrderStore((state) => state.updateOrder);
    const addOrder = useOrderStore((state) => state.addOrder);

    useEffect(() => {
        socketClient.connect();

        const unsubUpdate = socketClient.on('order:updated', (data) => {
            updateOrder(data as Order);
        });

        const unsubCreate = socketClient.on('order:created', (data) => {
            addOrder(data as Order);
        });

        return () => {
            unsubUpdate();
            unsubCreate();
            socketClient.disconnect();
        };
    }, [updateOrder, addOrder]);

    const subscribeToOrder = useCallback((orderId: string) => {
        socketClient.subscribeToOrder(orderId);
    }, []);

    const unsubscribeFromOrder = useCallback((orderId: string) => {
        socketClient.unsubscribeFromOrder(orderId);
    }, []);

    return {
        isConnected: socketClient.isConnected(),
        subscribeToOrder,
        unsubscribeFromOrder,
    };
}
