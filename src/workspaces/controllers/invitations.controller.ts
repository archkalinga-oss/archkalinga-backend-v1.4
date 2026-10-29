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
import { WorkspaceInvitationsService } from '../services/invitations.service.js';

@Controller('workspaces')
@UseGuards(SessionGuard)
export class WorkspaceInvitationsController {
  constructor(
    @Inject(WorkspaceInvitationsService)
    private readonly service: WorkspaceInvitationsService,
  ) {}

  @ApiOperation({ operationId: 'WorkspacesController_invite' })
  @Post(':id/invitations')
  invite(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: InvitationDto,
  ) {
    return this.service.create(r.userId, id, input);
  }

  @ApiOperation({ operationId: 'WorkspacesController_decide' })
  @Post('invitations/decide')
  decide(@Req() r: AuthenticatedRequest, @Body() input: InvitationDecisionDto) {
    return this.service.decide(r.userId, input.token, input.accept);
  }

  @ApiOperation({ operationId: 'WorkspacesController_revoke' })
  @Post(':id/invitations/:inviteId/revoke')
  revoke(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ) {
    return this.service.revoke(r.userId, id, inviteId);
  }
}
