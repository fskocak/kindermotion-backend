import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { GetTeacherRecordingsQueryDto } from '../dto/get-teacher-recordings-query.dto';
import { TeacherService } from '../teacher.service';

@Controller('teacher/recordings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherRecordingsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get()
  findRecordings(
    @Query() query: GetTeacherRecordingsQueryDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getRecordings(query, currentUser);
  }

  @Get(':id/access')
  getRecordingAccess(
    @Param('id') recordingId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getRecordingAccess(recordingId, currentUser);
  }
}
