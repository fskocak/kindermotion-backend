import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { GetTeacherAlertsQueryDto } from '../dto/get-teacher-alerts-query.dto';
import { TeacherService } from '../teacher.service';

@Controller('teacher/alerts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherAlertsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get()
  findAlerts(
    @Query() query: GetTeacherAlertsQueryDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.getAlerts(query, currentUser);
  }

  @Patch(':id/acknowledge')
  acknowledgeAlert(
    @Param('id') alertId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.teacherService.acknowledgeAlert(alertId, currentUser);
  }
}
