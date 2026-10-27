import { ApiOperation } from "@nestjs/swagger";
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
} from "@nestjs/common";
import { SessionGuard } from "../../users/guards/session.guard.js";
import type { AuthenticatedRequest } from "../../users/interfaces/authenticated-request.js";
import { PageDto } from "../../workspaces/dtos/workspace.dto.js";
import { CreateProjectDto, UpdateProjectDto } from "../dtos/project.dto.js";
import { ProjectsService } from "../services/projects.service.js";

@Controller()
@UseGuards(SessionGuard)
export class ProjectsController {
  constructor(
    @Inject(ProjectsService) private readonly service: ProjectsService,
  ) {}

  @ApiOperation({ operationId: "ProjectsController_create" })
  @Post("workspaces/:workspaceId/projects")
  create(
    @Req() r: AuthenticatedRequest,
    @Param("workspaceId", ParseUUIDPipe) id: string,
    @Body() input: CreateProjectDto,
  ) {
    return this.service.create(r.userId, id, input);
  }

  @ApiOperation({ operationId: "ProjectsController_list" })
  @Get("workspaces/:workspaceId/projects")
  list(
    @Req() r: AuthenticatedRequest,
    @Param("workspaceId", ParseUUIDPipe) id: string,
    @Query() query: PageDto,
  ) {
    return this.service.list(r.userId, id, query);
  }

  @ApiOperation({ operationId: "ProjectsController_detail" })
  @Get("projects/:id")
  detail(
    @Req() r: AuthenticatedRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.detail(r.userId, id);
  }

  @ApiOperation({ operationId: "ProjectsController_update" })
  @Patch("projects/:id")
  update(
    @Req() r: AuthenticatedRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateProjectDto,
  ) {
    return this.service.update(r.userId, id, input);
  }
}
