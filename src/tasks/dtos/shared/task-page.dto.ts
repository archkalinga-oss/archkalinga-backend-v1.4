import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class TaskPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  offset = 0;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 30;
}
