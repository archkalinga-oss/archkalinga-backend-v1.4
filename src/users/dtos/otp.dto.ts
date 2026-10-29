import { IsBoolean, IsString, Length, Matches } from 'class-validator';

export class ValidateOtpDto {
  @IsString() @Length(32, 2048) challengeToken!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}

export class ConfigureOtpDto {
  @IsBoolean() enabled!: boolean;
}
