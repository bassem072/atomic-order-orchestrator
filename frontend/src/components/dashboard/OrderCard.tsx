'use client';

import { useMemo } from 'react';
import { Order, OrderStatus } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import styles from './OrderCard.module.css';

interface OrderCardProps {
    order: Order;
    onClick: () => void;
    isSelected?: boolean;
}

const statusMap: Record<OrderStatus, string> = {
    [OrderStatus.PENDING]: styles.status_pending,
    [OrderStatus.CONFIRMED]: styles.status_pending,
    [OrderStatus.PROCESSING]: styles.status_processing,
    [OrderStatus.SHIPPED]: styles.status_shipped,
    [OrderStatus.IN_TRANSIT]: styles.status_shipped,
    [OrderStatus.OUT_FOR_DELIVERY]: styles.status_shipped,
    [OrderStatus.DELIVERED]: styles.status_delivered,
    [OrderStatus.FAILED]: styles.status_failed,
    [OrderStatus.CANCELLED]: styles.status_failed,
    [OrderStatus.RETURNED]: styles.status_failed,
};

export default function OrderCard({ order, onClick, isSelected }: OrderCardProps) {
    const timeAgo = (() => {
        try {
            return formatDistanceToNow(new Date(order.updatedAt), { addSuffix: true });
        } catch {
            return 'just now';
        }
    })();

    const statusClass = statusMap[order.status] || styles.status_pending;

    return (
        <div
            className={`${styles.card} ${isSelected ? styles.selected : ''}`}
            onClick={onClick}
        >
            <div className={styles.header}>
                <div>
                    <span className={styles.orderNumber}>
                        #{order.shopifyOrderNumber || order.shopifyId.slice(-6)}
                    </span>
                    <span className={styles.version}>v{order.version}</span>
                </div>
                <div className={`${styles.status} ${statusClass}`}>
                    {order.status.replace(/_/g, ' ')}
                </div>
            </div>

            <div className={styles.customer}>
                <span className={styles.customerName}>
                    {order.customerName || 'Unknown Customer'}
                </span>
                <span className={styles.customerEmail}>{order.customerEmail}</span>
            </div>

            <div className={styles.details}>
                <div className={styles.location}>
                    <span className={styles.locationIcon}>❖</span>
                    {order.shippingAddress.city}, {order.shippingAddress.country}
                </div>
                <div className={styles.price}>
                    ${Number(order.totalPrice).toFixed(2)}
                </div>
            </div>
        </div>
    );
}
