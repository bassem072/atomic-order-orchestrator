'use client';

import { Order } from '@/types';
import styles from './ConflictModal.module.css';

interface ConflictModalProps {
    isOpen: boolean;
    order?: Order;
    serverVersion: number;
    localChanges: Partial<Order>;
    onAcceptServer: () => void;
    onKeepLocal: () => void;
}

export default function ConflictModal({
    isOpen,
    order,
    serverVersion,
    localChanges,
    onAcceptServer,
    onKeepLocal,
}: ConflictModalProps) {
    if (!isOpen || !order) return null;

    const changedFields = Object.keys(localChanges);

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div className={styles.header}>
                    <div className={styles.icon}>⚠️</div>
                    <h2>Merge Conflict Detected</h2>
                </div>

                <div className={styles.content}>
                    <p className={styles.description}>
                        This order was modified by another process while you were editing.
                        Your local version is <strong>v{order.version}</strong>, but the
                        server has <strong>v{serverVersion}</strong>.
                    </p>

                    <div className={styles.comparison}>
                        <div className={styles.section}>
                            <h4>📝 Your Changes</h4>
                            <ul>
                                {changedFields.map((field) => (
                                    <li key={field}>
                                        <span className={styles.fieldName}>{field}</span>
                                        <span className={styles.fieldValue}>
                                            {JSON.stringify(localChanges[field as keyof Order])}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className={styles.section}>
                            <h4>☁️ Server Version</h4>
                            <ul>
                                {changedFields.map((field) => (
                                    <li key={field}>
                                        <span className={styles.fieldName}>{field}</span>
                                        <span className={styles.fieldValue}>
                                            {JSON.stringify(order[field as keyof Order])}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                <div className={styles.actions}>
                    <button
                        className={`${styles.button} ${styles.secondary}`}
                        onClick={onAcceptServer}
                    >
                        Accept Server Version
                    </button>
                    <button
                        className={`${styles.button} ${styles.primary}`}
                        onClick={onKeepLocal}
                    >
                        Keep My Changes
                    </button>
                </div>
            </div>
        </div>
    );
}
