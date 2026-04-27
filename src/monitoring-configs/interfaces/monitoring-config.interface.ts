export interface MonitoringConfigView {
  id: string;
  classroomId: string;
  isEnabled: boolean;
  distanceAlertsEnabled: boolean;
  motionSummaryEnabled: boolean;
  recordingEnabled: boolean;
  snapshotEnabled: boolean;
  proximityThresholdCm: number;
  updatedByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}
