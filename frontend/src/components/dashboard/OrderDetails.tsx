'use client';

import { useState, useEffect, useCallback } from 'react';
import { Order, OrderStatus } from '@/types';
import { useConflictResolution } from '@/hooks/useConflictResolution';
import { formatDistanceToNow } from 'date-fns';
import styles from './OrderDetails.module.css';
import ConflictModal from './ConflictModal';

interface OrderDetailsProps {
    order: Order;
    onClose: () => void;
}

const statusOptions = Object.values(OrderStatus);

export default function OrderDetails({ order, onClose }: OrderDetailsProps) {
    const {
        localChanges,
        hasConflict,
        isEditing,
        serverOrder,
        startEditing,
        stopEditing,
        setLocalChange,
        saveChanges,
        resolveConflict,
    } = useConflictResolution(order.id);

    const [isSaving, setIsSaving] = useState(false);
    const currentOrder = serverOrder || order;

    const handleSave = async () => {
        setIsSaving(true);
        await saveChanges();
        setIsSaving(false);
    };

    const getFieldValue = (field: keyof Order) => {
        if (isEditing && localChanges && field in localChanges) {
            return localChanges[field];
        }
        return currentOrder[field];
    };

    return (
        <>
            <div className={styles.container}>
                <div className={styles.header}>
                    <div>
                        <h2>Order #{currentOrder.shopifyOrderNumber || currentOrder.shopifyId}</h2>
                        <span className={styles.version}>Version {currentOrder.version}</span>
                    </div>
                    <button className={styles.closeButton} onClick={onClose}>
                        ✕
                    </button>
                </div>

                <div className={styles.content}>
                    <div className={styles.section}>
                        <h3>Status</h3>
                        {isEditing ? (
                            <select
                                className={styles.select}
                                value={getFieldValue('status') as string}
                                onChange={(e) => setLocalChange('status', e.target.value)}
                            >
                                {statusOptions.map((status) => (
                                    <option key={status} value={status}>
                                        {status.replace(/_/g, ' ').toUpperCase()}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <span className={styles.statusBadge} data-status={currentOrder.status}>
                                {currentOrder.status.replace(/_/g, ' ')}
                            </span>
                        )}
                    </div>

                    <div className={styles.section}>
                        <h3>Customer</h3>
                        <p>{currentOrder.customerName || 'Unknown'}</p>
                        <p className={styles.muted}>{currentOrder.customerEmail}</p>
                    </div>

                    <div className={styles.section}>
                        <h3>Shipping Address</h3>
                        {isEditing ? (
                            <div className={styles.addressForm}>
                                <input
                                    type="text"
                                    placeholder="Address Line 1"
                                    value={(getFieldValue('shippingAddress') as Order['shippingAddress'])?.address1 ?? currentOrder.shippingAddress.address1}
                                    onChange={(e) =>
                                        setLocalChange('shippingAddress', {
                                            ...currentOrder.shippingAddress,
                                            ...(localChanges?.shippingAddress || {}),
                                            address1: e.target.value,
                                        })
                                    }
                                />
                                <input
                                    type="text"
                                    placeholder="City"
                                    value={(getFieldValue('shippingAddress') as Order['shippingAddress'])?.city ?? currentOrder.shippingAddress.city}
                                    onChange={(e) =>
                                        setLocalChange('shippingAddress', {
                                            ...currentOrder.shippingAddress,
                                            ...(localChanges?.shippingAddress || {}),
                                            city: e.target.value,
                                        })
                                    }
                                />
                            </div>
                        ) : (
                            <div className={styles.address}>
                                <p>{currentOrder.shippingAddress.address1}</p>
                                {currentOrder.shippingAddress.address2 && (
                                    <p>{currentOrder.shippingAddress.address2}</p>
                                )}
                                <p>
                                    {currentOrder.shippingAddress.city}, {currentOrder.shippingAddress.province}
                                </p>
                                <p>
                                    {currentOrder.shippingAddress.country} {currentOrder.shippingAddress.zip}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className={styles.section}>
                        <h3>Pricing</h3>
                        <div className={styles.priceGrid}>
                            <span>Total:</span>
                            <span className={styles.price}>${Number(currentOrder.totalPrice).toFixed(2)}</span>
                            <span>Shipping:</span>
                            <span>${Number(currentOrder.shippingFee).toFixed(2)}</span>
                        </div>
                    </div>

                    {currentOrder.trackingInfo?.trackingNumber && (
                        <div className={styles.section}>
                            <h3>Tracking</h3>
                            <p>
                                <strong>{currentOrder.trackingInfo.carrier}:</strong>{' '}
                                {currentOrder.trackingInfo.trackingNumber}
                            </p>
                            {currentOrder.trackingInfo.estimatedDelivery && (
                                <p className={styles.muted}>
                                    Est. delivery: {currentOrder.trackingInfo.estimatedDelivery}
                                </p>
                            )}
                        </div>
                    )}

                    <div className={styles.section}>
                        <h3>Timeline</h3>
                        <p className={styles.muted}>
                            Created: {formatDistanceToNow(new Date(currentOrder.createdAt), { addSuffix: true })}
                        </p>
                        <p className={styles.muted}>
                            Updated: {formatDistanceToNow(new Date(currentOrder.updatedAt), { addSuffix: true })}
                        </p>
                    </div>
                </div>

                <div className={styles.actions}>
                    {isEditing ? (
                        <>
                            <button
                                className={`${styles.button} ${styles.secondary}`}
                                onClick={stopEditing}
                            >
                                Cancel
                            </button>
                            <button
                                className={`${styles.button} ${styles.primary}`}
                                onClick={handleSave}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </>
                    ) : (
                        <button
                            className={`${styles.button} ${styles.primary}`}
                            onClick={startEditing}
                        >
                            Edit Order
                        </button>
                    )}
                </div>
            </div>

            <ConflictModal
                isOpen={hasConflict}
                order={currentOrder}
                serverVersion={currentOrder.version}
                localChanges={localChanges || {}}
                onAcceptServer={() => resolveConflict('accept_server')}
                onKeepLocal={() => resolveConflict('keep_local')}
            />
        </>
    );
}
