import { ApiOperation } from '@nestjs/swagger';
import { LoginThrottleGuard } from '../guards/login-throttle.guard.js';
import {
  Body,
  Controller,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { OtpService } from '../services/otp.service.js';
import { ValidateOtpDto, ConfigureOtpDto } from '../dtos/otp.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import { writeSessionCookies } from '../http/session-cookies.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.js';

@Controller('identity/sessions')
export class OtpController {
  constructor(@Inject(OtpService) private readonly service: OtpService) {}

  @ApiOperation({ operationId: 'OtpController_validate' })
  @UseGuards(LoginThrottleGuard)
  @Post('validate-otp')
  async validate(
    @Body() input: ValidateOtpDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return writeSessionCookies(
      response,
      await this.service.validate(input.challengeToken, input.code),
    );
  }

  @ApiOperation({ operationId: 'OtpController_configure' })
  @UseGuards(SessionGuard)
  @Patch('two-factor')
  async configure(
    @Req() request: AuthenticatedRequest,
    @Body() input: ConfigureOtpDto,
  ) {
    await this.service.configure(request.actor, input.enabled);
    return { updated: true };
  }
}
