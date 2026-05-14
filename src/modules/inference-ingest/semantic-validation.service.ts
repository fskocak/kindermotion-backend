import { Injectable } from '@nestjs/common';
import type { InferenceEventType } from './constants/inference-event-types.constant';
import { INFERENCE_EVENT_TYPES } from './constants/inference-event-types.constant';
import type { InferenceIngestErrorDetail } from './errors/inference-ingest.error';

type JsonRecord = Record<string, unknown>;

@Injectable()
export class SemanticValidationService {
  validate(
    eventType: InferenceEventType,
    event: JsonRecord,
  ): InferenceIngestErrorDetail[] {
    const details: InferenceIngestErrorDetail[] = [];

    this.validateTimestampField(
      event['occurredAt'],
      'occurredAt',
      'occurredAt must be a parseable timestamp',
      details,
    );

    const payload = this.getRecord(event['payload']);
    if (!payload) {
      return details;
    }

    switch (eventType) {
      case INFERENCE_EVENT_TYPES.cameraHealthChanged:
        return details;
      case INFERENCE_EVENT_TYPES.inferenceDistanceAlertCandidate:
        this.validateTimeOrder(
          payload['startedAt'],
          payload['endedAt'],
          'payload.startedAt',
          'payload.endedAt',
          details,
        );
        this.validateNonNegativeInteger(
          payload['durationMs'],
          'payload.durationMs',
          details,
        );
        this.validateUnitInterval(
          payload['distanceScore'],
          'payload.distanceScore',
          details,
        );
        return details;
      case INFERENCE_EVENT_TYPES.inferenceMotionSummary:
        this.validateTimeOrder(
          payload['windowStartedAt'],
          payload['windowEndedAt'],
          'payload.windowStartedAt',
          'payload.windowEndedAt',
          details,
        );
        this.validateUnitInterval(
          payload['confidence'],
          'payload.confidence',
          details,
        );
        return details;
      case INFERENCE_EVENT_TYPES.recordingCompleted:
        this.validateTimeOrder(
          payload['startedAt'],
          payload['endedAt'],
          'payload.startedAt',
          'payload.endedAt',
          details,
        );
        this.validateNonNegativeInteger(
          payload['durationMs'],
          'payload.durationMs',
          details,
        );
        return details;
      case INFERENCE_EVENT_TYPES.snapshotReady:
        this.validateTimestampField(
          payload['capturedAt'],
          'payload.capturedAt',
          'capturedAt must be a parseable timestamp',
          details,
        );
        return details;
    }
  }

  private validateTimeOrder(
    startValue: unknown,
    endValue: unknown,
    startPath: string,
    endPath: string,
    details: InferenceIngestErrorDetail[],
  ) {
    const startTimestamp = this.parseTimestamp(startValue);
    const endTimestamp = this.parseTimestamp(endValue);

    if (!startTimestamp || !endTimestamp) {
      return;
    }

    if (endTimestamp < startTimestamp) {
      details.push({
        path: endPath,
        message: `${endPath} must be greater than or equal to ${startPath}`,
      });
    }
  }

  private validateTimestampField(
    value: unknown,
    path: string,
    message: string,
    details: InferenceIngestErrorDetail[],
  ) {
    if (value === undefined) {
      return;
    }

    if (!this.parseTimestamp(value)) {
      details.push({
        path,
        message,
      });
    }
  }

  private validateNonNegativeInteger(
    value: unknown,
    path: string,
    details: InferenceIngestErrorDetail[],
  ) {
    if (value === undefined) {
      return;
    }

    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      details.push({
        path,
        message: `${path} must be a non-negative integer`,
      });
    }
  }

  private validateUnitInterval(
    value: unknown,
    path: string,
    details: InferenceIngestErrorDetail[],
  ) {
    if (value === undefined) {
      return;
    }

    if (
      typeof value !== 'number' ||
      Number.isNaN(value) ||
      value < 0 ||
      value > 1
    ) {
      details.push({
        path,
        message: `${path} must be between 0 and 1`,
      });
    }
  }

  private parseTimestamp(value: unknown): number | null {
    if (typeof value !== 'string') {
      return null;
    }

    const parsed = Date.parse(value);

    return Number.isNaN(parsed) ? null : parsed;
  }

  private getRecord(value: unknown): JsonRecord | null {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return null;
    }

    return value as JsonRecord;
  }
}
