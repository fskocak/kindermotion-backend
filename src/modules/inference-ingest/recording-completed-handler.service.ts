import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  FILE_ASSET_STATUSES,
  FILE_ASSET_TYPES,
} from './constants/file-asset.constant';
import { VIDEO_RECORDING_STATUSES } from './constants/video-recording-status.constant';
import type { EventProcessingOutcome } from './interfaces/event-processing-outcome.interface';
import type { RecordingCompletedEvent } from './interfaces/recording-completed-event.interface';

@Injectable()
export class RecordingCompletedHandlerService {
  private readonly logger = new Logger(RecordingCompletedHandlerService.name);

  constructor(private readonly prismaService: PrismaService) {}

  async handleRecordingCompleted(
    event: RecordingCompletedEvent,
  ): Promise<EventProcessingOutcome> {
    const existingRecording =
      await this.prismaService.video_recordings.findFirst({
        where: {
          OR: [
            { event_id: event.eventId },
            { recording_key: event.payload.recordingKey },
          ],
        },
        select: {
          id: true,
        },
      });

    if (existingRecording) {
      this.logger.log(
        `Duplicate recording.completed ignored eventId=${event.eventId} recordingKey=${event.payload.recordingKey}`,
      );

      return {
        processingResult: 'duplicate',
      };
    }

    try {
      await this.prismaService.$transaction(async (tx) => {
        const fileAsset = await tx.file_assets.create({
          data: {
            event_id: event.eventId,
            asset_type: FILE_ASSET_TYPES.recording,
            storage_provider: event.payload.storageProvider,
            bucket: event.payload.bucket,
            object_key: event.payload.objectKey,
            content_type: event.payload.contentType,
            size_bytes: event.payload.sizeBytes,
            checksum_sha256: event.payload.sha256,
            status: FILE_ASSET_STATUSES.ready,
          },
          select: {
            id: true,
          },
        });

        await tx.video_recordings.create({
          data: {
            event_id: event.eventId,
            recording_key: event.payload.recordingKey,
            classroom_id: event.classroomId,
            camera_id: event.cameraId,
            file_asset_id: fileAsset.id,
            started_at: new Date(event.payload.startedAt),
            ended_at: new Date(event.payload.endedAt),
            duration_ms: event.payload.durationMs,
            status: VIDEO_RECORDING_STATUSES.ready,
          },
          select: {
            id: true,
          },
        });
      });

      this.logger.log(
        `Created video recording eventId=${event.eventId} recordingKey=${event.payload.recordingKey}`,
      );

      return {
        processingResult: 'created',
      };
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        this.logger.log(
          `Duplicate recording.completed ignored after unique constraint eventId=${event.eventId} recordingKey=${event.payload.recordingKey}`,
        );

        return {
          processingResult: 'duplicate',
        };
      }

      throw error;
    }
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
