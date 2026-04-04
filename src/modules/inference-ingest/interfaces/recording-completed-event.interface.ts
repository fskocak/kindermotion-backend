export interface RecordingCompletedPayload {
  recordingKey: string;
  startedAt: string;
  endedAt: string;
  storageProvider: string;
  objectKey: string;
  bucket?: string;
  sizeBytes?: number;
  sha256?: string;
  contentType?: string;
  durationMs?: number;
}

export interface RecordingCompletedEvent {
  eventId: string;
  classroomId: string;
  cameraId: string;
  payload: RecordingCompletedPayload;
}
