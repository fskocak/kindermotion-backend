import {
  FILE_ASSET_STATUSES,
  FILE_ASSET_TYPES,
} from './constants/file-asset.constant';
import { RecordingCompletedHandlerService } from './recording-completed-handler.service';
import type { RecordingCompletedEvent } from './interfaces/recording-completed-event.interface';
import { VIDEO_RECORDING_STATUSES } from './constants/video-recording-status.constant';

describe('RecordingCompletedHandlerService', () => {
  const event: RecordingCompletedEvent = {
    eventId: '4ab0cc30-fcc5-45ab-9b40-e8392d32c6a5',
    classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
    cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
    payload: {
      recordingKey: 'rec_20260403T101558Z_cam9f6e28fb_001',
      startedAt: '2026-04-03T10:15:58Z',
      endedAt: '2026-04-03T10:16:10Z',
      storageProvider: 'LOCAL_DEV',
      objectKey: 'raw-videos/classroom/7a4d4eb4/2026/04/03/rec_001.mp4',
      contentType: 'video/mp4',
      durationMs: 12000,
    },
  };

  it('creates a file asset and video recording for a valid event', async () => {
    const tx = {
      file_assets: {
        create: jest.fn().mockResolvedValue({ id: 'asset-1' }),
      },
      video_recordings: {
        create: jest.fn().mockResolvedValue({ id: 'recording-1' }),
      },
    };
    const prismaService = {
      video_recordings: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest
        .fn()
        .mockImplementation(async (callback) => callback(tx)),
    };
    const service = new RecordingCompletedHandlerService(
      prismaService as never,
    );

    await expect(service.handleRecordingCompleted(event)).resolves.toEqual({
      processingResult: 'created',
    });

    expect(tx.file_assets.create).toHaveBeenCalledWith({
      data: {
        event_id: event.eventId,
        asset_type: FILE_ASSET_TYPES.recording,
        storage_provider: event.payload.storageProvider,
        bucket: undefined,
        object_key: event.payload.objectKey,
        content_type: event.payload.contentType,
        size_bytes: undefined,
        checksum_sha256: undefined,
        status: FILE_ASSET_STATUSES.ready,
      },
      select: {
        id: true,
      },
    });
    expect(tx.video_recordings.create).toHaveBeenCalledWith({
      data: {
        event_id: event.eventId,
        recording_key: event.payload.recordingKey,
        classroom_id: event.classroomId,
        camera_id: event.cameraId,
        file_asset_id: 'asset-1',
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

  it('does not create a second recording when recordingKey already exists', async () => {
    const prismaService = {
      video_recordings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'recording-1' }),
      },
      $transaction: jest.fn(),
    };
    const service = new RecordingCompletedHandlerService(
      prismaService as never,
    );

    await expect(service.handleRecordingCompleted(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.$transaction).not.toHaveBeenCalled();
  });

  it('does not create a second recording when eventId already exists', async () => {
    const prismaService = {
      video_recordings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'recording-2' }),
      },
      $transaction: jest.fn(),
    };
    const service = new RecordingCompletedHandlerService(
      prismaService as never,
    );

    await expect(service.handleRecordingCompleted(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.video_recordings.findFirst).toHaveBeenCalledWith({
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
    expect(prismaService.$transaction).not.toHaveBeenCalled();
  });
});
