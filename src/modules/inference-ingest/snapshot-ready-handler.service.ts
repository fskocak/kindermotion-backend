import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  FILE_ASSET_STATUSES,
  FILE_ASSET_TYPES,
} from './constants/file-asset.constant';
import type { EventProcessingOutcome } from './interfaces/event-processing-outcome.interface';
import type { SnapshotReadyEvent } from './interfaces/snapshot-ready-event.interface';

@Injectable()
export class SnapshotReadyHandlerService {
  private readonly logger = new Logger(SnapshotReadyHandlerService.name);

  constructor(private readonly prismaService: PrismaService) {}

  async handleSnapshotReady(
    event: SnapshotReadyEvent,
  ): Promise<EventProcessingOutcome> {
    const existingSnapshot = await this.prismaService.snapshot_assets.findFirst(
      {
        where: {
          OR: [
            { event_id: event.eventId },
            { snapshot_key: event.payload.snapshotKey },
          ],
        },
        select: {
          id: true,
        },
      },
    );

    if (existingSnapshot) {
      this.logger.log(
        `Duplicate snapshot.ready ignored eventId=${event.eventId} snapshotKey=${event.payload.snapshotKey}`,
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
            asset_type: FILE_ASSET_TYPES.snapshot,
            storage_provider: event.payload.storageProvider,
            bucket: event.payload.bucket,
            object_key: event.payload.objectKey,
            content_type: event.payload.contentType,
            status: FILE_ASSET_STATUSES.ready,
          },
          select: {
            id: true,
          },
        });

        await tx.snapshot_assets.create({
          data: {
            event_id: event.eventId,
            snapshot_key: event.payload.snapshotKey,
            classroom_id: event.classroomId,
            camera_id: event.cameraId,
            file_asset_id: fileAsset.id,
            captured_at: new Date(event.payload.capturedAt),
          },
          select: {
            id: true,
          },
        });
      });

      this.logger.log(
        `Created snapshot asset eventId=${event.eventId} snapshotKey=${event.payload.snapshotKey}`,
      );

      return {
        processingResult: 'created',
      };
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        this.logger.log(
          `Duplicate snapshot.ready ignored after unique constraint eventId=${event.eventId} snapshotKey=${event.payload.snapshotKey}`,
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
