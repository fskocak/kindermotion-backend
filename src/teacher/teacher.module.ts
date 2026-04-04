import { Module } from '@nestjs/common';
import { TeacherAlertsController } from './controllers/teacher-alerts.controller';
import { TeacherClassesController } from './controllers/teacher-classes.controller';
import { TeacherMonitoringConfigController } from './controllers/teacher-monitoring-config.controller';
import { TeacherRecordingsController } from './controllers/teacher-recordings.controller';
import { TeacherSnapshotsController } from './controllers/teacher-snapshots.controller';
import { TeacherStudentsController } from './controllers/teacher-students.controller';
import { TeacherAssetAccessService } from './teacher-asset-access.service';
import { TeacherService } from './teacher.service';
import { ClassesModule } from '../classes/classes.module';
import { MonitoringConfigsModule } from '../monitoring-configs/monitoring-configs.module';
import { StudentsModule } from '../students/students.module';

@Module({
  imports: [ClassesModule, MonitoringConfigsModule, StudentsModule],
  controllers: [
    TeacherAlertsController,
    TeacherClassesController,
    TeacherMonitoringConfigController,
    TeacherRecordingsController,
    TeacherSnapshotsController,
    TeacherStudentsController,
  ],
  providers: [TeacherService, TeacherAssetAccessService],
})
export class TeacherModule {}
