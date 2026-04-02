import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminClassesController } from './controllers/admin-classes.controller';
import { AdminLogsController } from './controllers/admin-logs.controller';
import { AdminTeachersController } from './controllers/admin-teachers.controller';
import { ClassesModule } from '../classes/classes.module';
import { TeachersModule } from '../teachers/teachers.module';

@Module({
  imports: [TeachersModule, ClassesModule],
  controllers: [
    AdminTeachersController,
    AdminClassesController,
    AdminLogsController,
  ],
  providers: [AdminService],
})
export class AdminModule {}
