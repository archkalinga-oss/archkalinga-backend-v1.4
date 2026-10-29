import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  ValidateIf,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class DefinitionDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 80)
  name!: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  description?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  rank?: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}

export class UpdateDefinitionDto extends PartialType(DefinitionDto, {
  skipNullProperties: false,
}) {
  @IsInt() @Min(1) expectedRevision!: number;
}

export class StatusDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 80)
  name!: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsInt()
  rank?: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  active?: boolean;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsIn(['TODO', 'IN_PROGRESS'])
  stage?: 'TODO' | 'IN_PROGRESS';
}

export class UpdateStatusDto extends StatusDto {
  @IsInt() @Min(1) expectedRevision!: number;
}
