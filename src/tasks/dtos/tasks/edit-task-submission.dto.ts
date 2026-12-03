import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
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
import { TaskScheduleDto } from '../shared/task-schedule.dto.js';
import { EditTaskDetailsDto } from './edit-task-details.dto.js';
import { TaskBranchInputDto } from './task-submission.dto.js';

export { EditTaskDetailsDto } from './edit-task-details.dto.js';

export class EditTaskDocumentDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  declare id?: string;

  @ValidateIf((object: { id?: string }) => object.id !== undefined)
  @IsInt()
  @Min(1)
  declare expectedRevision?: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 160)
  declare name?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(4000)
  declare description?: string;
}

export class EditTaskStarterDocumentDto extends EditTaskDocumentDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsIn(['UPLOAD', 'FROM_DELIVERABLE'])
  declare mode?: 'UPLOAD' | 'FROM_DELIVERABLE';

  @ValidateIf(
    (object: EditTaskStarterDocumentDto, value: unknown) =>
      value !== undefined && object.mode === 'UPLOAD',
  )
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  declare fileKey?: string;

  @ValidateIf(
    (object: EditTaskStarterDocumentDto, value: unknown) =>
      value !== undefined && object.mode === 'FROM_DELIVERABLE',
  )
  @IsUUID()
  declare sourceAttachmentId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  declare sourceDocumentId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  declare sourceTaskId?: string;
}

export class EditTaskChecklistDto extends TaskScheduleDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  declare id?: string;

  @ValidateIf((object: { id?: string }) => object.id !== undefined)
  @IsInt()
  @Min(1)
  declare expectedRevision?: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  declare localId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 1000)
  declare title?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  declare description?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => EditTaskDocumentDto)
  declare deliverables?: EditTaskDocumentDto[];
}

export class EditChecklistDependencyDto {
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  declare predecessor: string;

  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  declare successor: string;

  @IsIn(['FS', 'SS', 'FF', 'SF'])
  declare type: 'FS' | 'SS' | 'FF' | 'SF';

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  @Min(-10000)
  @Max(10000)
  declare lagDays?: number;
}

export class EditTaskPredecessorDto {
  @IsUUID()
  declare predecessorTaskId: string;

  @IsIn(['FS', 'SS', 'FF', 'SF'])
  declare type: 'FS' | 'SS' | 'FF' | 'SF';

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  @Min(-10000)
  @Max(10000)
  declare lagDays?: number;
}

/** Omitted collections are preserved; supplied collections replace active rows. */
export class EditTaskSubmissionDto {
  @ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined && value !== null,
  )
  @IsUUID()
  relatedChangeRequestId?: string | null;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  requiredForResolution?: boolean;

  @IsString()
  @Length(8, 200)
  declare idempotencyKey: string;

  @IsInt()
  @Min(1)
  declare expectedRevision: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => TaskBranchInputDto)
  declare branchFrom?: TaskBranchInputDto;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => EditTaskDetailsDto)
  declare task?: EditTaskDetailsDto;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EditTaskChecklistDto)
  declare checklists?: EditTaskChecklistDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EditTaskStarterDocumentDto)
  declare starterDocuments?: EditTaskStarterDocumentDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => EditChecklistDependencyDto)
  declare dependencies?: EditChecklistDependencyDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EditTaskPredecessorDto)
  declare taskDependencies?: EditTaskPredecessorDto[];
}
