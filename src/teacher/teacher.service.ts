import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { ClassesService } from '../classes/classes.service';
import { MonitoringConfigsService } from '../monitoring-configs/monitoring-configs.service';
import { StudentsService } from '../students/students.service';
import { CreateStudentDto } from '../students/dto/create-student.dto';
import { GetTeacherClassStudentsQueryDto } from './dto/get-teacher-class-students-query.dto';
import { UpdateStudentDto } from '../students/dto/update-student.dto';
import { GetTeacherAlertsQueryDto } from './dto/get-teacher-alerts-query.dto';
import { GetTeacherRecordingsQueryDto } from './dto/get-teacher-recordings-query.dto';
import { CreateMlProcessingJobDto } from './dto/create-ml-processing-job.dto';
import { UpdateMlTrackMappingsDto } from './dto/update-ml-track-mappings.dto';
import { UpsertTeacherAlertWatchPairDto } from './dto/upsert-teacher-alert-watch-pair.dto';
import { DISTANCE_ALERT_STATUSES } from '../modules/inference-ingest/constants/distance-alert-status.constant';
import {
  FILE_ASSET_STATUSES,
  FILE_ASSET_TYPES,
} from '../modules/inference-ingest/constants/file-asset.constant';
import { UpdateMonitoringConfigDto } from '../monitoring-configs/dto/update-monitoring-config.dto';
import type { TeacherAssetAccessView } from './interfaces/teacher-asset-access-view.interface';
import type {
  TeacherRecordingView,
  TeacherSnapshotView,
} from './interfaces/teacher-recording-view.interface';
import { TeacherAssetAccessService } from './teacher-asset-access.service';

type DistanceAlertListRecord = {
  id: string;
  candidate_key: string;
  classroom_id: string;
  camera_id: string;
  severity: string;
  metric_type: string;
  started_at: Date;
  ended_at: Date;
  distance_score: number | null;
  duration_ms: number | null;
  status: string;
  created_at: Date;
  updated_at: Date;
};

type AlertMediaRecordingRecord = {
  id: string;
  recording_key: string;
  classroom_id: string;
  camera_id: string;
  started_at: Date;
  ended_at: Date;
  file_assets: FileAssetAccessRecord;
};

type DistanceAlertStatusRecord = {
  id: string;
  classroom_id: string;
  status: string;
  updated_at: Date;
};

type AlertWatchPairRecord = {
  id: string;
  classroom_id: string;
  first_student_id: string;
  second_student_id: string;
  threshold_px: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  first_student: {
    id: string;
    full_name: string;
    student_id: number | null;
  };
  second_student: {
    id: string;
    full_name: string;
    student_id: number | null;
  };
};

type FileAssetRecord = {
  id: string;
  asset_type: string;
  status: string;
  content_type: string | null;
};

type FileAssetAccessRecord = FileAssetRecord & {
  storage_provider: string;
  bucket: string | null;
  object_key: string;
};

type VideoRecordingListRecord = {
  id: string;
  classroom_id: string;
  camera_id: string;
  status: string;
  started_at: Date;
  ended_at: Date;
  duration_ms: number | null;
  created_at: Date;
  updated_at: Date;
  file_assets: FileAssetRecord;
  ml_processing_jobs: MlProcessingJobRecord | null;
};

type SnapshotAssetListRecord = {
  id: string;
  classroom_id: string;
  camera_id: string;
  captured_at: Date;
  created_at: Date;
  file_assets: FileAssetRecord;
};

type MlArtifactRecord = FileAssetRecord & {
  storage_provider?: string;
  bucket?: string | null;
  object_key?: string;
};

type MlTrackMappingRecord = {
  id: string;
  track_id: number;
  student_id: string;
};

type MlProcessingJobRecord = {
  id: string;
  status: string;
  run_id: string | null;
  track_ids: Prisma.JsonValue | null;
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
  processed_video_asset?: MlArtifactRecord | null;
  report_asset?: MlArtifactRecord | null;
  prediction_csv_asset?: MlArtifactRecord | null;
  mappings?: MlTrackMappingRecord[];
};

@Injectable()
export class TeacherService {
  private readonly logger = new Logger(TeacherService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly classesService: ClassesService,
    private readonly monitoringConfigsService: MonitoringConfigsService,
    private readonly studentsService: StudentsService,
    private readonly teacherAssetAccessService: TeacherAssetAccessService,
    private readonly configService: ConfigService,
  ) {}

  async getMyClasses(currentUser: AuthUser) {
    return this.classesService.getTeacherClasses(currentUser.sub);
  }

  async getAlertWatchPair(classroomId: string, currentUser: AuthUser) {
    await this.classesService.getOwnedClass(classroomId, currentUser.sub);

    const watchPair =
      await this.prismaService.distance_alert_watch_pairs.findUnique({
        where: {
          classroom_id: classroomId,
        },
        select: this.getAlertWatchPairSelect(),
      });

    return watchPair ? this.mapAlertWatchPair(watchPair) : null;
  }

