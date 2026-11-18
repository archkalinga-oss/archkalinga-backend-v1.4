import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class ChecklistPlacementDto {
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  beforeItemId!: string | null;
}

export class ChecklistActionDto {
  @IsIn(['MOVE', 'SUBMIT', 'ACCEPT', 'REJECT', 'WITHDRAW', 'REOPEN', 'PLACE'])
  action!:
    'MOVE' | 'SUBMIT' | 'ACCEPT' | 'REJECT' | 'WITHDRAW' | 'REOPEN' | 'PLACE';

  @IsInt()
  @Min(1)
  @ApiProperty({ description: 'Revision of the executable checklist item.' })
  expectedRevision!: number;

  @IsString()
  @Length(8, 200)
  idempotencyKey!: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  note?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsUUID()
  targetStatusId?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(-2147483648)
  @Max(2147483647)
  rank?: number;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @ValidateNested()
  @Type(() => ChecklistPlacementDto)
  placement?: ChecklistPlacementDto;
}
