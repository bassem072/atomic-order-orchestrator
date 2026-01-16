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

export enum EventStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  PROCESSED = 'processed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

export enum WebhookTopic {
  ORDERS_CREATE = 'orders/create',
  ORDERS_UPDATED = 'orders/updated',
  ORDERS_FULFILLED = 'orders/fulfilled',
  ORDERS_CANCELLED = 'orders/cancelled',
}

export enum SyncDirection {
  SHOPIFY_TO_FINCART = 'shopify_to_fincart',
  FINCART_TO_SHOPIFY = 'fincart_to_shopify',
  COURIER_TO_FINCART = 'courier_to_fincart',
}
