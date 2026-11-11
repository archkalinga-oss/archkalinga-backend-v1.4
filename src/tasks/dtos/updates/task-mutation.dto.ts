import { Transform } from 'class-transformer';
import {
  TaskDescriptionValidator,
  normalizeTaskDescription,
} from '../shared/task-description.js';
import type { JsonValue } from '../../../database/interfaces/json-value.js';
import {
  ValidateIf,
  Validate,
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';

export class TaskMutationDto {
  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}

export class AssignTaskDto extends TaskMutationDto {
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeUserIds?: string[];

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeMembershipIds?: string[];
}

export class ChangeTaskReporteeDto extends TaskMutationDto {
  @IsUUID()
  membershipId!: string;
}

export class UpdateTaskDto extends TaskMutationDto {
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 300)
  title?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => normalizeTaskDescription(value))
  @Validate(TaskDescriptionValidator)
  description?: JsonValue;
}

export class AddChecklistEntryDto extends TaskMutationDto {
  @IsString()
  @Length(1, 1000)
  title!: string;

  @IsString()
  @MaxLength(10000)
  description = '';
}
