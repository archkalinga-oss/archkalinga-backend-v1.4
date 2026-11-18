import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateIf,
} from 'class-validator';
import { TaskPageDto } from '../shared/task-page.dto.js';

export class TaskAssignmentDecisionDto {
  @IsIn(['ACCEPT', 'DECLINE'])
  decision!: 'ACCEPT' | 'DECLINE';

  @IsInt()
  @Min(1)
  @ApiProperty({
    description: 'Revision of the recipient assignment offer, not the task.',
  })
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
