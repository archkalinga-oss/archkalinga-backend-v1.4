import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class ScheduleRequestDto {
  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}

export class ScheduleRevisionDto extends ScheduleRequestDto {
  @IsInt()
  @Min(0)
  @ApiProperty({
    description:
      'Project schedule input revision for dependencies and explicit recalculation.',
  })
  expectedRevision!: number;
}

export class ScheduleOverrideDto extends ScheduleRequestDto {
  @IsInt()
  @Min(1)
  @ApiProperty({
    description:
      'Target task or checklist revision, not the project schedule input revision. Read it from task/checklist detail or the previous write current.target.',
  })
  expectedRevision!: number;

  @IsInt()
  @Min(1)
  @Max(10000)
  durationDays!: number;

  @ValidateIf((_object: object, value: unknown) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  earliestStartDate!: string | null;

  @ValidateIf((_object: object, value: unknown) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  manualStartDate!: string | null;

  @ValidateIf((_object: object, value: unknown) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  manualFinishDate!: string | null;

  @IsString()
  @Length(1, 2000)
  reason!: string;
}

export class AddDependencyDto extends ScheduleRevisionDto {
  @IsUUID()
  predecessorId!: string;

  @IsUUID()
  successorId!: string;

  @IsIn(['FS', 'SS', 'FF', 'SF'])
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @IsInt()
  @Min(-10000)
  @Max(10000)
  lagDays!: number;
}
