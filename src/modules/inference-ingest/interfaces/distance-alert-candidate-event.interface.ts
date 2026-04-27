export interface DistanceAlertCandidatePayload {
  candidateKey: string;
  startedAt: string;
  endedAt: string;
  metricType: string;
  severity: string;
  distanceScore?: number;
  durationMs?: number;
}

export interface DistanceAlertCandidateEvent {
  eventId: string;
  classroomId: string;
  cameraId: string;
  payload: DistanceAlertCandidatePayload;
}
