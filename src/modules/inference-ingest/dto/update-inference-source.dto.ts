import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class UpdateInferenceSourceDto {
  @IsOptional()
  @IsUUID()
  classroomId?: string;

  @IsOptional()
  @IsUUID()
  cameraId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
