import {
  FILE_ASSET_STATUSES,
  FILE_ASSET_TYPES,
} from './constants/file-asset.constant';
import type { SnapshotReadyEvent } from './interfaces/snapshot-ready-event.interface';
import { SnapshotReadyHandlerService } from './snapshot-ready-handler.service';

describe('SnapshotReadyHandlerService', () => {
  const event: SnapshotReadyEvent = {
    eventId: '7a60a63e-9ca9-41c4-b5f8-86d5448863ad',
    classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
    cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
    payload: {
      snapshotKey: 'snap_20260403T101601Z_cam9f6e28fb_001',
      capturedAt: '2026-04-03T10:16:01Z',
      storageProvider: 'LOCAL_DEV',
      objectKey: 'snapshots/classroom/7a4d4eb4/2026/04/03/snap_001.jpg',
      contentType: 'image/jpeg',
      width: 1280,
      height: 720,
      overlayType: 'pose_overlay',
    },
  };

  it('creates a snapshot file asset for a valid event', async () => {
    const tx = {
      file_assets: {
        create: jest.fn().mockResolvedValue({ id: 'asset-1' }),
      },
      snapshot_assets: {
        create: jest.fn().mockResolvedValue({ id: 'snapshot-1' }),
      },
    };
    const prismaService = {
      snapshot_assets: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest
        .fn()
        .mockImplementation(async (callback) => callback(tx)),
    };
    const service = new SnapshotReadyHandlerService(prismaService as never);

    await expect(service.handleSnapshotReady(event)).resolves.toEqual({
      processingResult: 'created',
    });

    expect(tx.file_assets.create).toHaveBeenCalledWith({
      data: {
        event_id: event.eventId,
        asset_type: FILE_ASSET_TYPES.snapshot,
        storage_provider: event.payload.storageProvider,
        bucket: undefined,
        object_key: event.payload.objectKey,
        content_type: event.payload.contentType,
        status: FILE_ASSET_STATUSES.ready,
      },
      select: {
        id: true,
      },
    });
    expect(tx.snapshot_assets.create).toHaveBeenCalledWith({
      data: {
        event_id: event.eventId,
        snapshot_key: event.payload.snapshotKey,
        classroom_id: event.classroomId,
        camera_id: event.cameraId,
        file_asset_id: 'asset-1',
        captured_at: new Date(event.payload.capturedAt),
      },
      select: {
        id: true,
      },
    });
  });

  it('does not create a second snapshot when snapshotKey already exists', async () => {
    const prismaService = {
      snapshot_assets: {
        findFirst: jest.fn().mockResolvedValue({ id: 'snapshot-1' }),
      },
      $transaction: jest.fn(),
    };
    const service = new SnapshotReadyHandlerService(prismaService as never);

    await expect(service.handleSnapshotReady(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.$transaction).not.toHaveBeenCalled();
  });

  it('does not create a second snapshot when eventId already exists', async () => {
    const prismaService = {
      snapshot_assets: {
        findFirst: jest.fn().mockResolvedValue({ id: 'snapshot-2' }),
      },
      $transaction: jest.fn(),
    };
    const service = new SnapshotReadyHandlerService(prismaService as never);

    await expect(service.handleSnapshotReady(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.snapshot_assets.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { event_id: event.eventId },
          { snapshot_key: event.payload.snapshotKey },
        ],
      },
      select: {
        id: true,
      },
    });
    expect(prismaService.$transaction).not.toHaveBeenCalled();
  });
});
