import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Validate,
  ValidateIf,
} from 'class-validator';
import type { JsonValue } from '../../../database/interfaces/json-value.js';
import {
  TaskDescriptionValidator,
  normalizeTaskDescription,
} from './task-description.js';
import { TaskScheduleDto } from './task-schedule.dto.js';

export class TaskDetailsDto extends TaskScheduleDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 300)
  title!: string;

  @Transform(({ value }: { value: unknown }) => normalizeTaskDescription(value))
  @Validate(TaskDescriptionValidator)
  description: JsonValue = '';

  @IsOptional()
  @IsUUID()
  parentTaskId?: string | null;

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
