import { ApiOperation } from '@nestjs/swagger';
import { LoginThrottleGuard } from '../guards/login-throttle.guard.js';
import { Body, Controller, Inject, Post, UseGuards } from '@nestjs/common';
import { AccountService } from '../services/account.service.js';
import {
  ChangePasswordDto,
  EmailDto,
  ResetPasswordDto,
  SecurityTokenDto,
  SignupDto,
} from '../dtos/account.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import { CurrentActor } from '../decorators/current-actor.decorator.ts';
import { ActorContext } from '../interfaces/actor-context.ts';
import { ThrottlePolicy } from '../decorators/throttle-policy.decorator.ts';

@UseGuards(LoginThrottleGuard)
@Controller('identity/accounts')
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly service: AccountService,
  ) {}

  @ApiOperation({ operationId: 'AccountController_signup' })
  @Post('signup')
  signup(@Body() input: SignupDto) {
    return this.service.signup(input);
  }

  @ApiOperation({ operationId: 'AccountController_verifyEmail' })
  @Post('verify-email')
  verifyEmail(@Body() input: SecurityTokenDto) {
    return this.service.verifyEmail(input.token, input.email);
  }

  @ApiOperation({ operationId: 'AccountController_resend' })
  @ThrottlePolicy({ limit: 3, windowSeconds: 60 })
  @Post('resend-verification')
  resend(@Body() input: EmailDto) {
    return this.service.requestSecurityEmail(input.email, 'verify-email');
  }

  @ApiOperation({
    operationId: 'AccountController_forgotPassword',
    description:
      'Queues a password reset email for an existing enabled account. Returns 404 EMAIL_NOT_FOUND when the email is not registered.',
  })
  @Post('forgot-password')
  forgot(@Body() input: EmailDto) {
    return this.service.requestSecurityEmail(input.email, 'reset-password');
  }

  @ApiOperation({ operationId: 'AccountController_resetPassword' })
  @Post('reset-password')
  async reset(@Body() input: ResetPasswordDto) {
    await this.service.resetPassword(input.token, input.password, input.email);
    return { changed: true };
  }

  @ApiOperation({ operationId: 'AccountController_changePassword' })
  @UseGuards(SessionGuard)
  @Post('change-password')
  async change(
    @CurrentActor() actor: ActorContext,
    @Body() input: ChangePasswordDto,
  ) {
    await this.service.changePassword(
      actor,
      input.currentPassword,
      input.newPassword,
    );
    return { changed: true };
  }
}
