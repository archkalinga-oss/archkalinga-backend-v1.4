import {
  TaskDescriptionValidator,
  normalizeTaskDescription,
} from "./task-description.js";
import type { JsonValue } from "../../database/interfaces/json-value.js";
import { Transform, Type } from "class-transformer";
import {
  ValidateIf,
  Validate,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  Matches,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

export class AssignedMemberDto {
  @IsUUID() userId!: string;
}

export class ChecklistEntryDto {
  @IsString() @Length(1, 1000) title!: string;
  @IsString() @MaxLength(10000) description = "";
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  orderIndex?: number;
}

export class ChecklistItemDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 500)
  text!: string;
  @IsInt() @Min(0) @Max(2147483647) orderIndex!: number;
}

export class TaskDependencyDto {
  @IsUUID() dependsOnTaskId!: string;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsIn(["FS", "SS", "FF", "SF"])
  dependencyType?: "FS" | "SS" | "FF" | "SF";
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(-10000)
  @Max(10000)
  lagDays?: number;
}

export class CreateTaskDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 300)
  title!: string;
  @Transform(({ value }: { value: unknown }) => normalizeTaskDescription(value))
  @Validate(TaskDescriptionValidator)
  description: JsonValue = "";
  @IsOptional() @IsUUID() parentTaskId?: string | null;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeMembershipIds?: string[];
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AssignedMemberDto)
  assignedMembers?: AssignedMemberDto[];
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ChecklistEntryDto)
  checklist?: ChecklistEntryDto[];
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemDto)
  checklistItems?: ChecklistItemDto[];
  @IsOptional() @IsUUID() taskTypeId?: string | null;
  @IsOptional() @IsUUID() priorityId?: string | null;
  @IsOptional() @IsUUID() severityId?: string | null;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(10000)
  durationDays?: number;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsBoolean()
  isManuallyScheduled?: boolean;
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  plannedStartDate?: string | null;
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  plannedEndDate?: string | null;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 1000)
  manualScheduleReason?: string | null;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  dependencyIds?: string[];
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TaskDependencyDto)
  dependencies?: TaskDependencyDto[];
  @IsString() @Length(8, 200) idempotencyKey!: string;
}
