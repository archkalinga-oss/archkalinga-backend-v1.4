import { TaskPageDto } from '../shared/task-page.dto.js';
import {
  IsIn,
  IsInt,
  IsString,
  Length,
  Min,
  IsUUID,
  ValidateIf,
} from 'class-validator';

export class TaskAssignmentDecisionDto {
  @IsIn(['ACCEPT', 'DECLINE'])
  decision!: 'ACCEPT' | 'DECLINE';

  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}

export class TaskAssignmentListDto extends TaskPageDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  taskId?: string;
}
