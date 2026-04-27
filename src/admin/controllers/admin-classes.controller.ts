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
import { CreateClassDto } from '../dto/create-class.dto';
import { GetAdminClassesQueryDto } from '../dto/get-admin-classes-query.dto';
import { UpdateClassDto } from '../dto/update-class.dto';

@Controller('admin/classes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminClassesController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  findAll(@Query() query: GetAdminClassesQueryDto) {
    return this.adminService.listClasses(query);
  }

  @Post()
  create(
    @Body() createClassDto: CreateClassDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.createClass(createClassDto, currentUser);
  }

  @Patch(':classId')
  update(
    @Param('classId', new ParseUUIDPipe()) classId: string,
    @Body() updateClassDto: UpdateClassDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.updateClass(classId, updateClassDto, currentUser);
  }

  @Delete(':classId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('classId', new ParseUUIDPipe()) classId: string,
    @CurrentUser() currentUser: AuthUser,
  ) {
    await this.adminService.deleteClass(classId, currentUser);
  }
}
