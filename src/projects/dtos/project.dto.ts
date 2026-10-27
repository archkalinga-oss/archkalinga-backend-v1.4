import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsInt,
  ValidateIf,
  IsString,
  IsTimeZone,
  Length,
  Matches,
  MaxLength,
  Min,
} from "class-validator";

export class CreateProjectDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name!: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  description?: string;
  @IsTimeZone() timezone = "UTC";
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  plannedStartDate?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  requiredFinishDate?: string;
}

export class UpdateProjectDto {
  @IsInt() @Min(1) expectedRevision!: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 160)
  name?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  description?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}
