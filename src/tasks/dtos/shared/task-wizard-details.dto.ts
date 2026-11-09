import {
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  ArrayMaxSize,
  ArrayUnique,
  Length,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';
import { TaskDetailsDto } from './task-details.dto.js';

/** Fields shared by parent/branch creation and the edit wizard. */
export class TaskWizardDetailsDto extends TaskDetailsDto {
  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  taskTypeId?: string | null;

  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  priorityId?: string | null;

  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  severityId?: string | null;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  labelIds?: string[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  reporteeMembershipId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  rank?: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 2000)
  manualScheduleReason?: string;
}
