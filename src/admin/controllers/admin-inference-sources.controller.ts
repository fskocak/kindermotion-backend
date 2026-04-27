import {
  Body,
  Controller,
  Get,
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
import { CreateInferenceSourceDto } from '../../modules/inference-ingest/dto/create-inference-source.dto';
import { GetInferenceSourcesQueryDto } from '../../modules/inference-ingest/dto/get-inference-sources-query.dto';
import { UpdateInferenceSourceDto } from '../../modules/inference-ingest/dto/update-inference-source.dto';
import { AdminService } from '../admin.service';

@Controller('admin/inference-sources')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminInferenceSourcesController {
  constructor(private readonly adminService: AdminService) {}

  @Post()
  create(
    @Body() createInferenceSourceDto: CreateInferenceSourceDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.createInferenceSource(
      createInferenceSourceDto,
      currentUser,
    );
  }

  @Get()
  findAll(@Query() query: GetInferenceSourcesQueryDto) {
    return this.adminService.listInferenceSources(query);
  }

  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.getInferenceSourceById(id);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateInferenceSourceDto: UpdateInferenceSourceDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.adminService.updateInferenceSource(
      id,
      updateInferenceSourceDto,
      currentUser,
    );
  }
}
