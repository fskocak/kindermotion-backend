export interface SnapshotReadyPayload {
  snapshotKey: string;
  capturedAt: string;
  storageProvider: string;
  objectKey: string;
  bucket?: string;
  relatedCandidateKey?: string;
  width?: number;
  height?: number;
  contentType?: string;
  overlayType?: string;
}

export interface SnapshotReadyEvent {
  eventId: string;
  classroomId: string;
  cameraId: string;
  payload: SnapshotReadyPayload;
}
