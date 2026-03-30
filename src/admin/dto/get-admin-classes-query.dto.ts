import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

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

export class GetAdminClassesQueryDto {
  @IsOptional()
  @Transform(({ value }) => toBoundedInteger(value, 1, { min: 1 }))
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => toBoundedInteger(value, 10, { min: 1, max: 100 }))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  search?: string;

  @IsOptional()
  @IsUUID()
  teacherId?: string;
}
