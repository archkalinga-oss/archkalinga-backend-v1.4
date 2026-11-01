import {
  ValidateIf,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  Matches,
} from 'class-validator';

export class ScheduleRevisionDto {
  @IsInt()
  @Min(0)
  expectedRevision!: number;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;
}

export class ScheduleOverrideDto extends ScheduleRevisionDto {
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
