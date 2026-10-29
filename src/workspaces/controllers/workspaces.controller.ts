import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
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
import { PageDto } from '../../workspaces/dtos/workspace.dto.js';
import {
  CreateWorkspaceDto,
  UpdateWorkspaceDto,
} from '../dtos/workspace.dto.js';
import { WorkspacesService } from '../services/workspaces.service.js';

@Controller('workspaces')
@UseGuards(SessionGuard)
export class WorkspacesController {
  constructor(
    @Inject(WorkspacesService) private readonly service: WorkspacesService,
  ) {}

  @ApiOperation({ operationId: 'WorkspacesController_create' })
  @Post()
  create(@Req() r: AuthenticatedRequest, @Body() input: CreateWorkspaceDto) {
    return this.service.create(r.userId, input);
  }

  @ApiOperation({ operationId: 'WorkspacesController_list' })
  @Get()
  list(@Req() r: AuthenticatedRequest, @Query() query: PageDto) {
    return this.service.list(r.userId, query);
  }

  @ApiOperation({ operationId: 'WorkspacesController_detail' })
  @Get(':id')
  detail(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.detail(r.userId, id);
  }

  @ApiOperation({ operationId: 'WorkspacesController_update' })
  @Patch(':id')
  update(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateWorkspaceDto,
  ) {
    return this.service.update(r.userId, id, input);
  }
}
