'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Order, ShippingAddress } from '@/types';
import { useOrderStore } from '@/store/orderStore';
import { ordersApi } from '@/lib/api';

interface UseConflictResolutionResult {
    localChanges: Partial<Order> | null;
    hasConflict: boolean;
    isEditing: boolean;
    serverOrder: Order | undefined;
    startEditing: () => void;
    stopEditing: () => void;
    setLocalChange: (field: string, value: unknown) => void;
    saveChanges: () => Promise<boolean>;
    resolveConflict: (resolution: 'keep_local' | 'accept_server') => void;
}

export function useConflictResolution(orderId: string): UseConflictResolutionResult {
    const [localChanges, setLocalChanges] = useState<Partial<Order> | null>(null);
    const [hasConflict, setHasConflict] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [serverVersionAtStart, setServerVersionAtStart] = useState<number | null>(null);

    const serverOrder = useOrderStore((state) => state.orders[orderId]);
    const updateOrderInStore = useOrderStore((state) => state.updateOrder);
    const previousServerOrder = useRef(serverOrder);

    // Detect server-side changes while editing
    useEffect(() => {
        if (isEditing && localChanges && previousServerOrder.current !== serverOrder) {
            // Server order changed while we were editing
            if (serverOrder && previousServerOrder.current) {
                // Check if any of our locally changed fields were also changed on server
                const conflictingFields = Object.keys(localChanges).filter((key) => {
                    const localValue = JSON.stringify(localChanges[key as keyof Order]);
                    const serverValue = JSON.stringify(serverOrder[key as keyof Order]);
                    const previousValue = JSON.stringify(
                        previousServerOrder.current?.[key as keyof Order]
                    );
                    // Conflict if server changed and our local change differs from server
                    return serverValue !== previousValue && localValue !== serverValue;
                });

                if (conflictingFields.length > 0) {
                    setHasConflict(true);
                }
            }
        }
        previousServerOrder.current = serverOrder;
    }, [serverOrder, localChanges, isEditing]);

    const startEditing = useCallback(() => {
        setIsEditing(true);
        setLocalChanges({});
        setServerVersionAtStart(serverOrder?.version ?? null);
    }, [serverOrder?.version]);

    const stopEditing = useCallback(() => {
        setIsEditing(false);
        setLocalChanges(null);
        setHasConflict(false);
        setServerVersionAtStart(null);
    }, []);

    const setLocalChange = useCallback((field: string, value: unknown) => {
        setLocalChanges((prev) => ({
            ...prev,
            [field]: value,
        }));
    }, []);

    const saveChanges = useCallback(async (): Promise<boolean> => {
        if (!localChanges || !serverOrder) return false;

        try {
            const response = await ordersApi.updateOrder(orderId, {
                ...localChanges,
                clientVersion: serverVersionAtStart ?? undefined,
            });

            if (response.conflict) {
                setHasConflict(true);
                return false;
            }

            updateOrderInStore(response.order);
            stopEditing();
            return true;
        } catch (error) {
            console.error('Failed to save changes:', error);
            return false;
        }
    }, [localChanges, serverOrder, orderId, serverVersionAtStart, updateOrderInStore, stopEditing]);

    const resolveConflict = useCallback(
        (resolution: 'keep_local' | 'accept_server') => {
            if (resolution === 'accept_server') {
                // Discard local changes and accept server state
                stopEditing();
            } else {
                // Try to apply local changes with updated version
                setHasConflict(false);
                setServerVersionAtStart(serverOrder?.version ?? null);
                // User will need to click save again
            }
        },
        [serverOrder?.version, stopEditing]
    );

    return {
        localChanges,
        hasConflict,
        isEditing,
        serverOrder,
        startEditing,
        stopEditing,
        setLocalChange,
        saveChanges,
        resolveConflict,
    };
}
