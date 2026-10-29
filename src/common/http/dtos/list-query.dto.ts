import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** All public lists use offset 0, limit 50 (maximum 200), stable sorting. */
export class ListQueryDto {
  @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(200) limit = 50;
  @IsOptional() @IsString() @MaxLength(300) search?: string;
  @IsIn(['asc', 'desc']) direction: 'asc' | 'desc' = 'asc';
  @IsIn(['createdAt', 'title']) sort: 'createdAt' | 'title' = 'createdAt';
}
