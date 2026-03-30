import { Module } from '@nestjs/common';
import { TeacherClassesController } from './controllers/teacher-classes.controller';
import { TeacherStudentsController } from './controllers/teacher-students.controller';
import { TeacherService } from './teacher.service';

@Module({
  controllers: [TeacherClassesController, TeacherStudentsController],
  providers: [TeacherService],
})
export class TeacherModule {}
