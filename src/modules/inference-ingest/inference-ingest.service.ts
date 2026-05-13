import { Injectable, Logger } from '@nestjs/common';
import type { ErrorObject } from 'ajv';
import type { ValidateFunction } from 'ajv';
import type { IngestResult } from './interfaces/ingest-result.interface';
import type { InferenceEventType } from './constants/inference-event-types.constant';
import { INFERENCE_EVENT_TYPES } from './constants/inference-event-types.constant';
import { DistanceAlertHandlerService } from './distance-alert-handler.service';
import { InferenceIngestError } from './errors/inference-ingest.error';
import type { InferenceIngestErrorDetail } from './errors/inference-ingest.error';
import type {
  DistanceAlertCandidateEvent,
  DistanceAlertCandidatePayload,
} from './interfaces/distance-alert-candidate-event.interface';
import type { EventProcessingOutcome } from './interfaces/event-processing-outcome.interface';
import type {
  RecordingCompletedEvent,
  RecordingCompletedPayload,
} from './interfaces/recording-completed-event.interface';
import type { SourceBoundEventIdentity } from './interfaces/source-binding.interface';
import type {
  SnapshotReadyEvent,
  SnapshotReadyPayload,
} from './interfaces/snapshot-ready-event.interface';
import { InferenceSourceBindingService } from './inference-source-binding.service';
import { RecordingCompletedHandlerService } from './recording-completed-handler.service';
import { SchemaRegistryService } from './schema-registry.service';
import { SemanticValidationService } from './semantic-validation.service';
import { SnapshotReadyHandlerService } from './snapshot-ready-handler.service';

type JsonRecord = Record<string, unknown>;

type RoutingFields = {
  eventType: string;
  eventVersion: string;
};

@Injectable()
export class InferenceIngestService {
  private readonly logger = new Logger(InferenceIngestService.name);

  constructor(
    private readonly distanceAlertHandlerService: DistanceAlertHandlerService,
    private readonly inferenceSourceBindingService: InferenceSourceBindingService,
    private readonly recordingCompletedHandlerService: RecordingCompletedHandlerService,
    private readonly schemaRegistryService: SchemaRegistryService,
    private readonly semanticValidationService: SemanticValidationService,
    private readonly snapshotReadyHandlerService: SnapshotReadyHandlerService,
  ) {}

  async ingestEvent(body: unknown): Promise<IngestResult> {
    const routingFields = this.extractRoutingFields(body);
    const validator = this.schemaRegistryService.getValidator(
      routingFields.eventType,
      routingFields.eventVersion,
    );

    if (!validator(body)) {
      throw InferenceIngestError.unprocessable(
        'Event schema validation failed',
        this.mapSchemaErrors(validator),
      );
    }

    const event = this.asJsonRecord(body);
    const semanticErrors = this.semanticValidationService.validate(
      routingFields.eventType as InferenceEventType,
      event,
    );

    if (semanticErrors.length > 0) {
      throw InferenceIngestError.unprocessable(
        'Event semantic validation failed',
        semanticErrors,
      );
    }

    const sourceBindingErrors = await this.validateSourceBinding(event);

    if (sourceBindingErrors.length > 0) {
      throw InferenceIngestError.unprocessable(
        'Event source binding validation failed',
        sourceBindingErrors,
      );
    }

    const eventId = this.getRequiredString(event, 'eventId');
    const receivedAt = new Date().toISOString();
    const processingOutcome = await this.routeValidatedEvent(
      routingFields.eventType as InferenceEventType,
      event,
    );

    this.logger.log(
      `Accepted inference event eventType=${routingFields.eventType} eventId=${eventId}`,
    );

    return {
      accepted: true,
      eventId,
      eventType: routingFields.eventType as InferenceEventType,
      eventVersion: 'v1',
      receivedAt,
      status: 'accepted',
      processingResult: processingOutcome?.processingResult,
    };
  }

  private async routeValidatedEvent(
    eventType: InferenceEventType,
    event: JsonRecord,
  ): Promise<EventProcessingOutcome | undefined> {
    switch (eventType) {
      case INFERENCE_EVENT_TYPES.inferenceDistanceAlertCandidate:
        return this.distanceAlertHandlerService.handleCandidate(
          this.toDistanceAlertCandidateEvent(event),
        );
      case INFERENCE_EVENT_TYPES.recordingCompleted:
        return this.recordingCompletedHandlerService.handleRecordingCompleted(
          this.toRecordingCompletedEvent(event),
        );
      case INFERENCE_EVENT_TYPES.snapshotReady:
        return this.snapshotReadyHandlerService.handleSnapshotReady(
          this.toSnapshotReadyEvent(event),
        );
      default:
        return undefined;
    }
  }

  private extractRoutingFields(body: unknown): RoutingFields {
    const event = this.asJsonRecord(body, 'Malformed event body');
    const eventType = event['eventType'];
    const eventVersion = event['eventVersion'];

    if (typeof eventType !== 'string' || eventType.trim().length === 0) {
      throw InferenceIngestError.badRequest(
        'Missing required routing field: eventType',
      );
    }

    if (typeof eventVersion !== 'string' || eventVersion.trim().length === 0) {
      throw InferenceIngestError.badRequest(
        'Missing required routing field: eventVersion',
      );
    }

    return {
      eventType,
      eventVersion,
    };
  }

  private mapSchemaErrors(
    validator: ValidateFunction<unknown>,
  ): InferenceIngestErrorDetail[] {
    const errors = validator.errors ?? [];

    return errors.map((error) => ({
      path: this.resolveErrorPath(error),
      message: error.message ?? 'Schema validation error',
    }));
  }

