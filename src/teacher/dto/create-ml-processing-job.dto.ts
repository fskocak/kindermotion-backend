import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class MlArtifactDto {
  @IsString()
  @IsNotEmpty()
  storageProvider: string;

  @IsOptional()
  @IsString()
  bucket?: string | null;

  @IsString()
  @IsNotEmpty()
  objectKey: string;

  @IsOptional()
  @IsString()
  contentType?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sizeBytes?: number | null;

  @IsOptional()
  @IsString()
  sha256?: string | null;
}

class MlArtifactsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => MlArtifactDto)
  processedVideo?: MlArtifactDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => MlArtifactDto)
  reportPdf?: MlArtifactDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => MlArtifactDto)
  predictionCsv?: MlArtifactDto | null;
}

export class CreateMlProcessingJobDto {
  @IsString()
  @IsNotEmpty()
  recordingKey: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  runId?: string;

  @IsString()
  @IsNotEmpty()
  status: string;

  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  trackIds: number[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  errorMessage?: string | null;

  @ValidateNested()
  @Type(() => MlArtifactsDto)
  artifacts: MlArtifactsDto;
}
