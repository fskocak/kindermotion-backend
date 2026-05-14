import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ClassesService } from '../classes/classes.service';
import { CreateMonitoringConfigDto } from './dto/create-monitoring-config.dto';
import type { MonitoringConfigView } from './interfaces/monitoring-config.interface';
import { UpdateMonitoringConfigDto } from './dto/update-monitoring-config.dto';

type MonitoringConfigRecord = {
  id: string;
  classroom_id: string;
  is_enabled: boolean;
  distance_alerts_enabled: boolean;
  motion_summary_enabled: boolean;
  recording_enabled: boolean;
  snapshot_enabled: boolean;
  proximity_threshold_cm: number;
  updated_by_user_id: string;
  created_at: Date;
  updated_at: Date;
};

@Injectable()
export class MonitoringConfigsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly classesService: ClassesService,
  ) {}

  async createMonitoringConfig(
    createMonitoringConfigDto: CreateMonitoringConfigDto,
    updatedByUserId: string,
  ): Promise<MonitoringConfigView> {
    await this.classesService.getClassById(
      createMonitoringConfigDto.classroomId,
    );
    await this.assertClassroomHasNoConfig(
      createMonitoringConfigDto.classroomId,
    );

    try {
      const createdConfig = await this.prismaService.monitoring_configs.create({
        data: {
          classroom_id: createMonitoringConfigDto.classroomId,
          is_enabled: createMonitoringConfigDto.isEnabled,
          distance_alerts_enabled:
            createMonitoringConfigDto.distanceAlertsEnabled,
          motion_summary_enabled:
            createMonitoringConfigDto.motionSummaryEnabled,
          recording_enabled: createMonitoringConfigDto.recordingEnabled,
          snapshot_enabled: createMonitoringConfigDto.snapshotEnabled,
          proximity_threshold_cm:
            createMonitoringConfigDto.proximityThresholdCm,
          updated_by_user_id: updatedByUserId,
        },
      });

      return this.mapMonitoringConfig(createdConfig);
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Monitoring config already exists for this classroom',
        );
      }

      throw error;
    }
  }

  async listMonitoringConfigs(): Promise<MonitoringConfigView[]> {
    const configs = await this.prismaService.monitoring_configs.findMany({
      orderBy: {
        updated_at: 'desc',
      },
    });

    return configs.map((config) => this.mapMonitoringConfig(config));
  }

  async getMonitoringConfigById(id: string): Promise<MonitoringConfigView> {
    const config = await this.prismaService.monitoring_configs.findUnique({
      where: {
        id,
      },
    });

    if (!config) {
      throw new NotFoundException('Monitoring config not found');
    }

    return this.mapMonitoringConfig(config);
  }

  async getMonitoringConfigByClassroomId(
    classroomId: string,
  ): Promise<MonitoringConfigView> {
    const config = await this.prismaService.monitoring_configs.findUnique({
      where: {
        classroom_id: classroomId,
      },
    });

    if (!config) {
      throw new NotFoundException('Monitoring config not found');
    }

    return this.mapMonitoringConfig(config);
  }

  async updateMonitoringConfig(
    id: string,
    updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    updatedByUserId: string,
  ): Promise<MonitoringConfigView> {
    await this.getMonitoringConfigById(id);

    const updatedConfig = await this.prismaService.monitoring_configs.update({
      where: {
        id,
      },
      data: {
        ...(updateMonitoringConfigDto.isEnabled !== undefined
          ? { is_enabled: updateMonitoringConfigDto.isEnabled }
          : {}),
        ...(updateMonitoringConfigDto.distanceAlertsEnabled !== undefined
          ? {
              distance_alerts_enabled:
                updateMonitoringConfigDto.distanceAlertsEnabled,
            }
          : {}),
        ...(updateMonitoringConfigDto.motionSummaryEnabled !== undefined
          ? {
              motion_summary_enabled:
                updateMonitoringConfigDto.motionSummaryEnabled,
            }
          : {}),
        ...(updateMonitoringConfigDto.recordingEnabled !== undefined
          ? { recording_enabled: updateMonitoringConfigDto.recordingEnabled }
          : {}),
        ...(updateMonitoringConfigDto.snapshotEnabled !== undefined
          ? { snapshot_enabled: updateMonitoringConfigDto.snapshotEnabled }
          : {}),
        ...(updateMonitoringConfigDto.proximityThresholdCm !== undefined
          ? {
              proximity_threshold_cm:
                updateMonitoringConfigDto.proximityThresholdCm,
            }
          : {}),
        updated_by_user_id: updatedByUserId,
      },
    });

    return this.mapMonitoringConfig(updatedConfig);
  }

  async updateMonitoringConfigByClassroomId(
    classroomId: string,
    updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    updatedByUserId: string,
  ): Promise<MonitoringConfigView> {
    const existingConfig =
      await this.getMonitoringConfigByClassroomId(classroomId);

    return this.updateMonitoringConfig(
      existingConfig.id,
      updateMonitoringConfigDto,
      updatedByUserId,
    );
  }

  private async assertClassroomHasNoConfig(classroomId: string) {
    const existingConfig =
      await this.prismaService.monitoring_configs.findUnique({
        where: {
          classroom_id: classroomId,
        },
        select: {
          id: true,
        },
      });

    if (existingConfig) {
      throw new ConflictException(
        'Monitoring config already exists for this classroom',
      );
    }
  }

  private mapMonitoringConfig(
    monitoringConfig: MonitoringConfigRecord,
  ): MonitoringConfigView {
    return {
      id: monitoringConfig.id,
      classroomId: monitoringConfig.classroom_id,
      isEnabled: monitoringConfig.is_enabled,
      distanceAlertsEnabled: monitoringConfig.distance_alerts_enabled,
      motionSummaryEnabled: monitoringConfig.motion_summary_enabled,
      recordingEnabled: monitoringConfig.recording_enabled,
      snapshotEnabled: monitoringConfig.snapshot_enabled,
      proximityThresholdCm: monitoringConfig.proximity_threshold_cm,
      updatedByUserId: monitoringConfig.updated_by_user_id,
      createdAt: monitoringConfig.created_at,
      updatedAt: monitoringConfig.updated_at,
    };
  }

  private isUniqueConstraintError(error: unknown): error is { code: string } {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
