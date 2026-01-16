import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    Index,
} from 'typeorm';
import { EventStatus, WebhookTopic } from '../enums';

@Entity('webhook_events')
@Index(['orderId'])
@Index(['status'])
@Index(['receivedAt'])
export class WebhookEvent {
    @PrimaryColumn()
    idempotencyKey: string;

    @Column({
        type: 'enum',
        enum: WebhookTopic,
    })
    topic: WebhookTopic;

    @Column()
    orderId: string;

    @Column({ type: 'jsonb' })
    payload: Record<string, unknown>;

    @Column({
        type: 'enum',
        enum: EventStatus,
        default: EventStatus.PENDING,
    })
    status: EventStatus;

    @Column({ type: 'bigint' })
    shopifyTimestamp: number;

    @Column({ type: 'int', default: 0 })
    retryCount: number;

    @Column({ nullable: true })
    errorMessage: string;

    @CreateDateColumn()
    receivedAt: Date;

    @Column({ type: 'timestamp', nullable: true })
    processedAt: Date;
}
