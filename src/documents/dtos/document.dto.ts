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
} from 'class-validator';

export class DefineDocumentDto {
  @IsIn(['STARTER', 'REFERENCE', 'DELIVERABLE']) kind!:
    'STARTER' | 'REFERENCE' | 'DELIVERABLE';
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsUUID()
  checklistItemId?: string;
  @IsString() @MinLength(1) @MaxLength(300) name!: string;
  @IsString() @MaxLength(10000) description = '';
}

export class ReviseDocumentDto {
  @IsString() @MinLength(1) @MaxLength(300) name!: string;
  @IsString() @MaxLength(10000) description = '';
  @IsInt() @Min(1) expectedRevision!: number;
}

export class ReferenceDocumentDto {
  @IsUUID() sourceAttachmentId!: string;
  @IsInt() @Min(1) expectedRevision!: number;
}

export class DocumentRevisionDto {
  @IsInt() @Min(1) expectedRevision!: number;
}

export class DocumentListDto {
  @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 100;
  @IsOptional() @IsString() @MaxLength(300) search?: string;
  @IsIn(['createdAt', 'name']) sortBy: 'createdAt' | 'name' = 'createdAt';
  @IsIn(['asc', 'desc']) sortOrder: 'asc' | 'desc' = 'asc';
}
