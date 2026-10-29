import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../users/interfaces/authenticated-request.js';
import {
  InvitationDto,
  InvitationDecisionDto,
} from '../../workspaces/dtos/workspace.dto.js';
import { ProjectInvitationsService } from '../services/invitations.service.js';

@Controller('projects')
@UseGuards(SessionGuard)
export class ProjectInvitationsController {
  constructor(
    @Inject(ProjectInvitationsService)
    private readonly service: ProjectInvitationsService,
  ) {}

  @ApiOperation({ operationId: 'ProjectsController_invite' })
  @Post(':id/invitations')
  invite(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: InvitationDto,
  ) {
    return this.service.create(r.userId, id, input);
  }

  @ApiOperation({ operationId: 'ProjectsController_decide' })
  @Post('invitations/decide')
  decide(@Req() r: AuthenticatedRequest, @Body() input: InvitationDecisionDto) {
    return this.service.decide(r.userId, input.token, input.accept);
  }

  @ApiOperation({ operationId: 'ProjectsController_revoke' })
  @Post(':id/invitations/:inviteId/revoke')
  revoke(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ) {
    return this.service.revoke(r.userId, id, inviteId);
  }
}
