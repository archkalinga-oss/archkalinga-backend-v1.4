import { ApiOperation } from "@nestjs/swagger";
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
} from "@nestjs/common";
import { SessionGuard } from "../../users/guards/session.guard.js";
import type { AuthenticatedRequest } from "../../users/interfaces/authenticated-request.js";
import {
  DefinitionPageDto,
  RevisionDto,
} from "../../workspaces/dtos/workspace.dto.js";
import {
  DefinitionDto,
  UpdateDefinitionDto,
  StatusDto,
  UpdateStatusDto,
} from "../dtos/configuration.dto.js";
import { ClassificationsService } from "../services/classifications.service.js";
import { StatusesService } from "../services/statuses.service.js";

@Controller("projects/:projectId")
@UseGuards(SessionGuard)
export class ConfigurationController {
  constructor(
    @Inject(ClassificationsService)
    private readonly classifications: ClassificationsService,
    @Inject(StatusesService) private readonly statuses: StatusesService,
  ) {}

  @ApiOperation({ operationId: "ConfigurationController_list" })
  @Get("classifications/:kind")
  list(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("kind") kind: string,
    @Query() q: DefinitionPageDto,
  ) {
    return this.classifications.list(r.userId, p, kind, q);
  }

  @ApiOperation({ operationId: "ConfigurationController_create" })
  @Post("classifications/:kind")
  create(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("kind") kind: string,
    @Body() input: DefinitionDto,
  ) {
    return this.classifications.create(r.userId, p, kind, input);
  }

  @ApiOperation({ operationId: "ConfigurationController_update" })
  @Patch("classifications/:kind/:id")
  update(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("kind") kind: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateDefinitionDto,
  ) {
    return this.classifications.update(r.userId, p, kind, id, input);
  }

  @ApiOperation({ operationId: "ConfigurationController_remove" })
  @Delete("classifications/:kind/:id")
  remove(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("kind") kind: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: RevisionDto,
  ) {
    return this.classifications.remove(
      r.userId,
      p,
      kind,
      id,
      input.expectedRevision,
    );
  }

  @ApiOperation({ operationId: "ConfigurationController_status" })
  @Post("statuses")
  status(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Body() input: StatusDto,
  ) {
    return this.statuses.configure(r.userId, p, input);
  }

  @ApiOperation({ operationId: "ConfigurationController_updateStatus" })
  @Patch("statuses/:id")
  updateStatus(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateStatusDto,
  ) {
    const { expectedRevision, ...changes } = input;
    return this.statuses.configure(r.userId, p, changes, id, expectedRevision);
  }

  @ApiOperation({ operationId: "ConfigurationController_removeStatus" })
  @Delete("statuses/:id")
  removeStatus(
    @Req() r: AuthenticatedRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: RevisionDto,
  ) {
    return this.statuses.remove(r.userId, p, id, input.expectedRevision);
  }
}
