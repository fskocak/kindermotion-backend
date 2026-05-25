import { IsUUID } from 'class-validator';

export class UpsertTeacherAlertWatchPairDto {
  @IsUUID()
  classroomId!: string;

  @IsUUID()
  firstStudentId!: string;

  @IsUUID()
  secondStudentId!: string;
}
