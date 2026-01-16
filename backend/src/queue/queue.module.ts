import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { WebhookProducer, WEBHOOK_QUEUE, OUTBOUND_QUEUE } from './producers/webhook.producer';
import { WebhookConsumer } from './consumers/webhook.consumer';
import { OutboundConsumer } from './consumers/outbound.consumer';
import { LeakyBucketService } from './rate-limiter/leaky-bucket.service';
import { SyncModule } from '../sync/sync.module';
import { WebhooksModule } from '../webhooks/webhooks.module';

@Module({
    imports: [
        BullModule.registerQueue(
            { name: WEBHOOK_QUEUE },
            { name: OUTBOUND_QUEUE },
        ),
        forwardRef(() => SyncModule),
        forwardRef(() => WebhooksModule),
    ],
    providers: [
        WebhookProducer,
        WebhookConsumer,
        OutboundConsumer,
        LeakyBucketService,
    ],
    exports: [WebhookProducer, LeakyBucketService],
})
export class QueueModule { }
