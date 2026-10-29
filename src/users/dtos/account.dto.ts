import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  ValidateIf,
  IsString,
  Length,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';

export class EmailDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase().trim() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class LoginDto extends EmailDto {
  @IsString() @Length(1, 128) password!: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(120)
  deviceName?: string;
}

export class SignupDto extends LoginDto {
  @IsString() @Length(12, 128) declare password: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  displayName!: string;
}

export class SecurityTokenDto extends EmailDto {
  @IsString() @Length(6, 6) @Matches(/^[0-9]{6}$/) token!: string;
}

export class ResetPasswordDto extends SecurityTokenDto {
  @IsString() @Length(12, 128) password!: string;
}

export class ReauthenticateDto {
  @IsString() @Length(1, 128) password!: string;
}

export class ChangePasswordDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsString() @Length(12, 128) newPassword!: string;
}

export class ListUsersDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 50;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class ProfileDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  displayName?: string;
  @IsOptional() @IsString() @MaxLength(2000) bio?: string | null;
  @IsOptional() @IsString() @MaxLength(120) profession?: string | null;
  @IsOptional() @IsString() @MaxLength(120) specialty?: string | null;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  discoveryEnabled?: boolean;
}

export class SessionListDto extends ListUsersDto {
  constructor() {
    super();
    this.limit = 100;
  }
}

export class OffboardingListDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(200) limit = 200;
}
