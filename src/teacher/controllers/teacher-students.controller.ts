import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { TeacherService } from '../teacher.service';
import { GetTeacherClassStudentsQueryDto } from '../dto/get-teacher-class-students-query.dto';
import { UpdateStudentDto } from '../../students/dto/update-student.dto';
import { CreateStudentDto } from '../../students/dto/create-student.dto';

@Controller('teacher/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherStudentsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Post()
  createStudent(
    @Body() createStudentDto: CreateStudentDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.createStudent(createStudentDto, currentUser);
  }

  @Get(':classId')
  findByClass(
    @Param('classId') classId: string,
    @Query() query: GetTeacherClassStudentsQueryDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getStudentsForClass(classId, query, currentUser);
  }

  @Patch(':studentId')
  updateStudent(
    @Param('studentId') studentId: string,
    @Body() updateStudentDto: UpdateStudentDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.updateStudent(
      studentId,
      updateStudentDto,
      currentUser,
    );
  }

  @Delete(':studentId')
  deleteStudent(
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.deleteStudent(studentId, currentUser);
  }

  @Get(':studentId/profile')
  getProfile(
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getStudentProfile(studentId, currentUser);
  }

  @Get(':studentId/reports/:jobId/access')
  getStudentReportAccess(
    @Param('studentId') studentId: string,
    @Param('jobId') jobId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getStudentReportAccess(
      studentId,
      jobId,
      currentUser,
    );
  }
}
