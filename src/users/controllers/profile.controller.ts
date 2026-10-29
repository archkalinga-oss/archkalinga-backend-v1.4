import { ApiOperation } from '@nestjs/swagger';
import { AdminService } from '../services/admin.service.js';
import { ListUsersDto, OffboardingListDto } from '../dtos/account.dto.js';
import { ProfileSearchDto, DisabledDto } from '../dtos/profile-search.dto.js';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../guards/session.guard.js';
import { ProfileService } from '../services/profile.service.js';
import { ProfileDto } from '../dtos/account.dto.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.js';

@Controller('identity')
@UseGuards(SessionGuard)
export class ProfileController {
  constructor(
    @Inject(ProfileService) private readonly service: ProfileService,
    @Inject(AdminService) private readonly admin: AdminService,
  ) {}

  @ApiOperation({ operationId: 'ProfileController_me' })
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.service.me(request.actor);
  }

  @ApiOperation({ operationId: 'ProfileController_update' })
  @Patch('me')
  update(@Req() request: AuthenticatedRequest, @Body() input: ProfileDto) {
    return this.service.update(request.actor, input);
  }

  @ApiOperation({ operationId: 'ProfileController_discovery' })
  @Get('discovery/:workspaceId')
  discover(
    @Req() request: AuthenticatedRequest,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query() query: ProfileSearchDto,
  ) {
    return this.service.discover(
      request.actor,
      workspaceId,
      query.q,
      query.offset,
      query.limit,
    );
  }

  @ApiOperation({ operationId: 'ProfileController_users' })
  @Get('admin/users')
  users(@Req() request: AuthenticatedRequest, @Query() query: ListUsersDto) {
    return this.admin.list(
      request.actor,
      query.offset,
      query.limit,
      query.search,
    );
  }

  @ApiOperation({ operationId: 'ProfileController_offboarding' })
  @Get('admin/users/:userId/offboarding')
  offboarding(
    @Req() request: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: OffboardingListDto,
  ) {
    return this.admin.preflight(
      request.actor,
      userId,
      query.offset,
      query.limit,
    );
  }

  @ApiOperation({ operationId: 'ProfileController_setDisabled' })
  @Patch('admin/users/:userId')
  async disabled(
    @Req() request: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() input: DisabledDto,
  ) {
    await this.admin.setDisabled(request.actor, userId, input.disabled);
    return { updated: true };
  }
}
