'use client';

import { useEffect, useState } from 'react';
import { Order } from '@/types';
import { useOrderStore } from '@/store/orderStore';
import { useWebSocket } from '@/hooks/useWebSocket';
import {
  VirtualizedOrderList,
  StatsPanel,
  OrderDetails,
} from '@/components/dashboard';
import styles from './page.module.css';

export default function DashboardPage() {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const {
    ordersList,
    statistics,
    queueStatus,
    isLoading,
    fetchOrders,
    fetchStatistics,
    fetchQueueStatus,
  } = useOrderStore();

  const { isConnected } = useWebSocket();

  useEffect(() => {
    fetchOrders();
    fetchStatistics();
    fetchQueueStatus();

    // Refresh statistics periodically
    const interval = setInterval(() => {
      fetchStatistics();
      fetchQueueStatus();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchOrders, fetchStatistics, fetchQueueStatus]);

  const filteredOrders = ordersList.filter((order) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      order.shopifyOrderNumber?.toLowerCase().includes(query) ||
      order.customerName?.toLowerCase().includes(query) ||
      order.customerEmail?.toLowerCase().includes(query) ||
      order.status.toLowerCase().includes(query)
    );
  });

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <h1>
            <span className={styles.logo}>⚡</span>
            Atomic Order Orchestrator
          </h1>
          <p>Real-time logistics synchronization engine</p>
        </div>
        <div className={styles.searchSection}>
          <input
            type="text"
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
        </div>
      </header>

      <main className={styles.main}>
        <aside className={styles.sidebar}>
          <StatsPanel
            statistics={statistics}
            queueStatus={queueStatus}
            isConnected={isConnected}
          />
        </aside>

        <section className={styles.orderList}>
          <div className={styles.listHeader}>
            <h2>Live Orders Feed</h2>
            <span className={styles.count}>
              {filteredOrders.length} orders
            </span>
          </div>
          {isLoading ? (
            <div className={styles.loading}>
              <div className={styles.spinner} />
              <p>Loading orders...</p>
            </div>
          ) : (
            <VirtualizedOrderList
              orders={filteredOrders}
              onSelectOrder={setSelectedOrder}
              selectedOrderId={selectedOrder?.id}
            />
          )}
        </section>

        {selectedOrder && (
          <aside className={styles.details}>
            <OrderDetails
              order={selectedOrder}
              onClose={() => setSelectedOrder(null)}
            />
          </aside>
        )}
      </main>
    </div>
  );
}
