import { IsBoolean, IsString, Length } from 'class-validator';
import { Transform } from 'class-transformer';
import { ListUsersDto } from './account.dto.js';

export class ProfileSearchDto extends ListUsersDto {
  constructor() {
    super();
    this.limit = 30;
  }

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 80)
  q!: string;
}

export class DisabledDto {
  @IsBoolean() disabled!: boolean;
}
