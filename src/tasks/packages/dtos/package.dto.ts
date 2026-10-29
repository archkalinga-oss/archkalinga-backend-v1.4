import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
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

export class PackageScheduleDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsNumber()
  @Min(Number.MIN_VALUE)
  @Max(10000)
  durationDays?: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  earliestStartDate?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  manualStartDate?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  manualFinishDate?: string;
}

export class PackageDocumentDefinitionDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name!: string;
  @IsString() @MaxLength(4000) description = '';
}

export class PackageStarterDocumentDto extends PackageDocumentDefinitionDto {
  @IsIn(['UPLOAD', 'FROM_DELIVERABLE']) mode!: 'UPLOAD' | 'FROM_DELIVERABLE';
  @ValidateIf((object: PackageStarterDocumentDto) => object.mode === 'UPLOAD')
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/)
  fileKey?: string;
  @ValidateIf(
    (object: PackageStarterDocumentDto) => object.mode === 'FROM_DELIVERABLE',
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

export class PackageTaskDto extends PackageScheduleDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 300)
  title!: string;
  @IsString() @MaxLength(20000) description = '';
  @ValidateIf((_object: unknown, value: unknown) => value !== null)
  @IsUUID()
  parentTaskId: string | null = null;
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  assigneeMembershipIds: string[] = [];
}

export class PackageChecklistDto extends PackageScheduleDto {
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/) localId!: string;
  @IsString() @Length(1, 1000) title!: string;
  @IsString() @MaxLength(10000) description = '';
  @IsArray()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => PackageDocumentDefinitionDto)
  deliverables: PackageDocumentDefinitionDto[] = [];
}

export class PackageDependencyDto {
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/) predecessor!: string;
  @Matches(/^[a-zA-Z0-9_-]{1,80}$/) successor!: string;
  @IsIn(['FS', 'SS', 'FF', 'SF']) type!: 'FS' | 'SS' | 'FF' | 'SF';
  @IsNumber() @Min(-10000) @Max(10000) lagDays = 0;
}

export class PackageTaskDependencyDto {
  @IsUUID() predecessorTaskId!: string;
  @IsIn(['FS', 'SS', 'FF', 'SF']) type!: 'FS' | 'SS' | 'FF' | 'SF';
  @IsNumber() @Min(-10000) @Max(10000) lagDays = 0;
}

export class PackageBranchDto {
  @IsUUID() checklistItemId!: string;
  @IsInt() @Min(1) expectedRevision!: number;
}

export class PackageDto {
  @IsString() @Length(8, 200) idempotencyKey!: string;
  @IsDefined()
  @ValidateNested()
  @Type(() => PackageTaskDto)
  task!: PackageTaskDto;
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PackageChecklistDto)
  checklists: PackageChecklistDto[] = [];
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PackageStarterDocumentDto)
  starterDocuments: PackageStarterDocumentDto[] = [];
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => PackageDependencyDto)
  dependencies: PackageDependencyDto[] = [];
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PackageTaskDependencyDto)
  taskDependencies: PackageTaskDependencyDto[] = [];
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => PackageBranchDto)
  branchFrom?: PackageBranchDto;
}

export type PackageInput = PackageDto;
