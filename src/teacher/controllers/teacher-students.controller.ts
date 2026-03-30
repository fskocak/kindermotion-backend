import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { TeacherService } from '../teacher.service';
import { GetTeacherClassStudentsQueryDto } from '../dto/get-teacher-class-students-query.dto';
import { UpdateStudentDto } from '../dto/update-student.dto';

@Controller('teacher/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherStudentsController {
  constructor(private readonly teacherService: TeacherService) {}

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
}
