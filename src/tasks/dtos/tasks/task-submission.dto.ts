import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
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
import { TaskWizardDetailsDto } from '../shared/task-wizard-details.dto.js';

export class TaskDocumentDefinitionDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name!: string;

  @IsString()
  @MaxLength(4000)
  description = '';
}

export class TaskStarterDocumentDto extends TaskDocumentDefinitionDto {
  @IsIn(['UPLOAD', 'FROM_DELIVERABLE'])
  mode!: 'UPLOAD' | 'FROM_DELIVERABLE';

  @ValidateIf((object: TaskStarterDocumentDto) => object.mode === 'UPLOAD')
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  fileKey?: string;

  @ValidateIf(
    (object: TaskStarterDocumentDto) => object.mode === 'FROM_DELIVERABLE',
  )
  @IsUUID()
  sourceAttachmentId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  sourceDocumentId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  sourceTaskId?: string;
}

export class TaskSubmissionDetailsDto extends TaskWizardDetailsDto {
  assigneeMembershipIds: string[] = [];
}

export class TaskSubmissionChecklistDetailsDto extends TaskScheduleDto {
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  localId!: string;

  @IsString()
  @Length(1, 1000)
  title!: string;

  @IsString()
  @MaxLength(10000)
  description = '';
}

export class TaskSubmissionChecklistDto extends TaskSubmissionChecklistDetailsDto {
  @IsArray()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => TaskDocumentDefinitionDto)
  deliverables: TaskDocumentDefinitionDto[] = [];
}

export class ChecklistDependencyInputDto {
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  predecessor!: string;

  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  successor!: string;

  @IsIn(['FS', 'SS', 'FF', 'SF'])
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @IsInt()
  @Min(-10000)
  @Max(10000)
  lagDays = 0;
}

export class TaskPredecessorInputDto {
  @IsUUID()
  predecessorTaskId!: string;

  @IsIn(['FS', 'SS', 'FF', 'SF'])
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @IsInt()
  @Min(-10000)
  @Max(10000)
  lagDays = 0;
}

export class TaskBranchInputDto {
  @IsUUID()
  checklistItemId!: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;
}

export class TaskSubmissionDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  relatedChangeRequestId?: string;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  requiredForResolution?: boolean;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => TaskSubmissionDetailsDto)
  task!: TaskSubmissionDetailsDto;

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TaskSubmissionChecklistDto)
  checklists: TaskSubmissionChecklistDto[] = [];

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TaskStarterDocumentDto)
  starterDocuments: TaskStarterDocumentDto[] = [];

  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ChecklistDependencyInputDto)
  dependencies: ChecklistDependencyInputDto[] = [];

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TaskPredecessorInputDto)
  taskDependencies: TaskPredecessorInputDto[] = [];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => TaskBranchInputDto)
  branchFrom?: TaskBranchInputDto;
}

export type TaskSubmissionInput = TaskSubmissionDto;
