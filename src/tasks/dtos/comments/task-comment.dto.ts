import {
  IsBoolean,
  IsInt,
  ValidateIf,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class AddTaskCommentDto {
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  idempotencyKey!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsUUID()
  parentCommentId?: string;
}

export class UpdateTaskCommentDto {
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body?: string;

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsBoolean()
  deleted?: boolean;

  @IsInt()
  @Min(1)
  expectedRevision!: number;
}
