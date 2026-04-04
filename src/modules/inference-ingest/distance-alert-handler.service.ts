import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DISTANCE_ALERT_STATUSES } from './constants/distance-alert-status.constant';
import type { EventProcessingOutcome } from './interfaces/event-processing-outcome.interface';
import type {
  DistanceAlertCandidateEvent,
} from './interfaces/distance-alert-candidate-event.interface';

@Injectable()
export class DistanceAlertHandlerService {
  private readonly logger = new Logger(DistanceAlertHandlerService.name);

  constructor(private readonly prismaService: PrismaService) {}

  async handleCandidate(
    event: DistanceAlertCandidateEvent,
  ): Promise<EventProcessingOutcome> {
    const existingAlert = await this.prismaService.distance_alerts.findFirst({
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

    if (existingAlert) {
      this.logger.log(
        `Duplicate distance alert candidate ignored eventId=${event.eventId} candidateKey=${event.payload.candidateKey}`,
      );

      return {
        processingResult: 'duplicate',
      };
    }

    try {
      await this.prismaService.distance_alerts.create({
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

      this.logger.log(
        `Created distance alert eventId=${event.eventId} candidateKey=${event.payload.candidateKey}`,
      );

      return {
        processingResult: 'created',
      };
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        this.logger.log(
          `Duplicate distance alert candidate ignored after unique constraint eventId=${event.eventId} candidateKey=${event.payload.candidateKey}`,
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
