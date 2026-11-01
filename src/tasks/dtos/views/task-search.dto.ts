import { IsString, MaxLength, MinLength } from 'class-validator';

import { TaskPageDto } from '../shared/task-page.dto.js';

export class TaskSearchDto extends TaskPageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  q!: string;
}
