'use client';

import { OrderStatistics, QueueStatus, OrderStatus } from '@/types';
import styles from './StatsPanel.module.css';

interface StatsPanelProps {
    statistics: OrderStatistics | null;
    queueStatus: QueueStatus | null;
    isConnected: boolean;
}

export default function StatsPanel({
    statistics,
    queueStatus,
    isConnected,
}: StatsPanelProps) {
    return (
        <div className={styles.container}>
            <div className={styles.connectionStatus}>
                <div
                    className={`${styles.dot} ${isConnected ? styles.connected : styles.disconnected}`}
                />
                <span className={styles.label}>
                    {isConnected ? 'SYSTEM OPERATIONAL' : 'SYSTEM OFFLINE'}
                </span>
            </div>

            <div className={styles.statGroup}>
                <div className={styles.groupTitle}>Traffic Overview</div>

                <div className={styles.statCard}>
                    <span className={styles.statValue}>
                        {statistics?.total ?? 0}
                    </span>
                    <span className={styles.statLabel}>Total Orders Processed</span>
                </div>

                <div className={styles.statCard}>
                    <span className={styles.statValue}>
                        {statistics?.todayCount ?? 0}
                    </span>
                    <span className={styles.statLabel}>New Orders Today</span>
                </div>
            </div>

            {queueStatus && (
                <div className={styles.statGroup}>
                    <div className={styles.groupTitle}>Queue Metrics</div>
                    <div className={styles.queueGrid}>
                        <div className={styles.queueCard}>
                            <span className={styles.queueValue}>
                                {queueStatus.webhookQueue.waiting}
                            </span>
                            <span className={styles.queueLabel}>Pending</span>
                        </div>
                        <div className={styles.queueCard}>
                            <span className={styles.queueValue}>
                                {queueStatus.webhookQueue.active}
                            </span>
                            <span className={styles.queueLabel}>Active</span>
                        </div>
                    </div>
                </div>
            )}

            {statistics && (
                <div className={styles.chartContainer}>
                    <div className={styles.groupTitle} style={{ marginBottom: '1rem' }}>
                        Order Distribution
                    </div>
                    {[OrderStatus.DELIVERED, OrderStatus.SHIPPED, OrderStatus.PROCESSING, OrderStatus.PENDING].map((status) => {
                        const count = statistics.byStatus[status] || 0;
                        const percentage = statistics.total > 0 ? (count / statistics.total) * 100 : 0;

                        return (
                            <div key={status} className={styles.barRow}>
                                <span className={styles.barLabel}>{status.toLowerCase()}</span>
                                <div className={styles.track}>
                                    <div
                                        className={styles.fill}
                                        style={{ width: `${percentage}%` }}
                                    />
                                </div>
                                <span className={styles.barValue}>{count}</span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
