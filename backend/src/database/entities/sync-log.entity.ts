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
import { SyncDirection } from '../enums';

@Entity('sync_logs')
@Index(['orderId'])
@Index(['createdAt'])
export class SyncLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    orderId: string;

    @ManyToOne(() => Order, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'orderId' })
    order: Order;

    @Column({
        type: 'enum',
        enum: SyncDirection,
    })
    direction: SyncDirection;

    @Column()
    eventType: string;

    @Column({ type: 'jsonb', nullable: true })
    previousState: Record<string, unknown>;

    @Column({ type: 'jsonb', nullable: true })
    newState: Record<string, unknown>;

    @Column({ type: 'jsonb', nullable: true })
    changes: Record<string, unknown>;

    @Column({ default: true })
    success: boolean;

    @Column({ nullable: true })
    errorMessage: string;

    @CreateDateColumn()
    createdAt: Date;
}
