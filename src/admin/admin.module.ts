import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminClassesController } from './controllers/admin-classes.controller';
import { AdminInferenceSourcesController } from './controllers/admin-inference-sources.controller';
import { AdminLogsController } from './controllers/admin-logs.controller';
import { AdminMonitoringConfigsController } from './controllers/admin-monitoring-configs.controller';
import { AdminTeachersController } from './controllers/admin-teachers.controller';
import { ClassesModule } from '../classes/classes.module';
import { InferenceIngestModule } from '../modules/inference-ingest/inference-ingest.module';
import { MonitoringConfigsModule } from '../monitoring-configs/monitoring-configs.module';
import { TeachersModule } from '../teachers/teachers.module';

@Module({
  imports: [
    TeachersModule,
    ClassesModule,
    InferenceIngestModule,
    MonitoringConfigsModule,
  ],
  controllers: [
    AdminTeachersController,
    AdminClassesController,
    AdminInferenceSourcesController,
    AdminLogsController,
    AdminMonitoringConfigsController,
  ],
  providers: [AdminService],
})
export class AdminModule {}
