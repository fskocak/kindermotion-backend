import { InferenceRuntimeConfigService } from './inference-runtime-config.service';

describe('InferenceRuntimeConfigService', () => {
  it('returns a runtime config for a valid source binding and monitoring config', async () => {
    const inferenceSourceBindingService = {
      getSourceBindingByKey: jest.fn().mockResolvedValue({
        sourceKey: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        isActive: true,
      }),
    };
    const monitoringConfigsService = {
      getMonitoringConfigByClassroomId: jest.fn().mockResolvedValue({
        id: 'config-1',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        isEnabled: true,
        distanceAlertsEnabled: true,
        motionSummaryEnabled: false,
        recordingEnabled: true,
        snapshotEnabled: true,
        proximityThresholdCm: 150,
        updatedByUserId: 'admin-1',
        createdAt: new Date('2026-04-04T12:00:00.000Z'),
        updatedAt: new Date('2026-04-04T12:00:00.000Z'),
      }),
    };
    const service = new InferenceRuntimeConfigService(
      inferenceSourceBindingService as never,
      monitoringConfigsService as never,
    );

    await expect(
      service.getRuntimeConfigBySourceKey('training-service.stub'),
    ).resolves.toMatchObject({
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: true,
      monitoringConfig: {
        id: 'config-1',
        proximityThresholdCm: 150,
      },
    });
  });

  it('returns runtime config with updated source binding values after source update', async () => {
    const inferenceSourceBindingService = {
      getSourceBindingByKey: jest.fn().mockResolvedValue({
        sourceKey: 'training-service.stub',
        classroomId: '0d3e9d8e-7b8b-493f-a614-3619547927fa',
        cameraId: '2465eff2-167e-480c-8fec-3ef0aaf51da7',
        isActive: false,
      }),
    };
    const monitoringConfigsService = {
      getMonitoringConfigByClassroomId: jest.fn().mockResolvedValue({
        id: 'config-2',
        classroomId: '0d3e9d8e-7b8b-493f-a614-3619547927fa',
        isEnabled: true,
        distanceAlertsEnabled: true,
        motionSummaryEnabled: true,
        recordingEnabled: true,
        snapshotEnabled: false,
        proximityThresholdCm: 200,
        updatedByUserId: 'admin-1',
        createdAt: new Date('2026-04-04T12:10:00.000Z'),
        updatedAt: new Date('2026-04-04T12:12:00.000Z'),
      }),
    };
    const service = new InferenceRuntimeConfigService(
      inferenceSourceBindingService as never,
      monitoringConfigsService as never,
    );

    await expect(
      service.getRuntimeConfigBySourceKey('training-service.stub'),
    ).resolves.toMatchObject({
      sourceKey: 'training-service.stub',
      classroomId: '0d3e9d8e-7b8b-493f-a614-3619547927fa',
      cameraId: '2465eff2-167e-480c-8fec-3ef0aaf51da7',
      isActive: false,
      monitoringConfig: {
        id: 'config-2',
        snapshotEnabled: false,
      },
    });
  });
});
