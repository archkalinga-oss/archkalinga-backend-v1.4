import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { TaskWizardDetailsDto } from '../shared/task-wizard-details.dto.js';
import {
  TaskBranchInputDto,
  ChecklistDependencyInputDto,
  TaskPredecessorInputDto,
  TaskSubmissionChecklistDetailsDto,
  TaskStarterDocumentDto,
  TaskDocumentDefinitionDto,
} from '../creation/task-submission.dto.js';

export class EditTaskDetailsDto extends PartialType(TaskWizardDetailsDto, {
  skipNullProperties: false,
}) {}

export class EditTaskDocumentDto extends PartialType(
  TaskDocumentDefinitionDto,
  { skipNullProperties: false },
) {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  id?: string;

  @ValidateIf((object: EditTaskDocumentDto) => object.id !== undefined)
  @IsInt()
  @Min(1)
  expectedRevision?: number;
}

export class EditTaskStarterDocumentDto extends PartialType(
  TaskStarterDocumentDto,
  { skipNullProperties: false },
) {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  id?: string;

  @ValidateIf((object: EditTaskStarterDocumentDto) => object.id !== undefined)
  @IsInt()
  @Min(1)
  expectedRevision?: number;
}

export class EditTaskChecklistDto extends PartialType(
  TaskSubmissionChecklistDetailsDto,
  { skipNullProperties: false },
) {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  id?: string;

  @ValidateIf((object: EditTaskChecklistDto) => object.id !== undefined)
  @IsInt()
  @Min(1)
  expectedRevision?: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => EditTaskDocumentDto)
  deliverables?: EditTaskDocumentDto[];
}

/** Omitted collections are preserved; supplied collections replace active rows. */
export class EditTaskSubmissionDto {
  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => TaskBranchInputDto)
  branchFrom?: TaskBranchInputDto;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => EditTaskDetailsDto)
  task?: EditTaskDetailsDto;

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EditTaskChecklistDto)
  checklists?: EditTaskChecklistDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EditTaskStarterDocumentDto)
  starterDocuments?: EditTaskStarterDocumentDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ChecklistDependencyInputDto)
  dependencies?: ChecklistDependencyInputDto[];

  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TaskPredecessorInputDto)
  taskDependencies?: TaskPredecessorInputDto[];
}
