import {
  ValidateIf,
  IsBoolean,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateChecklistEntryDto {
  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 1000)
  title?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  rank?: number;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsBoolean()
  deleted?: boolean;
}

export class ReviewNoteDto {
  @IsString()
  @MaxLength(10000)
  body!: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsUUID()
  noteId?: string;

  @IsInt()
  @Min(1)
  expectedRevision!: number;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}