  async upsertAlertWatchPair(
    dto: UpsertTeacherAlertWatchPairDto,
    currentUser: AuthUser,
  ) {
    if (dto.firstStudentId === dto.secondStudentId) {
      throw new BadRequestException('Watch pair requires two different students');
    }

    await this.classesService.getOwnedClass(dto.classroomId, currentUser.sub);
    await this.ensureWatchPairStudentsBelongToClass(
      dto.classroomId,
      dto.firstStudentId,
      dto.secondStudentId,
    );

    const watchPair =
      await this.prismaService.distance_alert_watch_pairs.upsert({
        where: {
          classroom_id: dto.classroomId,
        },
        create: {
          classroom_id: dto.classroomId,
          first_student_id: dto.firstStudentId,
          second_student_id: dto.secondStudentId,
          threshold_px: 120,
          is_active: true,
        },
        update: {
          first_student_id: dto.firstStudentId,
          second_student_id: dto.secondStudentId,
          threshold_px: 120,
          is_active: true,
        },
        select: this.getAlertWatchPairSelect(),
      });

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'UPSERT_DISTANCE_ALERT_WATCH_PAIR',
        entity: 'distance_alert_watch_pair',
        entity_id: watchPair.id,
        details: JSON.stringify({
          classroomId: dto.classroomId,
          firstStudentId: dto.firstStudentId,
          secondStudentId: dto.secondStudentId,
          thresholdPx: 120,
        }),
      },
    });

    return this.mapAlertWatchPair(watchPair);
  }

  async deleteAlertWatchPair(classroomId: string, currentUser: AuthUser) {
    await this.classesService.getOwnedClass(classroomId, currentUser.sub);

    const watchPair =
      await this.prismaService.distance_alert_watch_pairs.findUnique({
        where: {
          classroom_id: classroomId,
        },
        select: {
          id: true,
        },
      });

    if (!watchPair) {
      return {
        success: true,
      };
    }

    await this.prismaService.distance_alert_watch_pairs.delete({
      where: {
        classroom_id: classroomId,
      },
    });

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'DELETE_DISTANCE_ALERT_WATCH_PAIR',
        entity: 'distance_alert_watch_pair',
        entity_id: watchPair.id,
        details: JSON.stringify({
          classroomId,
        }),
      },
    });

    return {
      success: true,
    };
  }

  async getAlerts(query: GetTeacherAlertsQueryDto, currentUser: AuthUser) {
    const alerts = await this.prismaService.distance_alerts.findMany({
      where: this.buildTeacherAlertsWhere(currentUser.sub, query.status),
      orderBy: {
        created_at: 'desc',
      },
      take: query.limit,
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

    const recordings = await this.findAlertMediaRecordings(alerts, currentUser);
    const recordingsByAlertId = new Map(
      alerts.map((alert) => [
        alert.id,
        this.findMatchingAlertRecording(alert, recordings),
      ]),
    );

    return Promise.all(
      alerts.map((alert) =>
        this.mapDistanceAlert(alert, recordingsByAlertId.get(alert.id) ?? null),
      ),
    );
  }

  async acknowledgeAlert(alertId: string, currentUser: AuthUser) {
    const alert = await this.prismaService.distance_alerts.findUnique({
      where: {
        id: alertId,
      },
      select: {
        id: true,
        classroom_id: true,
        status: true,
        updated_at: true,
      },
    });

    if (!alert) {
      throw new NotFoundException('Alert not found');
    }

    await this.classesService.getOwnedClass(
      alert.classroom_id,
      currentUser.sub,
    );

    if (alert.status === DISTANCE_ALERT_STATUSES.acknowledged) {
      return this.mapAcknowledgedAlert(alert);
    }

    if (alert.status !== DISTANCE_ALERT_STATUSES.active) {
      throw new ConflictException(
        'Alert cannot be acknowledged from current status',
      );
    }

    const acknowledgedAt = new Date();
    const updatedAlert = await this.prismaService.distance_alerts.update({
      where: {
        id: alertId,
      },
      data: {
        status: DISTANCE_ALERT_STATUSES.acknowledged,
        updated_at: acknowledgedAt,
      },
      select: {
        id: true,
        classroom_id: true,
        status: true,
        updated_at: true,
      },
    });

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'ACKNOWLEDGE_DISTANCE_ALERT',
        entity: 'distance_alert',
        entity_id: updatedAlert.id,
        details: JSON.stringify({
          classroomId: updatedAlert.classroom_id,
        }),
      },
    });

    return this.mapAcknowledgedAlert(updatedAlert);
  }

  async getRecordings(
    query: GetTeacherRecordingsQueryDto,
    currentUser: AuthUser,
  ): Promise<{
    items: TeacherRecordingView[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const where: Prisma.video_recordingsWhereInput = {
      classes: {
        is: {
          teacher_id: currentUser.sub,
        },
      },
      classroom_id: query.classId,
    };

    if (query.date) {
      const dayStart = new Date(query.date);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

      where.started_at = {
        gte: dayStart,
        lt: dayEnd,
      };
    }

    const [recordings, total] = await Promise.all([
      this.prismaService.video_recordings.findMany({
        where,
        orderBy: [
          {
            started_at: 'desc',
          },
          {
            created_at: 'desc',
          },
        ],
        skip,
        take: limit,
        select: {
          id: true,
          classroom_id: true,
          camera_id: true,
          status: true,
          started_at: true,
          ended_at: true,
          duration_ms: true,
          created_at: true,
          updated_at: true,
          file_assets: {
            select: {
              id: true,
              asset_type: true,
              status: true,
              content_type: true,
            },
          },
          ml_processing_jobs: {
            select: {
              id: true,
              status: true,
              run_id: true,
              track_ids: true,
              error_message: true,
              created_at: true,
              updated_at: true,
              processed_video_asset: {
                select: {
                  id: true,
                  asset_type: true,
                  status: true,
                  content_type: true,
                },
              },
              report_asset: {
                select: {
                  id: true,
                  asset_type: true,
                  status: true,
                  content_type: true,
                },
              },
              prediction_csv_asset: {
                select: {
                  id: true,
                  asset_type: true,
                  status: true,
                  content_type: true,
                },
              },
              mappings: {
                select: {
                  id: true,
                  track_id: true,
                  student_id: true,
                },
              },
            },
          },
        },
      }),
      this.prismaService.video_recordings.count({
        where,
      }),
    ]);

    const meta = {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };

    if (recordings.length === 0) {
      return {
        items: [],
        meta,
      };
    }

    const snapshotPairs = Array.from(
      new Map(
        recordings.map((recording) => [
          `${recording.classroom_id}:${recording.camera_id}`,
          {
            classroom_id: recording.classroom_id,
            camera_id: recording.camera_id,
          },
        ]),
      ).values(),
    );

    const snapshots = await this.prismaService.snapshot_assets.findMany({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
        OR: snapshotPairs,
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

    const snapshotsByPair = new Map<string, SnapshotAssetListRecord[]>();

    for (const snapshot of snapshots) {
      const pairKey = this.getClassroomCameraPairKey(
        snapshot.classroom_id,
        snapshot.camera_id,
      );
      const currentSnapshots = snapshotsByPair.get(pairKey) ?? [];
      currentSnapshots.push(snapshot);
      snapshotsByPair.set(pairKey, currentSnapshots);
    }

    return {
      items: recordings.map((recording) =>
        this.mapRecording(
          recording,
          this.findMatchingSnapshot(recording, snapshotsByPair),
        ),
      ),
      meta,
    };
  }

  async getRecordingAccess(
    recordingId: string,
    currentUser: AuthUser,
  ): Promise<TeacherAssetAccessView> {
    const recording = await this.prismaService.video_recordings.findUnique({
      where: {
        id: recordingId,
      },
      select: {
        id: true,
        classroom_id: true,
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

    if (!recording) {
      throw new NotFoundException('Recording not found');
    }

    await this.classesService.getOwnedClass(
      recording.classroom_id,
      currentUser.sub,
    );

    return this.teacherAssetAccessService.createAccess(recording.file_assets);
  }

  async deleteRecording(recordingId: string, currentUser: AuthUser) {
    const recording = await this.prismaService.video_recordings.findUnique({
      where: {
        id: recordingId,
      },
      select: {
        id: true,
        classroom_id: true,
        recording_key: true,
        file_assets: {
          select: {
            id: true,
            object_key: true,
            storage_provider: true,
            bucket: true,
          },
        },
        ml_processing_jobs: {
          select: {
            id: true,
            processed_video_asset: {
              select: {
                id: true,
                object_key: true,
                storage_provider: true,
                bucket: true,
              },
            },
            report_asset: {
              select: {
                id: true,
                object_key: true,
                storage_provider: true,
                bucket: true,
              },
            },
            prediction_csv_asset: {
              select: {
                id: true,
                object_key: true,
                storage_provider: true,
                bucket: true,
              },
            },
          },
        },
      },
    });

    if (!recording) {
      throw new NotFoundException('Recording not found');
    }

    await this.classesService.getOwnedClass(recording.classroom_id, currentUser.sub);

    const cleanupAssets = [
      recording.file_assets,
      recording.ml_processing_jobs?.processed_video_asset,
      recording.ml_processing_jobs?.report_asset,
      recording.ml_processing_jobs?.prediction_csv_asset,
    ].filter(
      (
        value,
      ): value is {
        id: string;
        object_key: string;
        storage_provider: string;
        bucket: string | null;
      } => Boolean(value),
    );

    await this.prismaService.$transaction(async (tx) => {
      if (recording.ml_processing_jobs) {
        await tx.ml_processing_jobs.delete({
          where: {
            id: recording.ml_processing_jobs.id,
          },
        });
      }

      await tx.video_recordings.delete({
        where: {
          id: recording.id,
        },
      });

      const mlAssetIds = cleanupAssets
        .slice(1)
        .map((asset) => asset.id);

      if (mlAssetIds.length > 0) {
        await tx.file_assets.deleteMany({
          where: {
            id: {
              in: mlAssetIds,
            },
          },
        });
      }

      await tx.file_assets.delete({
        where: {
          id: recording.file_assets.id,
        },
      });

      await tx.teacher_logs.create({
        data: {
          teacher_id: currentUser.sub,
          action: 'DELETE_RECORDING',
          entity: 'video_recording',
          entity_id: recording.id,
          details: JSON.stringify({
            classroomId: recording.classroom_id,
            recordingKey: recording.recording_key,
            mlJobDeleted: Boolean(recording.ml_processing_jobs),
          }),
        },
      });
    });

    await this.cleanupTrainingServiceRecording(
      recording.recording_key,
      cleanupAssets.map((asset) => ({
        objectKey: asset.object_key,
        storageProvider: asset.storage_provider,
        bucket: asset.bucket,
      })),
    ).catch((error: unknown) => {
      this.logger.warn(
        `Recording assets cleanup failed after database delete recordingId=${recording.id}: ${String(error)}`,
      );
    });

    return {
      success: true,
    };
  }

  async createMlProcessingJob(
    createMlProcessingJobDto: CreateMlProcessingJobDto,
    currentUser: AuthUser,
  ) {
    const recording = await this.prismaService.video_recordings.findUnique({
      where: {
        recording_key: createMlProcessingJobDto.recordingKey,
      },
      select: {
        id: true,
        classroom_id: true,
      },
    });

    if (!recording) {
      throw new NotFoundException('Recording not found for ML job');
    }

    await this.classesService.getOwnedClass(recording.classroom_id, currentUser.sub);

    const existingJob = await this.prismaService.ml_processing_jobs.findUnique({
      where: {
        recording_id: recording.id,
      },
      select: {
        id: true,
      },
    });

    if (existingJob) {
      return this.getMlProcessingJob(existingJob.id, currentUser);
    }

    const job = await this.prismaService.$transaction(async (tx) => {
      const processedVideoAssetId = createMlProcessingJobDto.artifacts.processedVideo
        ? await this.createMlArtifactAsset(
            tx,
            FILE_ASSET_TYPES.processedVideo,
            createMlProcessingJobDto.artifacts.processedVideo,
          )
        : null;
      const reportAssetId = createMlProcessingJobDto.artifacts.reportPdf
        ? await this.createMlArtifactAsset(
            tx,
            FILE_ASSET_TYPES.reportPdf,
            createMlProcessingJobDto.artifacts.reportPdf,
          )
        : null;
      const predictionCsvAssetId = createMlProcessingJobDto.artifacts.predictionCsv
        ? await this.createMlArtifactAsset(
            tx,
            FILE_ASSET_TYPES.predictionCsv,
            createMlProcessingJobDto.artifacts.predictionCsv,
          )
        : null;

      return tx.ml_processing_jobs.create({
        data: {
          recording_id: recording.id,
          classroom_id: recording.classroom_id,
          status: createMlProcessingJobDto.status,
          run_id: createMlProcessingJobDto.runId,
          track_ids: createMlProcessingJobDto.trackIds,
          error_message: createMlProcessingJobDto.errorMessage,
          processed_video_asset_id: processedVideoAssetId,
          report_asset_id: reportAssetId,
          prediction_csv_asset_id: predictionCsvAssetId,
        },
        select: this.getMlProcessingJobSelect(),
      });
    });

    return this.mapMlProcessingJob(job);
  }

  async updateMlTrackMappings(
    jobId: string,
    updateMlTrackMappingsDto: UpdateMlTrackMappingsDto,
    currentUser: AuthUser,
  ) {
    const job = await this.prismaService.ml_processing_jobs.findUnique({
      where: {
        id: jobId,
      },
      select: {
        id: true,
        classroom_id: true,
        track_ids: true,
      },
    });

    if (!job) {
      throw new NotFoundException('ML job not found');
    }

    await this.classesService.getOwnedClass(job.classroom_id, currentUser.sub);

    const trackIds = this.normalizeTrackIds(job.track_ids);
    const submittedTrackIds = updateMlTrackMappingsDto.mappings.map(
      (mapping) => mapping.trackId,
    );

    const unknownTrackId = submittedTrackIds.find(
      (trackId) => !trackIds.includes(trackId),
    );
    if (unknownTrackId !== undefined) {
      throw new ConflictException(`Track ID ${unknownTrackId} is not part of this ML job`);
    }

    const students = await this.prismaService.students.findMany({
      where: {
        id: {
          in: updateMlTrackMappingsDto.mappings.map((mapping) => mapping.studentId),
        },
        class_id: job.classroom_id,
      },
      select: {
        id: true,
      },
    });
    const validStudentIds = new Set(students.map((student) => student.id));
    const invalidStudentId = updateMlTrackMappingsDto.mappings.find(
      (mapping) => !validStudentIds.has(mapping.studentId),
    )?.studentId;

    if (invalidStudentId) {
      throw new ConflictException(
        `Student ${invalidStudentId} does not belong to this classroom`,
      );
    }

    const updatedJob = await this.prismaService.$transaction(async (tx) => {
      await tx.ml_track_student_mappings.deleteMany({
        where: {
          job_id: job.id,
        },
      });

      await tx.ml_track_student_mappings.createMany({
        data: updateMlTrackMappingsDto.mappings.map((mapping) => ({
          job_id: job.id,
          track_id: mapping.trackId,
          student_id: mapping.studentId,
        })),
      });

      return tx.ml_processing_jobs.findUniqueOrThrow({
        where: {
          id: job.id,
        },
        select: this.getMlProcessingJobSelect(),
      });
    });

    return this.mapMlProcessingJob(updatedJob);
  }

  async getMlJobAssetAccess(
    jobId: string,
    kind: string,
    currentUser: AuthUser,
  ): Promise<TeacherAssetAccessView> {
    const job = await this.prismaService.ml_processing_jobs.findUnique({
      where: {
        id: jobId,
      },
      select: {
        classroom_id: true,
        processed_video_asset: {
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
        report_asset: {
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
        prediction_csv_asset: {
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

    if (!job) {
      throw new NotFoundException('ML job not found');
    }

    await this.classesService.getOwnedClass(job.classroom_id, currentUser.sub);

    const asset =
      kind === 'processed-video'
        ? job.processed_video_asset
        : kind === 'report-pdf'
          ? job.report_asset
          : kind === 'prediction-csv'
            ? job.prediction_csv_asset
            : null;

    if (!asset) {
      throw new NotFoundException('ML artifact not found');
    }

    return this.teacherAssetAccessService.createAccess(asset);
  }

  async getSnapshotAccess(
    snapshotId: string,
    currentUser: AuthUser,
  ): Promise<TeacherAssetAccessView> {
    const snapshot = await this.prismaService.snapshot_assets.findUnique({
      where: {
        id: snapshotId,
      },
      select: {
        id: true,
        classroom_id: true,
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

    if (!snapshot) {
      throw new NotFoundException('Snapshot not found');
    }

    await this.classesService.getOwnedClass(
      snapshot.classroom_id,
      currentUser.sub,
    );

    return this.teacherAssetAccessService.createAccess(snapshot.file_assets);
  }

  async getMonitoringConfig(currentUser: AuthUser) {
    const ownedClass = await this.getSingleOwnedClass(currentUser);

    return this.monitoringConfigsService.getMonitoringConfigByClassroomId(
      ownedClass.id,
    );
  }

  async updateMonitoringConfig(
    updateMonitoringConfigDto: UpdateMonitoringConfigDto,
    currentUser: AuthUser,
  ) {
    const ownedClass = await this.getSingleOwnedClass(currentUser);
    const monitoringConfig =
      await this.monitoringConfigsService.updateMonitoringConfigByClassroomId(
        ownedClass.id,
        updateMonitoringConfigDto,
        currentUser.sub,
      );

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'UPDATE_MONITORING_CONFIG',
        entity: 'monitoring_config',
        entity_id: monitoringConfig.id,
        details: JSON.stringify({
          classroomId: monitoringConfig.classroomId,
        }),
      },
    });

    return monitoringConfig;
  }

  async getStudentsForClass(
    classId: string,
    query: GetTeacherClassStudentsQueryDto,
    currentUser: AuthUser,
  ) {
    const ownedClass = await this.classesService.getOwnedClass(
      classId,
      currentUser.sub,
    );

    return this.studentsService.getStudentsForClass(ownedClass, query);
  }

  async createStudent(
    createStudentDto: CreateStudentDto,
    currentUser: AuthUser,
  ) {
    const ownedClass = await this.classesService.getOwnedClass(
      createStudentDto.classId,
      currentUser.sub,
    );
    const newStudent = await this.studentsService.createStudent(
      createStudentDto,
      ownedClass,
    );

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'CREATE_STUDENT',
        entity: 'student',
        entity_id: newStudent.id,
        details: JSON.stringify({
          fullName: newStudent.fullName,
          classId: createStudentDto.classId,
        }),
      },
    });

    return newStudent;
  }

  async updateStudent(
    studentId: string,
    updateStudentDto: UpdateStudentDto,
    currentUser: AuthUser,
  ) {
    const existingStudent =
      await this.studentsService.getStudentById(studentId);
    const ownedClass = await this.classesService.getOwnedClass(
      existingStudent.class_id,
      currentUser.sub,
    );
    const updatedStudent = await this.studentsService.updateStudent(
      existingStudent,
      updateStudentDto,
      ownedClass,
    );

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'UPDATE_STUDENT',
        entity: 'student',
        entity_id: updatedStudent.id,
        details: JSON.stringify({
          updatedFields: Object.keys(updateStudentDto),
        }),
      },
    });

    return updatedStudent;
  }

  async deleteStudent(studentId: string, currentUser: AuthUser) {
    const existingStudent =
      await this.studentsService.getStudentById(studentId);

    await this.classesService.getOwnedClass(
      existingStudent.class_id,
      currentUser.sub,
    );
    await this.studentsService.deleteStudent(studentId);

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'DELETE_STUDENT',
        entity: 'student',
        entity_id: studentId,
        details: JSON.stringify({
          classId: existingStudent.class_id,
          fullName: existingStudent.full_name,
        }),
      },
    });

    return {
      success: true,
    };
  }

  async getStudentProfile(studentId: string, currentUser: AuthUser) {
    const student = await this.studentsService.getStudentById(studentId);
    const ownedClass = await this.classesService.getOwnedClass(
      student.class_id,
      currentUser.sub,
    );
    const [profile, reports] = await Promise.all([
      this.studentsService.getStudentProfile(student, ownedClass),
      this.prismaService.ml_track_student_mappings.findMany({
        where: {
          student_id: student.id,
          job: {
            classroom_id: ownedClass.id,
            report_asset: {
              isNot: null,
            },
          },
        },
        orderBy: {
          created_at: 'desc',
        },
        select: {
          track_id: true,
          job: {
            select: {
              id: true,
              run_id: true,
              status: true,
              created_at: true,
              updated_at: true,
              video_recordings: {
                select: {
                  started_at: true,
                  ended_at: true,
                },
              },
              report_asset: {
                select: {
                  id: true,
                  asset_type: true,
                  status: true,
                  content_type: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      ...profile,
      reports: reports.map((mapping) => ({
        jobId: mapping.job.id,
        runId: mapping.job.run_id,
        status: mapping.job.status,
        trackId: mapping.track_id,
        createdAt: mapping.job.created_at,
        updatedAt: mapping.job.updated_at,
        recordingStartedAt: mapping.job.video_recordings.started_at,
        recordingEndedAt: mapping.job.video_recordings.ended_at,
        reportAsset: mapping.job.report_asset
          ? this.mapAsset(mapping.job.report_asset)
          : null,
      })),
    };
  }

  async getStudentReportAccess(
    studentId: string,
    jobId: string,
    currentUser: AuthUser,
  ): Promise<TeacherAssetAccessView> {
    const student = await this.studentsService.getStudentById(studentId);
    const ownedClass = await this.classesService.getOwnedClass(
      student.class_id,
      currentUser.sub,
    );

    const mapping = await this.prismaService.ml_track_student_mappings.findFirst({
      where: {
        student_id: student.id,
        job_id: jobId,
        job: {
          classroom_id: ownedClass.id,
        },
      },
      select: {
        job: {
          select: {
            report_asset: {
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
        },
      },
    });

    if (!mapping?.job.report_asset) {
      throw new NotFoundException('Student report not found');
    }

    return this.teacherAssetAccessService.createAccess(mapping.job.report_asset);
  }

  private buildTeacherAlertsWhere(
    teacherId: string,
    status?: string,
  ): Prisma.distance_alertsWhereInput {
    if (!status) {
      return {
        classes: {
          is: {
            teacher_id: teacherId,
          },
        },
      };
    }

    return {
      status,
      classes: {
        is: {
          teacher_id: teacherId,
        },
      },
    };
  }

  private async ensureWatchPairStudentsBelongToClass(
    classroomId: string,
    firstStudentId: string,
    secondStudentId: string,
  ) {
    const students = await this.prismaService.students.findMany({
      where: {
        class_id: classroomId,
        id: {
          in: [firstStudentId, secondStudentId],
        },
      },
      select: {
        id: true,
      },
    });

    if (students.length !== 2) {
      throw new BadRequestException(
        'Watch pair students must belong to the selected class',
      );
    }
  }

  private getAlertWatchPairSelect() {
    return {
      id: true,
      classroom_id: true,
      first_student_id: true,
      second_student_id: true,
      threshold_px: true,
      is_active: true,
      created_at: true,
      updated_at: true,
      first_student: {
        select: {
          id: true,
          full_name: true,
          student_id: true,
        },
      },
      second_student: {
        select: {
          id: true,
          full_name: true,
          student_id: true,
        },
      },
    };
  }

  private mapAlertWatchPair(watchPair: AlertWatchPairRecord) {
    return {
      id: watchPair.id,
      classroomId: watchPair.classroom_id,
      firstStudentId: watchPair.first_student_id,
      secondStudentId: watchPair.second_student_id,
      thresholdPx: watchPair.threshold_px,
      isActive: watchPair.is_active,
      createdAt: watchPair.created_at,
      updatedAt: watchPair.updated_at,
      firstStudent: {
        id: watchPair.first_student.id,
        fullName: watchPair.first_student.full_name,
        studentId: watchPair.first_student.student_id,
      },
      secondStudent: {
        id: watchPair.second_student.id,
        fullName: watchPair.second_student.full_name,
        studentId: watchPair.second_student.student_id,
      },
    };
  }

  private async findAlertMediaRecordings(
    alerts: DistanceAlertListRecord[],
    currentUser: AuthUser,
  ): Promise<AlertMediaRecordingRecord[]> {
    const alertRecordingWindows = alerts.map((alert) => ({
      classroom_id: alert.classroom_id,
      camera_id: alert.camera_id,
      started_at: {
        lte: alert.started_at,
      },
      ended_at: {
        gte: alert.started_at,
      },
    }));

    if (alertRecordingWindows.length === 0) {
      return [];
    }

    const recordingKeyFilters = this.extractAlertRecordingKeys(alerts).map(
      (recordingKey) => ({
        recording_key: recordingKey,
      }),
    );

    return this.prismaService.video_recordings.findMany({
      where: {
        classes: {
          is: {
            teacher_id: currentUser.sub,
          },
        },
        file_assets: {
          is: {
            status: FILE_ASSET_STATUSES.ready,
          },
        },
        OR: [...alertRecordingWindows, ...recordingKeyFilters],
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
  }

  private findMatchingAlertRecording(
    alert: DistanceAlertListRecord,
    recordings: AlertMediaRecordingRecord[],
  ) {
    return (
      recordings.find(
        (recording) =>
          recording.classroom_id === alert.classroom_id &&
          recording.camera_id === alert.camera_id &&
          alert.candidate_key.includes(recording.recording_key),
      ) ??
      recordings.find(
        (recording) =>
          recording.classroom_id === alert.classroom_id &&
          recording.camera_id === alert.camera_id &&
          recording.started_at.getTime() <= alert.started_at.getTime() &&
          recording.ended_at.getTime() >= alert.started_at.getTime(),
      ) ?? null
    );
  }

  private extractAlertRecordingKeys(alerts: DistanceAlertListRecord[]) {
    return Array.from(
      new Set(
        alerts
          .map((alert) => alert.candidate_key.match(/rec_\d{8}T\d{6}Z_[^_]+/)?.[0])
          .filter((recordingKey): recordingKey is string => Boolean(recordingKey)),
      ),
    );
  }

  private async mapDistanceAlert(
    alert: DistanceAlertListRecord,
    recording: AlertMediaRecordingRecord | null,
  ) {
    return {
      id: alert.id,
      classroomId: alert.classroom_id,
      cameraId: alert.camera_id,
      severity: alert.severity,
      metricType: alert.metric_type,
      startedAt: alert.started_at,
      endedAt: alert.ended_at,
      distanceScore: alert.distance_score,
      durationMs: alert.duration_ms,
      status: alert.status,
      createdAt: alert.created_at,
      updatedAt: alert.updated_at,
      media: recording ? await this.mapAlertMedia(alert, recording) : null,
    };
  }

  private async mapAlertMedia(
    alert: DistanceAlertListRecord,
    recording: AlertMediaRecordingRecord,
  ) {
    const alertOffsetSeconds = Math.max(
      0,
      (alert.started_at.getTime() - recording.started_at.getTime()) / 1000,
    );

    return {
      recordingId: recording.id,
      recordingStartedAt: recording.started_at,
      recordingEndedAt: recording.ended_at,
      alertOffsetSeconds,
      access: await this.teacherAssetAccessService.createAccess(
        recording.file_assets,
      ),
    };
  }

  private mapAcknowledgedAlert(alert: DistanceAlertStatusRecord) {
    return {
      id: alert.id,
      status: alert.status,
      updatedAt: alert.updated_at,
    };
  }

  private mapRecording(
    recording: VideoRecordingListRecord,
    snapshot: SnapshotAssetListRecord | null,
  ): TeacherRecordingView {
    return {
      id: recording.id,
      classroomId: recording.classroom_id,
      cameraId: recording.camera_id,
      status: recording.status,
      startedAt: recording.started_at,
      endedAt: recording.ended_at,
      durationMs: recording.duration_ms,
      createdAt: recording.created_at,
      updatedAt: recording.updated_at,
      assetStatus: recording.file_assets.status,
      asset: this.mapAsset(recording.file_assets),
      snapshot: snapshot ? this.mapSnapshot(snapshot) : null,
      mlJob: recording.ml_processing_jobs
        ? this.mapMlProcessingJob(recording.ml_processing_jobs)
        : null,
      access: null,
    };
  }

  private mapSnapshot(snapshot: SnapshotAssetListRecord): TeacherSnapshotView {
    return {
      id: snapshot.id,
      status: snapshot.file_assets.status,
      capturedAt: snapshot.captured_at,
      createdAt: snapshot.created_at,
      asset: this.mapAsset(snapshot.file_assets),
      access: null,
    };
  }

  private mapAsset(asset: FileAssetRecord) {
    return {
      id: asset.id,
      assetType: asset.asset_type,
      status: asset.status,
      contentType: asset.content_type,
    };
  }

  private mapMlProcessingJob(job: MlProcessingJobRecord) {
    return {
      id: job.id,
      status: job.status,
      runId: job.run_id,
      trackIds: this.normalizeTrackIds(job.track_ids),
      errorMessage: job.error_message,
      createdAt: job.created_at,
      updatedAt: job.updated_at,
      processedVideoAsset: job.processed_video_asset
        ? this.mapAsset(job.processed_video_asset)
        : null,
      reportAsset: job.report_asset ? this.mapAsset(job.report_asset) : null,
      predictionCsvAsset: job.prediction_csv_asset
        ? this.mapAsset(job.prediction_csv_asset)
        : null,
      mappings:
        job.mappings?.map((mapping) => ({
          id: mapping.id,
          trackId: mapping.track_id,
          studentId: mapping.student_id,
        })) ?? [],
    };
  }

  private normalizeTrackIds(trackIds: Prisma.JsonValue | null): number[] {
    if (!Array.isArray(trackIds)) {
      return [];
    }

    return trackIds
      .map((trackId) => Number(trackId))
      .filter((trackId) => Number.isInteger(trackId) && trackId > 0);
  }

  private getMlProcessingJobSelect() {
    return {
      id: true,
      status: true,
      run_id: true,
      track_ids: true,
      error_message: true,
      created_at: true,
      updated_at: true,
      processed_video_asset: {
        select: {
          id: true,
          asset_type: true,
          status: true,
          content_type: true,
        },
      },
      report_asset: {
        select: {
          id: true,
          asset_type: true,
          status: true,
          content_type: true,
        },
      },
      prediction_csv_asset: {
        select: {
          id: true,
          asset_type: true,
          status: true,
          content_type: true,
        },
      },
      mappings: {
        select: {
          id: true,
          track_id: true,
          student_id: true,
        },
      },
    } satisfies Prisma.ml_processing_jobsSelect;
  }

  private async getMlProcessingJob(jobId: string, currentUser: AuthUser) {
    const job = await this.prismaService.ml_processing_jobs.findUnique({
      where: {
        id: jobId,
      },
      select: {
        ...this.getMlProcessingJobSelect(),
        classroom_id: true,
      },
    });

    if (!job) {
      throw new NotFoundException('ML job not found');
    }

    await this.classesService.getOwnedClass(job.classroom_id, currentUser.sub);

    return this.mapMlProcessingJob(job);
  }

  private async createMlArtifactAsset(
    tx: Prisma.TransactionClient,
    assetType: string,
    artifact: CreateMlProcessingJobDto['artifacts']['processedVideo'],
  ) {
    if (!artifact) {
      return null;
    }

    const asset = await tx.file_assets.create({
      data: {
        asset_type: assetType,
        storage_provider: artifact.storageProvider,
        bucket: artifact.bucket,
        object_key: artifact.objectKey,
        content_type: artifact.contentType,
        size_bytes: artifact.sizeBytes,
        checksum_sha256: artifact.sha256,
        status: FILE_ASSET_STATUSES.ready,
      },
      select: {
        id: true,
      },
    });

    return asset.id;
  }

  private findMatchingSnapshot(
    recording: VideoRecordingListRecord,
    snapshotsByPair: Map<string, SnapshotAssetListRecord[]>,
  ): SnapshotAssetListRecord | null {
    const pairSnapshots =
      snapshotsByPair.get(
        this.getClassroomCameraPairKey(
          recording.classroom_id,
          recording.camera_id,
        ),
      ) ?? [];

    return (
      pairSnapshots.find(
        (snapshot) =>
          snapshot.captured_at >= recording.started_at &&
          snapshot.captured_at <= recording.ended_at,
      ) ?? null
    );
  }

  private getClassroomCameraPairKey(classroomId: string, cameraId: string) {
    return `${classroomId}:${cameraId}`;
  }

  private async getSingleOwnedClass(currentUser: AuthUser) {
    const classes = await this.classesService.getTeacherClasses(
      currentUser.sub,
    );

    if (classes.length === 0) {
      throw new NotFoundException('Class not found');
    }

    if (classes.length > 1) {
      throw new ConflictException(
        'Teacher monitoring config endpoint requires a single owned class',
      );
    }

    return classes[0];
  }

  private async cleanupTrainingServiceRecording(
    recordingKey: string,
    assets: Array<{
      objectKey: string;
      storageProvider: string;
      bucket: string | null;
    }>,
  ) {
    const trainingServiceBaseUrl =
      this.configService.get<string>('TRAINING_SERVICE_BASE_URL') ??
      'http://localhost:8001';

    const response = await fetch(
      `${trainingServiceBaseUrl.replace(/\/+$/, '')}/camera/cleanup-recording`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recordingKey,
          assets,
        }),
      },
    ).catch((error: unknown) => {
      throw new ServiceUnavailableException(
        `Training service cleanup failed: ${String(error)}`,
      );
    });

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Training service could not clean up recording assets',
      );
    }
  }
}
