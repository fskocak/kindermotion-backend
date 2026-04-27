import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../auth/enums/role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthUser } from '../../auth/interfaces/auth-user.interface';
import { TeacherService } from '../teacher.service';

@Controller('teacher/classes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherClassesController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('me')
  findMyClasses(@CurrentUser() currentUser: AuthUser) {
    return this.teacherService.getMyClasses(currentUser);
  }
}
