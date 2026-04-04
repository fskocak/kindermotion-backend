import type { InferenceEventType } from '../constants/inference-event-types.constant';

export interface IngestResult {
  accepted: true;
  eventId: string;
  eventType: InferenceEventType;
  eventVersion: 'v1';
  receivedAt: string;
  status: 'accepted';
  processingResult?: 'created' | 'duplicate';
}
