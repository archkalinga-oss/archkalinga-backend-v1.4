import { ApiOperation } from '@nestjs/swagger';
import { ProjectOwnershipService } from '../services/ownership.service.js';
import { OwnershipDto } from '../../workspaces/dtos/ownership.dto.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../users/interfaces/authenticated-request.js';
import {
  MemberPageDto,
  MemberDto,
  RoleDto,
  UpdateRoleDto,
  RevisionDto,
} from '../../workspaces/dtos/workspace.dto.js';
import {
  ProjectMembersService,
  ProjectRolesService,
} from '../services/members.service.js';

@Controller('projects/:id')
@UseGuards(SessionGuard)
export class ProjectMembersController {
  constructor(
    @Inject(ProjectOwnershipService)
    private readonly ownership: ProjectOwnershipService,
    @Inject(ProjectMembersService)
    private readonly members: ProjectMembersService,
    @Inject(ProjectRolesService) private readonly roles: ProjectRolesService,
  ) {}

  @ApiOperation({ operationId: 'ProjectsMembersController_transferOwnership' })
  @Post('ownership')
  transfer(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: OwnershipDto,
  ) {
    return this.ownership.transfer(r.actor, id, input);
  }

  @ApiOperation({ operationId: 'ProjectsMembersController_assignmentMembers' })
  @Get('assignment-members')
  assignmentMembers(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: MemberPageDto,
  ) {
    return this.members.assignmentMembers(r.userId, id, query);
  }

  @ApiOperation({ operationId: 'ProjectsController_members' })
  @Get('members')
  list(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: MemberPageDto,
  ) {
    return this.members.list(r.userId, id, query);
  }

  @ApiOperation({ operationId: 'ProjectsController_member' })
  @Patch('members/:userId')
  change(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() input: MemberDto,
  ) {
    return this.members.change(r.userId, id, userId, input);
  }

  @ApiOperation({ operationId: 'ProjectsController_role' })
  @Post('roles')
  role(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: RoleDto,
  ) {
    return this.roles.create(r.userId, id, input);
  }

  @ApiOperation({ operationId: 'ProjectsController_updateRole' })
  @Patch('roles/:roleId')
  update(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() input: UpdateRoleDto,
  ) {
    return this.roles.update(r.userId, id, roleId, input);
  }

  @ApiOperation({ operationId: 'ProjectsController_removeRole' })
  @Delete('roles/:roleId')
  remove(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() input: RevisionDto,
  ) {
    return this.roles.remove(r.userId, id, roleId, input.expectedRevision);
  }
}
