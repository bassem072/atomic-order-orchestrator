export enum OrderStatus {
    PENDING = 'pending',
    CONFIRMED = 'confirmed',
    PROCESSING = 'processing',
    SHIPPED = 'shipped',
    IN_TRANSIT = 'in_transit',
    OUT_FOR_DELIVERY = 'out_for_delivery',
    DELIVERED = 'delivered',
    FAILED = 'failed',
    CANCELLED = 'cancelled',
    RETURNED = 'returned',
}

export interface ShippingAddress {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    province: string;
    country: string;
    zip: string;
    phone?: string;
}

export interface TrackingInfo {
    trackingNumber?: string;
    trackingUrl?: string;
    carrier?: string;
    estimatedDelivery?: string;
}

export interface Order {
    id: string;
    shopifyId: string;
    shopifyOrderNumber: string;
    shippingAddress: ShippingAddress;
    status: OrderStatus;
    shippingFee: number;
    totalPrice: number;
    courierPartnerId?: string;
    trackingInfo?: TrackingInfo;
    customerEmail?: string;
    customerName?: string;
    version: number;
    createdAt: string;
    updatedAt: string;
}

export interface SyncLog {
    id: string;
    orderId: string;
    direction: string;
    eventType: string;
    previousState: Record<string, unknown>;
    newState: Record<string, unknown>;
    success: boolean;
    errorMessage?: string;
    createdAt: string;
}

export interface WebhookEvent {
    idempotencyKey: string;
    topic: string;
    orderId: string;
    status: string;
    receivedAt: string;
    processedAt?: string;
}

export interface QueueStatus {
    webhookQueue: {
        waiting: number;
        active: number;
        completed: number;
        failed: number;
    };
    outboundQueue: {
        waiting: number;
        active: number;
        completed: number;
        failed: number;
    };
}

export interface OrderStatistics {
    total: number;
    byStatus: Record<OrderStatus, number>;
    todayCount: number;
}

export interface ConflictInfo {
    orderId: string;
    serverVersion: number;
    localChanges: Partial<Order>;
}
