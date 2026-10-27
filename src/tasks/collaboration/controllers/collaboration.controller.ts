import { ApiOperation } from "@nestjs/swagger";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { SessionGuard } from "../../../users/guards/session.guard.js";
import { DomainError } from "../../../common/errors/domain-error.js";
import { CollaborationService } from "../services/collaboration.service.js";
import {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
  ProjectViewDto,
  TaskSearchDto,
  CollaborationPageDto,
} from "../dtos/collaboration.dto.js";

@Controller("projects/:projectId")
@UseGuards(SessionGuard)
export class CollaborationController {
  constructor(private readonly service: CollaborationService) {}

  @ApiOperation({ operationId: "CollaborationController_view" })
  @Get("views/:kind")
  view(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("kind") kind: string,
    @Req() request: Request & { userId: string },
    @Query() query: ProjectViewDto,
  ) {
    if (kind !== "tree" && kind !== "board")
      throw new DomainError("NOT_FOUND", 404);
    return this.service.view(projectId, request.userId, kind, query);
  }

  @ApiOperation({ operationId: "CollaborationController_search" })
  @Get("search")
  search(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
    @Query() query: TaskSearchDto,
  ) {
    return this.service.search(projectId, request.userId, query);
  }

  @ApiOperation({ operationId: "CollaborationController_dependencies" })
  @Get("dependencies")
  dependencies(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
  ) {
    return this.service.dependencies(projectId, request.userId);
  }

  @ApiOperation({ operationId: "CollaborationController_activity" })
  @Get("activity")
  activity(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
    @Query() query: CollaborationPageDto,
  ) {
    return this.service.activity(projectId, request.userId, query);
  }

  @ApiOperation({ operationId: "CollaborationController_comments" })
  @Get("tasks/:taskId/comments")
  comments(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Query() query: CollaborationPageDto,
  ) {
    return this.service.comments(projectId, taskId, request.userId, query);
  }

  @ApiOperation({ operationId: "CollaborationController_comment" })
  @Post("tasks/:taskId/comments")
  addComment(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Body() input: AddTaskCommentDto,
  ) {
    return this.service.addComment(projectId, taskId, request.userId, input);
  }

  @ApiOperation({ operationId: "CollaborationController_edit" })
  @Patch("tasks/:taskId/comments/:id")
  editComment(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: UpdateTaskCommentDto,
  ) {
    return this.service.editComment(
      projectId,
      taskId,
      id,
      request.userId,
      input,
    );
  }
}
