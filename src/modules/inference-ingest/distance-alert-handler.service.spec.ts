import { DISTANCE_ALERT_STATUSES } from './constants/distance-alert-status.constant';
import { DistanceAlertHandlerService } from './distance-alert-handler.service';
import type { DistanceAlertCandidateEvent } from './interfaces/distance-alert-candidate-event.interface';

describe('DistanceAlertHandlerService', () => {
  const event: DistanceAlertCandidateEvent = {
    eventId: 'bb0c0fc6-2147-469c-bdd5-676afefb1a1e',
    classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
    cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
    payload: {
      candidateKey: 'cand_20260403T101558Z_cam9f6e28fb_001',
      startedAt: '2026-04-03T10:15:58Z',
      endedAt: '2026-04-03T10:16:01Z',
      metricType: 'proximity_duration',
      severity: 'MEDIUM',
      distanceScore: 0.81,
      durationMs: 3000,
    },
  };

  it('creates an authoritative distance alert for a valid candidate', async () => {
    const prismaService = {
      distance_alerts: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'alert-1' }),
      },
    };
    const service = new DistanceAlertHandlerService(prismaService as never);

    await expect(service.handleCandidate(event)).resolves.toEqual({
      processingResult: 'created',
    });

    expect(prismaService.distance_alerts.create).toHaveBeenCalledWith({
      data: {
        event_id: event.eventId,
        candidate_key: event.payload.candidateKey,
        classroom_id: event.classroomId,
        camera_id: event.cameraId,
        severity: event.payload.severity,
        metric_type: event.payload.metricType,
        started_at: new Date(event.payload.startedAt),
        ended_at: new Date(event.payload.endedAt),
        distance_score: event.payload.distanceScore,
        duration_ms: event.payload.durationMs,
        status: DISTANCE_ALERT_STATUSES.active,
      },
      select: {
        id: true,
      },
    });
  });

  it('does not create a second alert when candidateKey already exists', async () => {
    const prismaService = {
      distance_alerts: {
        findFirst: jest.fn().mockResolvedValue({ id: 'alert-1' }),
        create: jest.fn(),
      },
    };
    const service = new DistanceAlertHandlerService(prismaService as never);

    await expect(service.handleCandidate(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.distance_alerts.create).not.toHaveBeenCalled();
  });

  it('does not create a second alert when eventId already exists', async () => {
    const prismaService = {
      distance_alerts: {
        findFirst: jest.fn().mockResolvedValue({ id: 'alert-2' }),
        create: jest.fn(),
      },
    };
    const service = new DistanceAlertHandlerService(prismaService as never);

    await expect(service.handleCandidate(event)).resolves.toEqual({
      processingResult: 'duplicate',
    });

    expect(prismaService.distance_alerts.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { candidate_key: event.payload.candidateKey },
          { event_id: event.eventId },
        ],
      },
      select: {
        id: true,
      },
    });
    expect(prismaService.distance_alerts.create).not.toHaveBeenCalled();
  });
});
