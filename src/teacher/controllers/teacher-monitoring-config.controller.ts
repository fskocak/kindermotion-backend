import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { UpdateMonitoringConfigDto } from '../../monitoring-configs/dto/update-monitoring-config.dto';
import { TeacherService } from '../teacher.service';

@Controller('teacher/monitoring-config')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherMonitoringConfigController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get()
  getMonitoringConfig(@CurrentUser() currentUser: AuthUser) {
    return this.teacherService.getMonitoringConfig(currentUser);
  }

  @Patch()
  updateMonitoringConfig(
    @Body() updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.updateMonitoringConfig(
      updateMonitoringConfigDto,
      currentUser,
    );
  }
}
