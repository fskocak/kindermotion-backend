import { IsBoolean, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateInferenceSourceDto {
  @IsString()
  @MinLength(1)
  sourceKey: string;

  @IsUUID()
  classroomId: string;

  @IsUUID()
  cameraId: string;

  @IsBoolean()
  isActive = true;
}
