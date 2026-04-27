export const VIDEO_RECORDING_STATUSES = {
  ready: 'READY',
} as const;

export type VideoRecordingStatus =
  (typeof VIDEO_RECORDING_STATUSES)[keyof typeof VIDEO_RECORDING_STATUSES];
