'use client';

import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Order } from '@/types';
import OrderCard from './OrderCard';
import styles from './VirtualizedOrderList.module.css';

interface VirtualizedOrderListProps {
    orders: Order[];
    onSelectOrder: (order: Order) => void;
    selectedOrderId?: string;
}

export default function VirtualizedOrderList({
    orders,
    onSelectOrder,
    selectedOrderId,
}: VirtualizedOrderListProps) {
    const parentRef = useRef<HTMLDivElement>(null);

    const virtualizer = useVirtualizer({
        count: orders.length,
        getScrollElement: () => parentRef.current,
        estimateSize: () => 140,
        overscan: 5,
    });

    const virtualItems = virtualizer.getVirtualItems();

    if (orders.length === 0) {
        return (
            <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>📦</div>
                <h3>No orders yet</h3>
                <p>Orders will appear here in real-time as they come in.</p>
            </div>
        );
    }

    return (
        <div ref={parentRef} className={styles.container}>
            <div
                style={{
                    height: `${virtualizer.getTotalSize()}px`,
                    width: '100%',
                    position: 'relative',
                }}
            >
                {virtualItems.map((virtualItem) => {
                    const order = orders[virtualItem.index];
                    return (
                        <div
                            key={order.id}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: '100%',
                                height: `${virtualItem.size}px`,
                                transform: `translateY(${virtualItem.start}px)`,
                            }}
                        >
                            <OrderCard
                                order={order}
                                onClick={() => onSelectOrder(order)}
                                isSelected={selectedOrderId === order.id}
                            />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