  private resolveErrorPath(error: ErrorObject): string {
    if (error.keyword === 'required') {
      const params = error.params as Record<string, unknown>;
      const missingProperty = params['missingProperty'];

      if (typeof missingProperty === 'string') {
        const basePath = error.instancePath || '';
        return `${basePath}/${missingProperty}`;
      }
    }

    return error.instancePath || '/';
  }

  private getRequiredString(event: JsonRecord, key: string): string {
    const value = event[key];

    if (typeof value !== 'string' || value.length === 0) {
      throw InferenceIngestError.unprocessable(
        `Validated event is missing required field: ${key}`,
      );
    }

    return value;
  }

  private getOptionalNumber(
    event: JsonRecord,
    key: string,
  ): number | undefined {
    const value = event[key];

    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== 'number' || Number.isNaN(value)) {
      throw InferenceIngestError.unprocessable(
        `Validated event contains invalid numeric field: ${key}`,
      );
    }

    return value;
  }

  private getOptionalString(
    event: JsonRecord,
    key: string,
  ): string | undefined {
    const value = event[key];

    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== 'string' || value.length === 0) {
      throw InferenceIngestError.unprocessable(
        `Validated event contains invalid string field: ${key}`,
      );
    }

    return value;
  }

  private getRequiredRecord(event: JsonRecord, key: string): JsonRecord {
    const value = event[key];

    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw InferenceIngestError.unprocessable(
        `Validated event is missing required object field: ${key}`,
      );
    }

    return value as JsonRecord;
  }

  private async validateSourceBinding(
    event: JsonRecord,
  ): Promise<InferenceIngestErrorDetail[]> {
    return this.inferenceSourceBindingService.validateEventBinding(
      this.toSourceBoundEventIdentity(event),
    );
  }

  private toSourceBoundEventIdentity(
    event: JsonRecord,
  ): SourceBoundEventIdentity {
    return {
      source: this.getRequiredString(event, 'source'),
      classroomId: this.getRequiredString(event, 'classroomId'),
      cameraId: this.getRequiredString(event, 'cameraId'),
    };
  }

  private toDistanceAlertCandidateEvent(
    event: JsonRecord,
  ): DistanceAlertCandidateEvent {
    const payload = this.getRequiredRecord(event, 'payload');

    return {
      eventId: this.getRequiredString(event, 'eventId'),
      classroomId: this.getRequiredString(event, 'classroomId'),
      cameraId: this.getRequiredString(event, 'cameraId'),
      payload: this.toDistanceAlertPayload(payload),
    };
  }

  private toDistanceAlertPayload(
    payload: JsonRecord,
  ): DistanceAlertCandidatePayload {
    return {
      candidateKey: this.getRequiredString(payload, 'candidateKey'),
      startedAt: this.getRequiredString(payload, 'startedAt'),
      endedAt: this.getRequiredString(payload, 'endedAt'),
      metricType: this.getRequiredString(payload, 'metricType'),
      severity: this.getRequiredString(payload, 'severity'),
      distanceScore: this.getOptionalNumber(payload, 'distanceScore'),
      durationMs: this.getOptionalNumber(payload, 'durationMs'),
    };
  }

  private toRecordingCompletedEvent(
    event: JsonRecord,
  ): RecordingCompletedEvent {
    const payload = this.getRequiredRecord(event, 'payload');

    return {
      eventId: this.getRequiredString(event, 'eventId'),
      classroomId: this.getRequiredString(event, 'classroomId'),
      cameraId: this.getRequiredString(event, 'cameraId'),
      payload: this.toRecordingCompletedPayload(payload),
    };
  }

  private toRecordingCompletedPayload(
    payload: JsonRecord,
  ): RecordingCompletedPayload {
    return {
      recordingKey: this.getRequiredString(payload, 'recordingKey'),
      startedAt: this.getRequiredString(payload, 'startedAt'),
      endedAt: this.getRequiredString(payload, 'endedAt'),
      storageProvider: this.getRequiredString(payload, 'storageProvider'),
      objectKey: this.getRequiredString(payload, 'objectKey'),
      bucket: this.getOptionalString(payload, 'bucket'),
      sizeBytes: this.getOptionalNumber(payload, 'sizeBytes'),
      sha256: this.getOptionalString(payload, 'sha256'),
      contentType: this.getOptionalString(payload, 'contentType'),
      durationMs: this.getOptionalNumber(payload, 'durationMs'),
    };
  }

  private toSnapshotReadyEvent(event: JsonRecord): SnapshotReadyEvent {
    const payload = this.getRequiredRecord(event, 'payload');

    return {
      eventId: this.getRequiredString(event, 'eventId'),
      classroomId: this.getRequiredString(event, 'classroomId'),
      cameraId: this.getRequiredString(event, 'cameraId'),
      payload: this.toSnapshotReadyPayload(payload),
    };
  }

  private toSnapshotReadyPayload(payload: JsonRecord): SnapshotReadyPayload {
    return {
      snapshotKey: this.getRequiredString(payload, 'snapshotKey'),
      capturedAt: this.getRequiredString(payload, 'capturedAt'),
      storageProvider: this.getRequiredString(payload, 'storageProvider'),
      objectKey: this.getRequiredString(payload, 'objectKey'),
      bucket: this.getOptionalString(payload, 'bucket'),
      relatedCandidateKey: this.getOptionalString(
        payload,
        'relatedCandidateKey',
      ),
      width: this.getOptionalNumber(payload, 'width'),
      height: this.getOptionalNumber(payload, 'height'),
      contentType: this.getOptionalString(payload, 'contentType'),
      overlayType: this.getOptionalString(payload, 'overlayType'),
    };
  }

  private asJsonRecord(
    body: unknown,
    message = 'Malformed event body',
  ): JsonRecord {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw InferenceIngestError.badRequest(message);
    }

    return body as JsonRecord;
  }
}
