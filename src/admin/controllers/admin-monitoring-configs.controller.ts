import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { CreateMonitoringConfigDto } from '../../monitoring-configs/dto/create-monitoring-config.dto';
import { UpdateMonitoringConfigDto } from '../../monitoring-configs/dto/update-monitoring-config.dto';
import { AdminService } from '../admin.service';

@Controller('admin/monitoring-configs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminMonitoringConfigsController {
  constructor(private readonly adminService: AdminService) {}

  @Post()
  create(
    @Body() createMonitoringConfigDto: CreateMonitoringConfigDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.createMonitoringConfig(
      createMonitoringConfigDto,
      currentUser,
    );
  }

  @Get()
  findAll() {
    return this.adminService.listMonitoringConfigs();
  }

  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.getMonitoringConfigById(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.updateMonitoringConfig(
      id,
      updateMonitoringConfigDto,
      currentUser,
    );
  }
}
