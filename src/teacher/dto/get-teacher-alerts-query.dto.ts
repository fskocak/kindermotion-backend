import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DISTANCE_ALERT_STATUSES } from '../../modules/inference-ingest/constants/distance-alert-status.constant';

function toBoundedInteger(
  value: unknown,
  fallback: number,
  options: { min: number; max?: number },
) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const normalizedValue =
    typeof value === 'number' ? value : Number(String(value).trim());

  if (!Number.isInteger(normalizedValue)) {
    return fallback;
  }

  if (normalizedValue < options.min) {
    return fallback;
  }

  if (options.max !== undefined && normalizedValue > options.max) {
    return fallback;
  }

  return normalizedValue;
}

export class GetTeacherAlertsQueryDto {
  @IsOptional()
  @IsIn(Object.values(DISTANCE_ALERT_STATUSES))
  status?: string;

  @IsOptional()
  @Transform(({ value }) => toBoundedInteger(value, 20, { min: 1, max: 100 }))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
