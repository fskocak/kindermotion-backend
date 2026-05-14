import * as fs from 'node:fs';
import * as path from 'node:path';
import { INFERENCE_EVENT_TYPES } from './constants/inference-event-types.constant';
import { DistanceAlertHandlerService } from './distance-alert-handler.service';
import { InferenceIngestError } from './errors/inference-ingest.error';
import { InferenceIngestService } from './inference-ingest.service';
import { InferenceSourceBindingService } from './inference-source-binding.service';
import { RecordingCompletedHandlerService } from './recording-completed-handler.service';
import { SchemaRegistryService } from './schema-registry.service';
import { SemanticValidationService } from './semantic-validation.service';
import { SnapshotReadyHandlerService } from './snapshot-ready-handler.service';

describe('InferenceIngestService', () => {
  let service: InferenceIngestService;
  let distanceAlertHandlerService: jest.Mocked<DistanceAlertHandlerService>;
  let inferenceSourceBindingService: jest.Mocked<InferenceSourceBindingService>;
  let recordingCompletedHandlerService: jest.Mocked<RecordingCompletedHandlerService>;
  let snapshotReadyHandlerService: jest.Mocked<SnapshotReadyHandlerService>;

  beforeEach(() => {
    distanceAlertHandlerService = {
      handleCandidate: jest.fn(),
    } as unknown as jest.Mocked<DistanceAlertHandlerService>;
    inferenceSourceBindingService = {
      validateEventBinding: jest.fn(),
      getSourceBindingByKey: jest.fn(),
    } as unknown as jest.Mocked<InferenceSourceBindingService>;
    recordingCompletedHandlerService = {
      handleRecordingCompleted: jest.fn(),
    } as unknown as jest.Mocked<RecordingCompletedHandlerService>;
    snapshotReadyHandlerService = {
      handleSnapshotReady: jest.fn(),
    } as unknown as jest.Mocked<SnapshotReadyHandlerService>;
    service = new InferenceIngestService(
      distanceAlertHandlerService,
      inferenceSourceBindingService,
      recordingCompletedHandlerService,
      new SchemaRegistryService(),
      new SemanticValidationService(),
      snapshotReadyHandlerService,
    );
  });

  it('accepts all example contract payloads', async () => {
    distanceAlertHandlerService.handleCandidate.mockResolvedValue({
      processingResult: 'created',
    });
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([]);
    recordingCompletedHandlerService.handleRecordingCompleted.mockResolvedValue(
      {
        processingResult: 'created',
      },
    );
    snapshotReadyHandlerService.handleSnapshotReady.mockResolvedValue({
      processingResult: 'created',
    });
    const examplesDirectory = path.resolve(
      __dirname,
      '../../../contracts/events/v1/examples',
    );
    const exampleFiles = fs
      .readdirSync(examplesDirectory)
      .filter((fileName) => fileName.endsWith('.json'))
      .sort();

    expect(exampleFiles.length).toBeGreaterThan(0);

    for (const fileName of exampleFiles) {
      const filePath = path.join(examplesDirectory, fileName);
      const payload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
      const result = await service.ingestEvent(payload);

      expect(result).toMatchObject({
        accepted: true,
        eventVersion: 'v1',
        status: 'accepted',
      });
    }
  });

  it('rejects unsupported event types with bad request', async () => {
    await expect(
      service.ingestEvent({
        eventType: 'unsupported.event',
        eventVersion: 'v1',
      }),
    ).rejects.toThrow(InferenceIngestError);
  });

  it('rejects unsupported event versions with bad request', async () => {
    await expect(
      service.ingestEvent({
        eventType: INFERENCE_EVENT_TYPES.cameraHealthChanged,
        eventVersion: 'v2',
      }),
    ).rejects.toThrow(InferenceIngestError);
  });

  it.each(['invalid body', null, ['invalid', 'array']])(
    'rejects non-object body values with bad request: %p',
    async (body) => {
      await expect(service.ingestEvent(body)).rejects.toThrow(
        InferenceIngestError,
      );
    },
  );

  it('rejects semantically invalid time order with unprocessable entity', async () => {
    await expect(
      service.ingestEvent({
        eventId: 'bb0c0fc6-2147-469c-bdd5-676afefb1a1e',
        eventType: INFERENCE_EVENT_TYPES.inferenceDistanceAlertCandidate,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:16:02Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          candidateKey: 'cand_20260403T101558Z_cam9f6e28fb_001',
          startedAt: '2026-04-03T10:16:05Z',
          endedAt: '2026-04-03T10:16:01Z',
          metricType: 'proximity_duration',
          severity: 'MEDIUM',
        },
      }),
    ).rejects.toThrow(InferenceIngestError);
  });

  it('routes valid distance alert candidates to authoritative handling', async () => {
    distanceAlertHandlerService.handleCandidate.mockResolvedValue({
      processingResult: 'created',
    });
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([]);

    await expect(
      service.ingestEvent({
        eventId: 'bb0c0fc6-2147-469c-bdd5-676afefb1a1e',
        eventType: INFERENCE_EVENT_TYPES.inferenceDistanceAlertCandidate,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:16:02Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          candidateKey: 'cand_20260403T101558Z_cam9f6e28fb_001',
          startedAt: '2026-04-03T10:15:58Z',
          endedAt: '2026-04-03T10:16:01Z',
          metricType: 'proximity_duration',
          severity: 'MEDIUM',
          distanceScore: 0.81,
          durationMs: 3000,
        },
      }),
    ).resolves.toMatchObject({
      accepted: true,
      status: 'accepted',
      processingResult: 'created',
    });

    expect(distanceAlertHandlerService.handleCandidate).toHaveBeenCalledTimes(
      1,
    );
  });

  it('routes valid recording.completed events to authoritative handling', async () => {
    recordingCompletedHandlerService.handleRecordingCompleted.mockResolvedValue(
      {
        processingResult: 'created',
      },
    );
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([]);

    await expect(
      service.ingestEvent({
        eventId: '4ab0cc30-fcc5-45ab-9b40-e8392d32c6a5',
        eventType: INFERENCE_EVENT_TYPES.recordingCompleted,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:21:10Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          recordingKey: 'rec_20260403T101558Z_cam9f6e28fb_001',
          startedAt: '2026-04-03T10:15:58Z',
          endedAt: '2026-04-03T10:16:10Z',
          storageProvider: 'LOCAL_DEV',
          objectKey: 'raw-videos/classroom/7a4d4eb4/2026/04/03/rec_001.mp4',
          contentType: 'video/mp4',
          durationMs: 12000,
        },
      }),
    ).resolves.toMatchObject({
      accepted: true,
      status: 'accepted',
      processingResult: 'created',
    });

    expect(
      recordingCompletedHandlerService.handleRecordingCompleted,
    ).toHaveBeenCalledTimes(1);
  });

  it('routes valid snapshot.ready events to authoritative handling', async () => {
    snapshotReadyHandlerService.handleSnapshotReady.mockResolvedValue({
      processingResult: 'created',
    });
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([]);

    await expect(
      service.ingestEvent({
        eventId: '7a60a63e-9ca9-41c4-b5f8-86d5448863ad',
        eventType: INFERENCE_EVENT_TYPES.snapshotReady,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:16:03Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          snapshotKey: 'snap_20260403T101601Z_cam9f6e28fb_001',
          capturedAt: '2026-04-03T10:16:01Z',
          storageProvider: 'LOCAL_DEV',
          objectKey: 'snapshots/classroom/7a4d4eb4/2026/04/03/snap_001.jpg',
          relatedCandidateKey: 'cand_20260403T101558Z_cam9f6e28fb_001',
          contentType: 'image/jpeg',
          width: 1280,
          height: 720,
          overlayType: 'pose_overlay',
        },
      }),
    ).resolves.toMatchObject({
      accepted: true,
      status: 'accepted',
      processingResult: 'created',
    });

    expect(
      snapshotReadyHandlerService.handleSnapshotReady,
    ).toHaveBeenCalledTimes(1);
  });

  it('keeps non-handled events on accepted-only behavior', async () => {
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([]);

    await expect(
      service.ingestEvent({
        eventId: '19ca6a44-0d83-4351-b450-95eea69044a6',
        eventType: INFERENCE_EVENT_TYPES.inferenceMotionSummary,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:20:00Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          summaryKey: 'sum_20260403T101500Z_20260403T102000Z_classroom',
          windowStartedAt: '2026-04-03T10:15:00Z',
          windowEndedAt: '2026-04-03T10:20:00Z',
          subjectType: 'CLASSROOM',
          metrics: {
            activeTimeRatio: 0.64,
            motionEventCount: 18,
            proximityEventCount: 2,
          },
          confidence: 0.93,
        },
      }),
    ).resolves.toMatchObject({
      accepted: true,
      status: 'accepted',
      processingResult: undefined,
    });

    expect(distanceAlertHandlerService.handleCandidate).not.toHaveBeenCalled();
    expect(
      recordingCompletedHandlerService.handleRecordingCompleted,
    ).not.toHaveBeenCalled();
    expect(
      snapshotReadyHandlerService.handleSnapshotReady,
    ).not.toHaveBeenCalled();
  });

  it('returns a controlled 422 when the source binding does not match event camera/classroom values', async () => {
    inferenceSourceBindingService.validateEventBinding.mockResolvedValue([
      {
        path: '/cameraId',
        message: 'cameraId does not match source binding',
      },
    ]);

    await expect(
      service.ingestEvent({
        eventId: '4ab0cc30-fcc5-45ab-9b40-e8392d32c6a5',
        eventType: INFERENCE_EVENT_TYPES.recordingCompleted,
        eventVersion: 'v1',
        occurredAt: '2026-04-03T10:21:10Z',
        source: 'training-service.stub',
        classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        cameraId: '11111111-1111-1111-1111-111111111111',
        correlationId: 'e4c7aa43-fd87-4db8-a9d4-6644d06df4d9',
        payload: {
          recordingKey: 'rec_20260403T101558Z_cam9f6e28fb_001',
          startedAt: '2026-04-03T10:15:58Z',
          endedAt: '2026-04-03T10:16:10Z',
          storageProvider: 'LOCAL_DEV',
          objectKey: 'raw-videos/classroom/7a4d4eb4/2026/04/03/rec_001.mp4',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        statusCode: 422,
        message: 'Event source binding validation failed',
        details: [
          {
            path: '/cameraId',
            message: 'cameraId does not match source binding',
          },
        ],
      },
      status: 422,
    });
  });
});
