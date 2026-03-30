import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdateClassDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @IsUUID()
  teacherId: string;
}
