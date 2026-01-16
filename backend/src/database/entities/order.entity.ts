import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    VersionColumn,
    Index,
} from 'typeorm';
import { OrderStatus } from '../enums';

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

@Entity('orders')
@Index(['status'])
@Index(['createdAt'])
export class Order {
    @PrimaryColumn('uuid')
    id: string;

    @Column({ unique: true })
    shopifyId: string;

    @Column({ nullable: true })
    shopifyOrderNumber: string;

    @Column({ type: 'jsonb' })
    shippingAddress: ShippingAddress;

    @Column({
        type: 'enum',
        enum: OrderStatus,
        default: OrderStatus.PENDING,
    })
    status: OrderStatus;

    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
    shippingFee: number;

    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
    totalPrice: number;

    @Column({ nullable: true })
    courierPartnerId: string;

    @Column({ type: 'jsonb', nullable: true })
    trackingInfo: TrackingInfo;

    @Column({ nullable: true })
    customerEmail: string;

    @Column({ nullable: true })
    customerName: string;

    @VersionColumn()
    version: number;

    @Column({ type: 'bigint', default: 0 })
    lastEventTimestamp: number;

    @Column({ type: 'jsonb', nullable: true })
    rawShopifyData: Record<string, unknown>;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
