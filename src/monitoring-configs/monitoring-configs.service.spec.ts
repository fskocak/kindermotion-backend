import { ConflictException, NotFoundException } from '@nestjs/common';
import { CreateMonitoringConfigDto } from './dto/create-monitoring-config.dto';
import { MonitoringConfigsService } from './monitoring-configs.service';

describe('MonitoringConfigsService', () => {
  let service: MonitoringConfigsService;
  let prismaService: {
    monitoring_configs: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let classesService: {
    getClassById: jest.Mock;
  };

  beforeEach(() => {
    prismaService = {
      monitoring_configs: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    classesService = {
      getClassById: jest.fn(),
    };

    service = new MonitoringConfigsService(
      prismaService as never,
      classesService as never,
    );
  });

  it('creates a monitoring config for a valid classroom', async () => {
    const dto: CreateMonitoringConfigDto = {
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      isEnabled: true,
      distanceAlertsEnabled: true,
      motionSummaryEnabled: false,
      recordingEnabled: true,
      snapshotEnabled: true,
      proximityThresholdCm: 150,
    };

    classesService.getClassById.mockResolvedValue({ id: dto.classroomId });
    prismaService.monitoring_configs.findUnique.mockResolvedValue(null);
    prismaService.monitoring_configs.create.mockResolvedValue({
      id: 'config-1',
      classroom_id: dto.classroomId,
      is_enabled: dto.isEnabled,
      distance_alerts_enabled: dto.distanceAlertsEnabled,
      motion_summary_enabled: dto.motionSummaryEnabled,
      recording_enabled: dto.recordingEnabled,
      snapshot_enabled: dto.snapshotEnabled,
      proximity_threshold_cm: dto.proximityThresholdCm,
      updated_by_user_id: 'admin-1',
      created_at: new Date('2026-04-04T12:00:00.000Z'),
      updated_at: new Date('2026-04-04T12:00:00.000Z'),
    });

    await expect(
      service.createMonitoringConfig(dto, 'admin-1'),
    ).resolves.toMatchObject({
      id: 'config-1',
      classroomId: dto.classroomId,
      motionSummaryEnabled: false,
      proximityThresholdCm: 150,
      updatedByUserId: 'admin-1',
    });
  });

  it('rejects duplicate classroom configs with a controlled conflict', async () => {
    const dto: CreateMonitoringConfigDto = {
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      isEnabled: true,
      distanceAlertsEnabled: true,
      motionSummaryEnabled: true,
      recordingEnabled: true,
      snapshotEnabled: true,
      proximityThresholdCm: 150,
    };

    classesService.getClassById.mockResolvedValue({ id: dto.classroomId });
    prismaService.monitoring_configs.findUnique.mockResolvedValue({
      id: 'config-1',
    });

    await expect(
      service.createMonitoringConfig(dto, 'admin-1'),
    ).rejects.toThrow(
      new ConflictException(
        'Monitoring config already exists for this classroom',
      ),
    );
  });

  it('fails with not found for invalid classroom ids', async () => {
    const dto: CreateMonitoringConfigDto = {
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      isEnabled: true,
      distanceAlertsEnabled: true,
      motionSummaryEnabled: true,
      recordingEnabled: true,
      snapshotEnabled: true,
      proximityThresholdCm: 150,
    };

    classesService.getClassById.mockRejectedValue(
      new NotFoundException('Class not found'),
    );

    await expect(
      service.createMonitoringConfig(dto, 'admin-1'),
    ).rejects.toThrow(new NotFoundException('Class not found'));
  });
});
