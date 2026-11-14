import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class RevisionDto {
  @IsInt()
  @Min(1)
  expectedRevision!: number;
}

export class MoveTaskDto extends RevisionDto {
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  parentTaskId!: string | null;

  @IsInt()
  @Min(0)
  rank!: number;
}

export class ReopenEntryDto extends RevisionDto {
  @IsUUID()
  itemId!: string;
}

export class ReopenTaskDto {
  @IsString()
  @Length(1, 10000)
  note!: string;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ReopenEntryDto)
  items!: ReopenEntryDto[];
}

export class BranchEntryTitleDto {
  @IsString()
  @Length(1, 1000)
  title!: string;
}

export class BranchChecklistEntryDto extends RevisionDto {
  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @IsString()
  @Length(1, 300)
  title!: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeUserIds?: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeMembershipIds: string[] = [];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BranchEntryTitleDto)
  checklist: BranchEntryTitleDto[] = [];
}

export class ClassifyTaskDto extends RevisionDto {
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  taskTypeId!: string | null;

  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  priorityId!: string | null;

  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  severityId!: string | null;

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  labelIds!: string[];
}
