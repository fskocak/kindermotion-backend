import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
import { AdminService } from '../admin.service';
import { CreateTeacherDto } from '../dto/create-teacher.dto';
import { GetAdminTeachersQueryDto } from '../dto/get-admin-teachers-query.dto';
import { UpdateTeacherDto } from '../dto/update-teacher.dto';

@Controller('admin/teachers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminTeachersController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  findAll(@Query() query: GetAdminTeachersQueryDto) {
    return this.adminService.listTeachers(query);
  }

  @Post()
  create(
    @Body() createTeacherDto: CreateTeacherDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.createTeacher(createTeacherDto, currentUser);
  }

  @Patch(':teacherId')
  update(
    @Param('teacherId', new ParseUUIDPipe()) teacherId: string,
    @Body() updateTeacherDto: UpdateTeacherDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.updateTeacher(
      teacherId,
      updateTeacherDto,
      currentUser,
    );
  }

  @Delete(':teacherId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('teacherId', new ParseUUIDPipe()) teacherId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    await this.adminService.deleteTeacher(teacherId, currentUser);
  }
}
