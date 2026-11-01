import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsPositive,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ScheduleRevisionDto } from './scheduling.dto.js';

export class ChangePlanningDto extends ScheduleRevisionDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  plannedStartDate!: string;

  @ValidateIf((_object, value) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  requiredFinishDate!: string | null;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

export class CalendarExceptionDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @IsBoolean()
  working!: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class ChangeCalendarDto extends ScheduleRevisionDto {
  @IsString()
  @Length(1, 100)
  timezone!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingWeekdays!: number[];

  @IsNumber()
  @IsPositive()
  @Max(24)
  hoursPerDay!: number;

  @IsArray()
  @ArrayMaxSize(3660)
  @ValidateNested({ each: true })
  @Type(() => CalendarExceptionDto)
  exceptions!: CalendarExceptionDto[];

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

export class ScheduleGanttDto {
  @IsOptional()
  @IsUUID()
  runId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  offset = 0;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;

  @IsOptional()
  @IsIn(['task', 'checklist'])
  kind?: 'task' | 'checklist';
}

export class ScheduleOverrideListDto {
  @IsOptional()
  @IsUUID()
  taskId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  offset = 0;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;
}

export class RestoreScheduleOverrideDto {
  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 1500)
  reason!: string;
}
