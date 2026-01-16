import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SyncService } from './sync.service';
import { Order, SyncLog, ShippingFeeLog } from '../database/entities';
import { QueueModule } from '../queue/queue.module';
import { EventsModule } from '../gateway/events.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([Order, SyncLog, ShippingFeeLog]),
        forwardRef(() => QueueModule),
        forwardRef(() => EventsModule),
    ],
    providers: [SyncService],
    exports: [SyncService],
})
export class SyncModule { }
