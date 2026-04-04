import { IsBoolean, IsInt, IsUUID, Min } from 'class-validator';

export class CreateMonitoringConfigDto {
  @IsUUID()
  classroomId: string;

  @IsBoolean()
  isEnabled = true;

  @IsBoolean()
  distanceAlertsEnabled = true;

  @IsBoolean()
  motionSummaryEnabled = true;

  @IsBoolean()
  recordingEnabled = true;

  @IsBoolean()
  snapshotEnabled = true;

  @IsInt()
  @Min(1)
  proximityThresholdCm = 150;
}
