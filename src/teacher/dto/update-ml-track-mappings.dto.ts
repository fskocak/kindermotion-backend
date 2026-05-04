import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class MlTrackStudentMappingDto {
  @IsInt()
  @Min(1)
  trackId: number;

  @IsUUID()
  studentId: string;
}

export class UpdateMlTrackMappingsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MlTrackStudentMappingDto)
  mappings: MlTrackStudentMappingDto[];
}
