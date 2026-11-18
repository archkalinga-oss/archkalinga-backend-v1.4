import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  ValidateIf,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  Length,
} from 'class-validator';

export class DocumentRequestDto {
  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}

export class UploadDocumentDto extends DocumentRequestDto {}

export class DefineDocumentDto extends DocumentRequestDto {
  @IsIn(['STARTER', 'REFERENCE', 'DELIVERABLE'])
  kind!: 'STARTER' | 'REFERENCE' | 'DELIVERABLE';

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsUUID()
  checklistItemId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  name!: string;

  @IsString()
  @MaxLength(10000)
  description = '';
}

export class ReviseDocumentDto {
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  name?: string;

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;
}

export class ReferenceDocumentDto extends DocumentRequestDto {
  @IsUUID()
  sourceAttachmentId!: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;
}

export class DocumentRevisionDto {
  @IsInt()
  @Min(1)
  expectedRevision!: number;
}

export class DocumentListDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset = 0;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 100;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  search?: string;

  @IsIn(['createdAt', 'name'])
  sortBy: 'createdAt' | 'name' = 'createdAt';

  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc';
}

/** Independent histories; legacy offset/limit remain fallbacks for both pages. */
export class DocumentHistoryDto extends DocumentListDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  versionsOffset?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  versionsLimit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  revisionsOffset?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  revisionsLimit?: number;
}
