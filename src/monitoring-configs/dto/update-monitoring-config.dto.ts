import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateMonitoringConfigDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  distanceAlertsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  motionSummaryEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  recordingEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  snapshotEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  proximityThresholdCm?: number;
}
