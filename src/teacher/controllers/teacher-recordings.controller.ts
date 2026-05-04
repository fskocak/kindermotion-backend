import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { CreateMlProcessingJobDto } from '../dto/create-ml-processing-job.dto';
import { GetTeacherRecordingsQueryDto } from '../dto/get-teacher-recordings-query.dto';
import { UpdateMlTrackMappingsDto } from '../dto/update-ml-track-mappings.dto';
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

  @Delete(':id')
  deleteRecording(
    @Param('id') recordingId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.deleteRecording(recordingId, currentUser);
  }

  @Post('ml-jobs')
  createMlProcessingJob(
    @Body() createMlProcessingJobDto: CreateMlProcessingJobDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.createMlProcessingJob(
      createMlProcessingJobDto,
      currentUser,
    );
  }

  @Patch('ml-jobs/:id/mappings')
  updateMlTrackMappings(
    @Param('id') jobId: string,
    @Body() updateMlTrackMappingsDto: UpdateMlTrackMappingsDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.updateMlTrackMappings(
      jobId,
      updateMlTrackMappingsDto,
      currentUser,
    );
  }

  @Get('ml-jobs/:id/assets/:kind/access')
  getMlJobAssetAccess(
    @Param('id') jobId: string,
    @Param('kind') kind: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getMlJobAssetAccess(jobId, kind, currentUser);
  }
}
