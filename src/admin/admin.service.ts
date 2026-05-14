import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../auth/enums/role.enum';
import { ClassesService } from '../classes/classes.service';
import { CreateMonitoringConfigDto } from '../monitoring-configs/dto/create-monitoring-config.dto';
import { MonitoringConfigsService } from '../monitoring-configs/monitoring-configs.service';
import { UpdateMonitoringConfigDto } from '../monitoring-configs/dto/update-monitoring-config.dto';
import { CreateInferenceSourceDto } from '../modules/inference-ingest/dto/create-inference-source.dto';
import { GetInferenceSourcesQueryDto } from '../modules/inference-ingest/dto/get-inference-sources-query.dto';
import { UpdateInferenceSourceDto } from '../modules/inference-ingest/dto/update-inference-source.dto';
import { InferenceSourceBindingService } from '../modules/inference-ingest/inference-source-binding.service';
import { TeachersService } from '../teachers/teachers.service';
import { CreateClassDto } from './dto/create-class.dto';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { GetAdminClassesQueryDto } from './dto/get-admin-classes-query.dto';
import { GetAdminTeachersQueryDto } from './dto/get-admin-teachers-query.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly teachersService: TeachersService,
    private readonly classesService: ClassesService,
    private readonly monitoringConfigsService: MonitoringConfigsService,
    private readonly inferenceSourceBindingService: InferenceSourceBindingService,
  ) {}

  async createTeacher(
    createTeacherDto: CreateTeacherDto,
    currentUser: AuthUser,
  ) {
    const teacher = await this.teachersService.createTeacher(createTeacherDto);

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });

    return teacher;
  }

  async listTeachers(query: GetAdminTeachersQueryDto) {
    return this.teachersService.listTeachers(query);
  }

  async updateTeacher(
    teacherId: string,
    updateTeacherDto: UpdateTeacherDto,
    currentUser: AuthUser,
  ) {
    const teacher = await this.teachersService.updateTeacher(
      teacherId,
      updateTeacherDto,
    );

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });

    return teacher;
  }

  async deleteTeacher(teacherId: string, currentUser: AuthUser) {
    const teacher = await this.teachersService.getTeacherById(teacherId);

    await this.teachersService.deleteTeacher(teacherId);

    await this.createAdminLog(currentUser.sub, {
      action: 'DELETE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });
  }

  async createClass(createClassDto: CreateClassDto, currentUser: AuthUser) {
    await this.teachersService.getTeacherById(createClassDto.teacherId);
    const createdClass = await this.classesService.createClass(createClassDto);

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_CLASS',
      entity: 'class',
      entityId: createdClass.id,
      details: {
        teacherId: createClassDto.teacherId,
        name: createClassDto.name,
      },
    });

    return createdClass;
  }

  async listClasses(query: GetAdminClassesQueryDto) {
    return this.classesService.listClasses(query);
  }

  async updateClass(
    classId: string,
    updateClassDto: UpdateClassDto,
    currentUser: AuthUser,
  ) {
    await this.teachersService.getTeacherById(updateClassDto.teacherId);
    const updatedClass = await this.classesService.updateClass(
      classId,
      updateClassDto,
    );

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_CLASS',
      entity: 'class',
      entityId: updatedClass.id,
      details: {
        teacherId: updateClassDto.teacherId,
        name: updateClassDto.name,
      },
    });

    return updatedClass;
  }

  async deleteClass(classId: string, currentUser: AuthUser) {
    const classItem = await this.classesService.getClassById(classId);

    await this.classesService.deleteClass(classId);

    await this.createAdminLog(currentUser.sub, {
      action: 'DELETE_CLASS',
      entity: 'class',
      entityId: classItem.id,
      details: {
        teacherId: classItem.teacher_id,
        name: classItem.name,
      },
    });
  }

  async createMonitoringConfig(
    createMonitoringConfigDto: CreateMonitoringConfigDto,
    currentUser: AuthUser,
  ) {
    const monitoringConfig =
      await this.monitoringConfigsService.createMonitoringConfig(
        createMonitoringConfigDto,
        currentUser.sub,
      );

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_MONITORING_CONFIG',
      entity: 'monitoring_config',
      entityId: monitoringConfig.id,
      details: {
        classroomId: monitoringConfig.classroomId,
        proximityThresholdCm: monitoringConfig.proximityThresholdCm,
      },
    });

    return monitoringConfig;
  }

  async createInferenceSource(
    createInferenceSourceDto: CreateInferenceSourceDto,
    currentUser: AuthUser,
  ) {
    const inferenceSource =
      await this.inferenceSourceBindingService.createInferenceSource(
        createInferenceSourceDto,
      );

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_INFERENCE_SOURCE',
      entity: 'inference_source',
      entityId: inferenceSource.id,
      details: {
        sourceKey: inferenceSource.sourceKey,
        classroomId: inferenceSource.classroomId,
        cameraId: inferenceSource.cameraId,
        isActive: inferenceSource.isActive,
      },
    });

    return inferenceSource;
  }

  async listInferenceSources(query: GetInferenceSourcesQueryDto) {
    return this.inferenceSourceBindingService.listInferenceSources(query);
  }

  async getInferenceSourceById(id: string) {
    return this.inferenceSourceBindingService.getInferenceSourceById(id);
  }

  async updateInferenceSource(
    id: string,
    updateInferenceSourceDto: UpdateInferenceSourceDto,
    currentUser: AuthUser,
  ) {
    const inferenceSource =
      await this.inferenceSourceBindingService.updateInferenceSource(
        id,
        updateInferenceSourceDto,
      );

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_INFERENCE_SOURCE',
      entity: 'inference_source',
      entityId: inferenceSource.id,
      details: {
        sourceKey: inferenceSource.sourceKey,
        classroomId: inferenceSource.classroomId,
        cameraId: inferenceSource.cameraId,
        isActive: inferenceSource.isActive,
      },
    });

    return inferenceSource;
  }

  async listMonitoringConfigs() {
    return this.monitoringConfigsService.listMonitoringConfigs();
  }

  async getMonitoringConfigById(id: string) {
    return this.monitoringConfigsService.getMonitoringConfigById(id);
  }

  async updateMonitoringConfig(
    id: string,
    updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    currentUser: AuthUser,
  ) {
    const monitoringConfig =
      await this.monitoringConfigsService.updateMonitoringConfig(
        id,
        updateMonitoringConfigDto,
        currentUser.sub,
      );

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_MONITORING_CONFIG',
      entity: 'monitoring_config',
      entityId: monitoringConfig.id,
      details: {
        classroomId: monitoringConfig.classroomId,
      },
    });

    return monitoringConfig;
  }

  async listAdminLogs() {
    const logs = await this.prismaService.admin_logs.findMany({
      orderBy: {
        created_at: 'desc',
      },
      include: {
        admins: true,
      },
    });

    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entity_id,
      details: this.parseDetails(log.details),
      createdAt: log.created_at,
      admin: log.admins
        ? {
            id: log.admins.id,
            email: log.admins.email,
            fullName: log.admins.full_name,
            role: Role.ADMIN,
          }
        : null,
    }));
  }

  private async createAdminLog(
    adminId: string,
    input: {
      action: string;
      entity: string;
      entityId?: string;
      details?: Record<string, string | number | boolean>;
    },
  ) {
    await this.prismaService.admin_logs.create({
      data: {
        admin_id: adminId,
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId,
        details: input.details ? JSON.stringify(input.details) : null,
      },
    });
  }

  private parseDetails(details: string | null) {
    if (!details) {
      return null;
    }

    try {
      return JSON.parse(details) as Record<string, string | number | boolean>;
    } catch {
      return details;
    }
  }
}
