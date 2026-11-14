import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  Validate,
  ValidateIf,
} from 'class-validator';
import type { JsonValue } from '../../../database/interfaces/json-value.js';
import {
  TaskDescriptionValidator,
  normalizeTaskDescription,
} from '../shared/task-description.js';
import { TaskScheduleDto } from '../shared/task-schedule.dto.js';

/** Patch fields have no creation defaults: omission preserves the stored value. */
export class EditTaskDetailsDto extends TaskScheduleDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 300)
  declare title?: string;

  @Transform(({ value }: { value: unknown }) => normalizeTaskDescription(value))
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Validate(TaskDescriptionValidator)
  declare description?: JsonValue;

  @IsOptional()
  @IsUUID()
  declare parentTaskId?: string | null;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  declare assigneeUserIds?: string[];

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  declare assigneeMembershipIds?: string[];

  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  declare taskTypeId?: string | null;

  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  declare priorityId?: string | null;

  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  declare severityId?: string | null;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  declare labelIds?: string[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  declare reporteeMembershipId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  declare rank?: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 2000)
  declare manualScheduleReason?: string;
}
