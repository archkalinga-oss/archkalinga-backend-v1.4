import { ApiOperation } from '@nestjs/swagger';
import { LoginThrottleGuard } from '../guards/login-throttle.guard.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SessionService } from '../services/session.service.js';
import {
  SessionListDto,
  LoginDto,
  ReauthenticateDto,
} from '../dtos/account.dto.js';
import { SessionGuard } from '../guards/session.guard.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.js';
import {
  bootstrapFromRequest,
  clearSessionCookies,
  refreshFromRequest,
  writeSessionCookies,
} from '../http/session-cookies.js';

@Controller('identity/sessions')
export class SessionController {
  constructor(
    @Inject(SessionService) private readonly service: SessionService,
  ) {}

  @ApiOperation({ operationId: 'SessionController_login' })
  @UseGuards(LoginThrottleGuard)
  @Post('login')
  async login(
    @Body() input: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.service.login(
      input.email,
      input.password,
      input.deviceName,
      request.headers['user-agent'],
    );
    return 'otpRequired' in tokens
      ? tokens
      : writeSessionCookies(response, tokens);
  }

  @ApiOperation({ operationId: 'SessionController_bootstrap' })
  @UseGuards(LoginThrottleGuard)
  @Post('bootstrap')
  async bootstrap(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.header('cache-control', 'private, no-store');
    const tokens = bootstrapFromRequest(request);
    await this.service.validateBootstrap(tokens.refreshToken);
    return { csrfToken: tokens.csrfToken };
  }

  @ApiOperation({ operationId: 'SessionController_refresh' })
  @UseGuards(LoginThrottleGuard)
  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return writeSessionCookies(
      response,
      await this.service.refresh(refreshFromRequest(request)),
    );
  }

  @ApiOperation({ operationId: 'SessionController_logout' })
  @UseGuards(SessionGuard)
  @Post('logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.service.logout(request.actor, false);
    clearSessionCookies(response);
    return { revoked: true };
  }

  @ApiOperation({ operationId: 'SessionController_logoutAll' })
  @UseGuards(SessionGuard)
  @Post('logout-all')
  async logoutAll(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.service.logout(request.actor, true);
    clearSessionCookies(response);
    return { revoked: true };
  }

  @ApiOperation({ operationId: 'SessionController_list' })
  @UseGuards(SessionGuard)
  @Get()
  list(@Req() request: AuthenticatedRequest, @Query() query: SessionListDto) {
    return this.service.list(
      request.actor,
      query.offset,
      query.limit,
      query.search,
    );
  }

  @ApiOperation({ operationId: 'SessionController_revoke' })
  @UseGuards(SessionGuard)
  @Delete(':sessionId')
  async revoke(
    @Req() request: AuthenticatedRequest,
    @Param('sessionId', ParseUUIDPipe) id: string,
  ) {
    await this.service.logout(request.actor, false, id);
    return { revoked: true };
  }

  @ApiOperation({ operationId: 'SessionController_reauthenticate' })
  @UseGuards(SessionGuard)
  @Post('reauthenticate')
  async reauthenticate(
    @Req() request: AuthenticatedRequest,
    @Body() input: ReauthenticateDto,
  ) {
    await this.service.reauthenticate(request.actor, input.password);
    return { reauthenticated: true };
  }
}
