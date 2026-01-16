import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Order } from './order.entity';
import { OrderStatus } from '../enums';

@Entity('shipping_fee_logs')
@Index(['orderId'])
@Index(['createdAt'])
export class ShippingFeeLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    orderId: string;

    @ManyToOne(() => Order, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'orderId' })
    order: Order;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    previousAmount: number;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    newAmount: number;

    @Column({
        type: 'enum',
        enum: OrderStatus,
    })
    orderStatus: OrderStatus;

    @Column({ nullable: true })
    reason: string;

    @CreateDateColumn()
    createdAt: Date;
}
