import { Module } from '@nestjs/common';
import { TeacherClassesController } from './controllers/teacher-classes.controller';
import { TeacherStudentsController } from './controllers/teacher-students.controller';
import { TeacherService } from './teacher.service';
import { ClassesModule } from '../classes/classes.module';
import { StudentsModule } from '../students/students.module';

@Module({
  imports: [ClassesModule, StudentsModule],
  controllers: [TeacherClassesController, TeacherStudentsController],
  providers: [TeacherService],
})
export class TeacherModule {}
