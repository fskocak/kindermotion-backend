export const INFERENCE_EVENT_TYPES = {
  cameraHealthChanged: 'camera.health.changed',
  inferenceDistanceAlertCandidate: 'inference.distance.alert.candidate',
  inferenceMotionSummary: 'inference.motion.summary',
  recordingCompleted: 'recording.completed',
  snapshotReady: 'snapshot.ready',
} as const;

export type InferenceEventType =
  (typeof INFERENCE_EVENT_TYPES)[keyof typeof INFERENCE_EVENT_TYPES];

export const SUPPORTED_INFERENCE_EVENT_TYPES = Object.freeze(
  Object.values(INFERENCE_EVENT_TYPES),
);

export const INFERENCE_EVENT_SCHEMA_FILES: Readonly<
  Record<InferenceEventType, string>
> = Object.freeze({
  [INFERENCE_EVENT_TYPES.cameraHealthChanged]:
    'camera.health.changed.schema.json',
  [INFERENCE_EVENT_TYPES.inferenceDistanceAlertCandidate]:
    'inference.distance.alert.candidate.schema.json',
  [INFERENCE_EVENT_TYPES.inferenceMotionSummary]:
    'inference.motion.summary.schema.json',
  [INFERENCE_EVENT_TYPES.recordingCompleted]: 'recording.completed.schema.json',
  [INFERENCE_EVENT_TYPES.snapshotReady]: 'snapshot.ready.schema.json',
});
