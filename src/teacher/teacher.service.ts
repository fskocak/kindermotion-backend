import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
import { DISTANCE_ALERT_STATUSES } from '../modules/inference-ingest/constants/distance-alert-status.constant';
import { UpdateMonitoringConfigDto } from '../monitoring-configs/dto/update-monitoring-config.dto';
import type { TeacherAssetAccessView } from './interfaces/teacher-asset-access-view.interface';
import type {
  TeacherRecordingView,
  TeacherSnapshotView,
} from './interfaces/teacher-recording-view.interface';
import { TeacherAssetAccessService } from './teacher-asset-access.service';

type DistanceAlertListRecord = {
  id: string;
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

type DistanceAlertStatusRecord = {
  id: string;
  classroom_id: string;
  status: string;
  updated_at: Date;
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
};

type SnapshotAssetListRecord = {
  id: string;
  classroom_id: string;
  camera_id: string;
  captured_at: Date;
  created_at: Date;
  file_assets: FileAssetRecord;
};

@Injectable()
export class TeacherService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly classesService: ClassesService,
    private readonly monitoringConfigsService: MonitoringConfigsService,
    private readonly studentsService: StudentsService,
    private readonly teacherAssetAccessService: TeacherAssetAccessService,
  ) {}

  async getMyClasses(currentUser: AuthUser) {
    return this.classesService.getTeacherClasses(currentUser.sub);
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

    return alerts.map((alert) => this.mapDistanceAlert(alert));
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
  ): Promise<TeacherRecordingView[]> {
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

    const recordings = await this.prismaService.video_recordings.findMany({
      where,
      orderBy: {
        created_at: 'desc',
      },
      take: query.limit,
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
      },
    });

    if (recordings.length === 0) {
      return [];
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

    return recordings.map((recording) =>
      this.mapRecording(
        recording,
        this.findMatchingSnapshot(recording, snapshotsByPair),
      ),
    );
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

    return this.studentsService.getStudentProfile(student, ownedClass);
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

  private mapDistanceAlert(alert: DistanceAlertListRecord) {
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
}
