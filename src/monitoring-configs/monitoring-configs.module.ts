import { Module } from '@nestjs/common';
import { ClassesModule } from '../classes/classes.module';
import { MonitoringConfigsService } from './monitoring-configs.service';

@Module({
  imports: [ClassesModule],
  providers: [MonitoringConfigsService],
  exports: [MonitoringConfigsService],
})
export class MonitoringConfigsModule {}
