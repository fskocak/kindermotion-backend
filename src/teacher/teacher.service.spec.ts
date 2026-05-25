import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '../auth/enums/role.enum';
import { DISTANCE_ALERT_STATUSES } from '../modules/inference-ingest/constants/distance-alert-status.constant';
import { TeacherAssetAccessService } from './teacher-asset-access.service';
import { TeacherService } from './teacher.service';

describe('TeacherService', () => {
  const currentUser = {
    sub: 'teacher-1',
    email: 'teacher@example.com',
    role: Role.TEACHER,
  };

  let service: TeacherService;
  let prismaService: {
    distance_alerts: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    video_recordings: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      count: jest.Mock;
    };
    snapshot_assets: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
    };
    teacher_logs: {
      create: jest.Mock;
    };
  };
  let classesService: {
    getOwnedClass: jest.Mock;
    getTeacherClasses: jest.Mock;
  };
  let monitoringConfigsService: {
    getMonitoringConfigByClassroomId: jest.Mock;
    updateMonitoringConfigByClassroomId: jest.Mock;
  };
  let studentsService: {
    getStudentsForClass: jest.Mock;
    createStudent: jest.Mock;
    getStudentById: jest.Mock;
    updateStudent: jest.Mock;
    deleteStudent: jest.Mock;
    getStudentProfile: jest.Mock;
  };
  let teacherAssetAccessService: {
    createAccess: jest.Mock;
  };

  beforeEach(() => {
    prismaService = {
      distance_alerts: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      video_recordings: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      snapshot_assets: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      teacher_logs: {
        create: jest.fn().mockResolvedValue(undefined),
      },
    };
    classesService = {
      getOwnedClass: jest.fn(),
      getTeacherClasses: jest.fn(),
    };
    monitoringConfigsService = {
      getMonitoringConfigByClassroomId: jest.fn(),
      updateMonitoringConfigByClassroomId: jest.fn(),
    };
    studentsService = {
      getStudentsForClass: jest.fn(),
      createStudent: jest.fn(),
      getStudentById: jest.fn(),
      updateStudent: jest.fn(),
      deleteStudent: jest.fn(),
      getStudentProfile: jest.fn(),
    };
    teacherAssetAccessService = {
      createAccess: jest.fn(),
    };

    service = new TeacherService(
      prismaService as never,
      classesService as never,
      monitoringConfigsService as never,
      studentsService as never,
      teacherAssetAccessService as never,
      {} as never,
    );
  });

  it('allows a teacher to list alerts from owned classes', async () => {
    prismaService.distance_alerts.findMany.mockResolvedValue([
      {
        id: 'alert-1',
        candidate_key: 'cand_rec_20260404T085950Z_camera01_10000_20',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        severity: 'HIGH',
        metric_type: 'proximity_duration',
        started_at: new Date('2026-04-04T09:00:00.000Z'),
        ended_at: new Date('2026-04-04T09:00:05.000Z'),
        distance_score: 0.91,
        duration_ms: 5000,
        status: DISTANCE_ALERT_STATUSES.active,
        created_at: new Date('2026-04-04T09:00:06.000Z'),
        updated_at: new Date('2026-04-04T09:00:06.000Z'),
      },
    ]);
    prismaService.video_recordings.findMany.mockResolvedValue([
      {
        id: 'recording-1',
        recording_key: 'rec_20260404T085950Z_camera01',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        started_at: new Date('2026-04-04T08:59:50.000Z'),
        ended_at: new Date('2026-04-04T09:00:20.000Z'),
        file_assets: {
          id: 'asset-1',
          asset_type: 'RECORDING',
          status: 'READY',
          content_type: 'video/mp4',
          storage_provider: 'LOCAL_DEV',
          bucket: null,
          object_key: 'recordings/class-1/video.mp4',
        },
      },
    ]);
    teacherAssetAccessService.createAccess.mockResolvedValue({
      previewUrl: 'http://localhost:8001/media/recordings/class-1/video.mp4',
      downloadUrl: 'http://localhost:8001/media/recordings/class-1/video.mp4',
      expiresAt: null,
    });

    await expect(
      service.getAlerts({ limit: 20 }, currentUser),
    ).resolves.toMatchObject([
      {
        id: 'alert-1',
        classroomId: 'class-1',
        cameraId: 'camera-1',
        severity: 'HIGH',
        metricType: 'proximity_duration',
        distanceScore: 0.91,
        durationMs: 5000,
        status: DISTANCE_ALERT_STATUSES.active,
        media: {
          recordingId: 'recording-1',
          alertOffsetSeconds: 10,
          access: {
            previewUrl:
              'http://localhost:8001/media/recordings/class-1/video.mp4',
            downloadUrl:
              'http://localhost:8001/media/recordings/class-1/video.mp4',
            expiresAt: null,
          },
        },
      },
    ]);

    expect(prismaService.distance_alerts.findMany).toHaveBeenCalledWith({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: 20,
      select: {
        id: true,
        candidate_key: true,
        classroom_id: true,
        camera_id: true,
        severity: true,
        metric_type: true,
        started_at: true,
        ended_at: true,
        distance_score: true,
        duration_ms: true,
        status: true,
        created_at: true,
        updated_at: true,
      },
    });
    expect(prismaService.video_recordings.findMany).toHaveBeenCalledWith({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
        file_assets: {
          is: {
            status: 'READY',
          },
        },
        OR: [
          {
            classroom_id: 'class-1',
            camera_id: 'camera-1',
            started_at: {
              lte: new Date('2026-04-04T09:00:00.000Z'),
            },
            ended_at: {
              gte: new Date('2026-04-04T09:00:00.000Z'),
            },
          },
          {
            recording_key: 'rec_20260404T085950Z_camera01',
          },
        ],
      },
      orderBy: {
        started_at: 'desc',
      },
      select: {
        id: true,
        recording_key: true,
        classroom_id: true,
        camera_id: true,
        started_at: true,
        ended_at: true,
        file_assets: {
          select: {
            id: true,
            asset_type: true,
            status: true,
            content_type: true,
            storage_provider: true,
            bucket: true,
            object_key: true,
          },
        },
      },
    });
    expect(teacherAssetAccessService.createAccess).toHaveBeenCalledWith({
      id: 'asset-1',
      asset_type: 'RECORDING',
      status: 'READY',
      content_type: 'video/mp4',
      storage_provider: 'LOCAL_DEV',
      bucket: null,
      object_key: 'recordings/class-1/video.mp4',
    });
  });

  it('does not expose alerts outside the teacher class scope', async () => {
    prismaService.distance_alerts.findMany.mockResolvedValue([]);

    await expect(
      service.getAlerts(
        { status: DISTANCE_ALERT_STATUSES.active, limit: 10 },
        currentUser,
      ),
    ).resolves.toEqual([]);

    expect(prismaService.video_recordings.findMany).not.toHaveBeenCalled();

    expect(prismaService.distance_alerts.findMany).toHaveBeenCalledWith({
      where: {
        status: DISTANCE_ALERT_STATUSES.active,
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: 10,
      select: {
        id: true,
        candidate_key: true,
        classroom_id: true,
        camera_id: true,
        severity: true,
        metric_type: true,
        started_at: true,
        ended_at: true,
        distance_score: true,
        duration_ms: true,
        status: true,
        created_at: true,
        updated_at: true,
      },
    });
  });

  it('allows a teacher to acknowledge an active alert in an owned class', async () => {
    const acknowledgedAt = new Date('2026-04-04T10:00:00.000Z');

    prismaService.distance_alerts.findUnique.mockResolvedValue({
      id: 'alert-1',
      classroom_id: 'class-1',
      status: DISTANCE_ALERT_STATUSES.active,
      updated_at: new Date('2026-04-04T09:00:06.000Z'),
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });
    prismaService.distance_alerts.update.mockResolvedValue({
      id: 'alert-1',
      classroom_id: 'class-1',
      status: DISTANCE_ALERT_STATUSES.acknowledged,
      updated_at: acknowledgedAt,
    });

    await expect(
      service.acknowledgeAlert('alert-1', currentUser),
    ).resolves.toEqual({
      id: 'alert-1',
      status: DISTANCE_ALERT_STATUSES.acknowledged,
      updatedAt: acknowledgedAt,
    });

    expect(classesService.getOwnedClass).toHaveBeenCalledWith(
      'class-1',
      currentUser.sub,
    );
    expect(prismaService.distance_alerts.update).toHaveBeenCalledWith({
      where: {
        id: 'alert-1',
      },
      data: {
        status: DISTANCE_ALERT_STATUSES.acknowledged,
        updated_at: expect.any(Date),
      },
      select: {
        id: true,
        classroom_id: true,
        status: true,
        updated_at: true,
      },
    });
    expect(prismaService.teacher_logs.create).toHaveBeenCalledWith({
      data: {
        teacher_id: currentUser.sub,
        action: 'ACKNOWLEDGE_DISTANCE_ALERT',
        entity: 'distance_alert',
        entity_id: 'alert-1',
        details: JSON.stringify({
          classroomId: 'class-1',
        }),
      },
    });
  });

  it('does not allow a teacher to acknowledge an alert from another class', async () => {
    prismaService.distance_alerts.findUnique.mockResolvedValue({
      id: 'alert-2',
      classroom_id: 'class-2',
      status: DISTANCE_ALERT_STATUSES.active,
      updated_at: new Date('2026-04-04T09:00:06.000Z'),
    });
    classesService.getOwnedClass.mockRejectedValue(
      new ForbiddenException('You do not have access to this class'),
    );

    await expect(
      service.acknowledgeAlert('alert-2', currentUser),
    ).rejects.toThrow(ForbiddenException);

    expect(prismaService.distance_alerts.update).not.toHaveBeenCalled();
    expect(prismaService.teacher_logs.create).not.toHaveBeenCalled();
  });

  it('returns not found when acknowledging a non-existent alert', async () => {
    prismaService.distance_alerts.findUnique.mockResolvedValue(null);

    await expect(
      service.acknowledgeAlert('missing-alert', currentUser),
    ).rejects.toThrow(new NotFoundException('Alert not found'));

    expect(classesService.getOwnedClass).not.toHaveBeenCalled();
    expect(prismaService.distance_alerts.update).not.toHaveBeenCalled();
  });

  it('treats acknowledging an already acknowledged alert as idempotent', async () => {
    const updatedAt = new Date('2026-04-04T10:05:00.000Z');

    prismaService.distance_alerts.findUnique.mockResolvedValue({
      id: 'alert-3',
      classroom_id: 'class-1',
      status: DISTANCE_ALERT_STATUSES.acknowledged,
      updated_at: updatedAt,
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });

    await expect(
      service.acknowledgeAlert('alert-3', currentUser),
    ).resolves.toEqual({
      id: 'alert-3',
      status: DISTANCE_ALERT_STATUSES.acknowledged,
      updatedAt,
    });

    expect(prismaService.distance_alerts.update).not.toHaveBeenCalled();
    expect(prismaService.teacher_logs.create).not.toHaveBeenCalled();
  });

  it('rejects acknowledging dismissed alerts', async () => {
    prismaService.distance_alerts.findUnique.mockResolvedValue({
      id: 'alert-4',
      classroom_id: 'class-1',
      status: DISTANCE_ALERT_STATUSES.dismissed,
      updated_at: new Date('2026-04-04T10:06:00.000Z'),
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });

    await expect(
      service.acknowledgeAlert('alert-4', currentUser),
    ).rejects.toThrow(ConflictException);

    expect(prismaService.distance_alerts.update).not.toHaveBeenCalled();
    expect(prismaService.teacher_logs.create).not.toHaveBeenCalled();
  });

  it('allows a teacher to view the monitoring config for the owned class', async () => {
    classesService.getTeacherClasses.mockResolvedValue([
      {
        id: 'class-1',
      },
    ]);
    monitoringConfigsService.getMonitoringConfigByClassroomId.mockResolvedValue(
      {
        id: 'config-1',
        classroomId: 'class-1',
        isEnabled: true,
        distanceAlertsEnabled: true,
        motionSummaryEnabled: false,
        recordingEnabled: true,
        snapshotEnabled: true,
        proximityThresholdCm: 150,
        updatedByUserId: 'admin-1',
        createdAt: new Date('2026-04-04T12:00:00.000Z'),
        updatedAt: new Date('2026-04-04T12:00:00.000Z'),
      },
    );

    await expect(
      service.getMonitoringConfig(currentUser),
    ).resolves.toMatchObject({
      id: 'config-1',
      classroomId: 'class-1',
      proximityThresholdCm: 150,
    });

    expect(
      monitoringConfigsService.getMonitoringConfigByClassroomId,
    ).toHaveBeenCalledWith('class-1');
  });

  it('allows a teacher to update the monitoring config for the owned class', async () => {
    classesService.getTeacherClasses.mockResolvedValue([
      {
        id: 'class-1',
      },
    ]);
    monitoringConfigsService.updateMonitoringConfigByClassroomId.mockResolvedValue(
      {
        id: 'config-1',
        classroomId: 'class-1',
        isEnabled: true,
        distanceAlertsEnabled: true,
        motionSummaryEnabled: true,
        recordingEnabled: true,
        snapshotEnabled: false,
        proximityThresholdCm: 180,
        updatedByUserId: currentUser.sub,
        createdAt: new Date('2026-04-04T12:00:00.000Z'),
        updatedAt: new Date('2026-04-04T12:30:00.000Z'),
      },
    );

    await expect(
      service.updateMonitoringConfig(
        {
          snapshotEnabled: false,
          proximityThresholdCm: 180,
        },
        currentUser,
      ),
    ).resolves.toMatchObject({
      id: 'config-1',
      classroomId: 'class-1',
      snapshotEnabled: false,
      proximityThresholdCm: 180,
    });

    expect(
      monitoringConfigsService.updateMonitoringConfigByClassroomId,
    ).toHaveBeenCalledWith(
      'class-1',
      {
        snapshotEnabled: false,
        proximityThresholdCm: 180,
      },
      currentUser.sub,
    );
    expect(prismaService.teacher_logs.create).toHaveBeenCalledWith({
      data: {
        teacher_id: currentUser.sub,
        action: 'UPDATE_MONITORING_CONFIG',
        entity: 'monitoring_config',
        entity_id: 'config-1',
        details: JSON.stringify({
          classroomId: 'class-1',
        }),
      },
    });
  });

  it('does not allow the teacher monitoring config endpoint when multiple classes are owned', async () => {
    classesService.getTeacherClasses.mockResolvedValue([
      { id: 'class-1' },
      { id: 'class-2' },
    ]);

    await expect(service.getMonitoringConfig(currentUser)).rejects.toThrow(
      new ConflictException(
        'Teacher monitoring config endpoint requires a single owned class',
      ),
    );

    expect(
      monitoringConfigsService.getMonitoringConfigByClassroomId,
    ).not.toHaveBeenCalled();
  });

  it('allows a teacher to list recordings from owned classes', async () => {
    const startedAt = new Date('2026-04-04T09:00:00.000Z');
    const endedAt = new Date('2026-04-04T09:00:10.000Z');
    const createdAt = new Date('2026-04-04T09:00:11.000Z');

    prismaService.video_recordings.findMany.mockResolvedValue([
      {
        id: 'recording-1',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        status: 'READY',
        started_at: startedAt,
        ended_at: endedAt,
        duration_ms: 10000,
        created_at: createdAt,
        updated_at: createdAt,
        file_assets: {
          id: 'asset-1',
          asset_type: 'RECORDING',
          status: 'READY',
          content_type: 'video/mp4',
        },
      },
    ]);
    prismaService.video_recordings.count.mockResolvedValue(1);
    prismaService.snapshot_assets.findMany.mockResolvedValue([]);

    await expect(
      service.getRecordings({ page: 1, limit: 20 }, currentUser),
    ).resolves.toEqual({
      items: [
        {
          id: 'recording-1',
          classroomId: 'class-1',
          cameraId: 'camera-1',
          status: 'READY',
          startedAt,
          endedAt,
          durationMs: 10000,
          createdAt,
          updatedAt: createdAt,
          assetStatus: 'READY',
          asset: {
            id: 'asset-1',
            assetType: 'RECORDING',
            status: 'READY',
            contentType: 'video/mp4',
          },
          snapshot: null,
          mlJob: null,
          access: null,
        },
      ],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    });

    expect(prismaService.video_recordings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          classes: {
            is: {
              teacher_id: currentUser.sub,
            },
          },
        },
        orderBy: [
          {
            started_at: 'desc',
          },
          {
            created_at: 'desc',
          },
        ],
        skip: 0,
        take: 20,
        select: expect.objectContaining({
          id: true,
          classroom_id: true,
          ml_processing_jobs: expect.any(Object),
        }),
      }),
    );
    expect(prismaService.video_recordings.count).toHaveBeenCalledWith({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
      },
    });
    expect(prismaService.snapshot_assets.findMany).toHaveBeenCalledWith({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
        OR: [
          {
            classroom_id: 'class-1',
            camera_id: 'camera-1',
          },
        ],
      },
      orderBy: [
        {
          captured_at: 'desc',
        },
        {
          created_at: 'desc',
        },
      ],
      select: {
        id: true,
        classroom_id: true,
        camera_id: true,
        captured_at: true,
        created_at: true,
        file_assets: {
          select: {
            id: true,
            asset_type: true,
            status: true,
            content_type: true,
          },
        },
      },
    });
  });

  it('does not expose recordings outside the teacher class scope', async () => {
    prismaService.video_recordings.findMany.mockResolvedValue([]);

    await expect(
      service.getRecordings({ page: 1, limit: 10 }, currentUser),
    ).resolves.toEqual({
      items: [],
      meta: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
    });

    expect(prismaService.video_recordings.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
      }),
      orderBy: [
        {
          started_at: 'desc',
        },
        {
          created_at: 'desc',
        },
      ],
      skip: 0,
      take: 10,
      select: expect.objectContaining({
        id: true,
        classroom_id: true,
        ml_processing_jobs: expect.any(Object),
      }),
    });
    expect(prismaService.snapshot_assets.findMany).not.toHaveBeenCalled();
  });

  it('maps an in-window snapshot relation for a recording', async () => {
    prismaService.video_recordings.findMany.mockResolvedValue([
      {
        id: 'recording-2',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        status: 'READY',
        started_at: new Date('2026-04-04T09:00:00.000Z'),
        ended_at: new Date('2026-04-04T09:00:10.000Z'),
        duration_ms: 10000,
        created_at: new Date('2026-04-04T09:00:11.000Z'),
        updated_at: new Date('2026-04-04T09:00:12.000Z'),
        file_assets: {
          id: 'asset-2',
          asset_type: 'RECORDING',
          status: 'READY',
          content_type: 'video/mp4',
        },
      },
    ]);
    prismaService.video_recordings.count.mockResolvedValue(1);
    prismaService.snapshot_assets.findMany.mockResolvedValue([
      {
        id: 'snapshot-outside-window',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        captured_at: new Date('2026-04-04T09:00:11.000Z'),
        created_at: new Date('2026-04-04T09:00:11.000Z'),
        file_assets: {
          id: 'snapshot-asset-2',
          asset_type: 'SNAPSHOT',
          status: 'READY',
          content_type: 'image/jpeg',
        },
      },
      {
        id: 'snapshot-1',
        classroom_id: 'class-1',
        camera_id: 'camera-1',
        captured_at: new Date('2026-04-04T09:00:09.000Z'),
        created_at: new Date('2026-04-04T09:00:09.000Z'),
        file_assets: {
          id: 'snapshot-asset-1',
          asset_type: 'SNAPSHOT',
          status: 'READY',
          content_type: 'image/jpeg',
        },
      },
    ]);

    await expect(
      service.getRecordings({ limit: 20 }, currentUser),
    ).resolves.toMatchObject({
      items: [
        {
          id: 'recording-2',
          snapshot: {
            id: 'snapshot-1',
            status: 'READY',
            asset: {
              id: 'snapshot-asset-1',
              assetType: 'SNAPSHOT',
              status: 'READY',
              contentType: 'image/jpeg',
            },
            access: null,
          },
        },
      ],
    });
  });

  it('returns an empty list when no recordings exist', async () => {
    prismaService.video_recordings.findMany.mockResolvedValue([]);

    await expect(
      service.getRecordings({ limit: 20 }, currentUser),
    ).resolves.toEqual({
      items: [],
      meta: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
      },
    });

    expect(prismaService.snapshot_assets.findMany).not.toHaveBeenCalled();
  });

  it('keeps access fields nullable when secure asset access is unavailable', async () => {
    prismaService.video_recordings.findMany.mockResolvedValue([
      {
        id: 'recording-3',
        classroom_id: 'class-1',
        camera_id: 'camera-3',
        status: 'READY',
        started_at: new Date('2026-04-04T09:05:00.000Z'),
        ended_at: new Date('2026-04-04T09:05:05.000Z'),
        duration_ms: 5000,
        created_at: new Date('2026-04-04T09:05:06.000Z'),
        updated_at: new Date('2026-04-04T09:05:06.000Z'),
        file_assets: {
          id: 'asset-3',
          asset_type: 'RECORDING',
          status: 'READY',
          content_type: null,
        },
      },
    ]);
    prismaService.video_recordings.count.mockResolvedValue(1);
    prismaService.snapshot_assets.findMany.mockResolvedValue([
      {
        id: 'snapshot-3',
        classroom_id: 'class-1',
        camera_id: 'camera-3',
        captured_at: new Date('2026-04-04T09:05:03.000Z'),
        created_at: new Date('2026-04-04T09:05:03.000Z'),
        file_assets: {
          id: 'snapshot-asset-3',
          asset_type: 'SNAPSHOT',
          status: 'READY',
          content_type: null,
        },
      },
    ]);

    await expect(
      service.getRecordings({ limit: 20 }, currentUser),
    ).resolves.toEqual({
      items: [
        expect.objectContaining({
          id: 'recording-3',
          access: null,
          snapshot: expect.objectContaining({
            id: 'snapshot-3',
            access: null,
          }),
        }),
      ],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    });
  });

  it('allows a teacher to get recording access for an owned class asset', async () => {
    const accessResponse = {
      previewUrl: 'https://signed.example.com/preview',
      downloadUrl: 'https://signed.example.com/download',
      expiresAt: new Date('2026-04-04T12:05:00.000Z'),
    };

    prismaService.video_recordings.findUnique.mockResolvedValue({
      id: 'recording-10',
      classroom_id: 'class-1',
      file_assets: {
        id: 'asset-10',
        asset_type: 'RECORDING',
        status: 'READY',
        content_type: 'video/mp4',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'recordings/class-1/video.mp4',
      },
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });
    teacherAssetAccessService.createAccess.mockResolvedValue(accessResponse);

    await expect(
      service.getRecordingAccess('recording-10', currentUser),
    ).resolves.toEqual(accessResponse);

    expect(classesService.getOwnedClass).toHaveBeenCalledWith(
      'class-1',
      currentUser.sub,
    );
    expect(teacherAssetAccessService.createAccess).toHaveBeenCalledWith({
      id: 'asset-10',
      asset_type: 'RECORDING',
      status: 'READY',
      content_type: 'video/mp4',
      storage_provider: 'S3',
      bucket: 'kindermotion-assets',
      object_key: 'recordings/class-1/video.mp4',
    });
  });

  it('does not allow a teacher to get recording access from another class', async () => {
    prismaService.video_recordings.findUnique.mockResolvedValue({
      id: 'recording-11',
      classroom_id: 'class-2',
      file_assets: {
        id: 'asset-11',
        asset_type: 'RECORDING',
        status: 'READY',
        content_type: 'video/mp4',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'recordings/class-2/video.mp4',
      },
    });
    classesService.getOwnedClass.mockRejectedValue(
      new ForbiddenException('You do not have access to this class'),
    );

    await expect(
      service.getRecordingAccess('recording-11', currentUser),
    ).rejects.toThrow(ForbiddenException);

    expect(teacherAssetAccessService.createAccess).not.toHaveBeenCalled();
  });

  it('allows a teacher to get snapshot access for an owned class asset', async () => {
    const accessResponse = {
      previewUrl: 'https://signed.example.com/snapshot-preview',
      downloadUrl: 'https://signed.example.com/snapshot-download',
      expiresAt: new Date('2026-04-04T12:10:00.000Z'),
    };

    prismaService.snapshot_assets.findUnique.mockResolvedValue({
      id: 'snapshot-10',
      classroom_id: 'class-1',
      file_assets: {
        id: 'asset-snapshot-10',
        asset_type: 'SNAPSHOT',
        status: 'READY',
        content_type: 'image/jpeg',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'snapshots/class-1/image.jpg',
      },
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });
    teacherAssetAccessService.createAccess.mockResolvedValue(accessResponse);

    await expect(
      service.getSnapshotAccess('snapshot-10', currentUser),
    ).resolves.toEqual(accessResponse);
  });

  it('does not allow a teacher to get snapshot access from another class', async () => {
    prismaService.snapshot_assets.findUnique.mockResolvedValue({
      id: 'snapshot-11',
      classroom_id: 'class-2',
      file_assets: {
        id: 'asset-snapshot-11',
        asset_type: 'SNAPSHOT',
        status: 'READY',
        content_type: 'image/jpeg',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'snapshots/class-2/image.jpg',
      },
    });
    classesService.getOwnedClass.mockRejectedValue(
      new ForbiddenException('You do not have access to this class'),
    );

    await expect(
      service.getSnapshotAccess('snapshot-11', currentUser),
    ).rejects.toThrow(ForbiddenException);

    expect(teacherAssetAccessService.createAccess).not.toHaveBeenCalled();
  });

  it('returns controlled error when asset metadata is incomplete', async () => {
    prismaService.video_recordings.findUnique.mockResolvedValue({
      id: 'recording-12',
      classroom_id: 'class-1',
      file_assets: {
        id: 'asset-12',
        asset_type: 'RECORDING',
        status: 'READY',
        content_type: 'video/mp4',
        storage_provider: 'S3',
        bucket: null,
        object_key: 'recordings/class-1/video.mp4',
      },
    });
    classesService.getOwnedClass.mockResolvedValue({ id: 'class-1' });
    teacherAssetAccessService.createAccess.mockRejectedValue(
      new ConflictException('Asset metadata is incomplete'),
    );

    await expect(
      service.getRecordingAccess('recording-12', currentUser),
    ).rejects.toThrow(new ConflictException('Asset metadata is incomplete'));
  });
});
