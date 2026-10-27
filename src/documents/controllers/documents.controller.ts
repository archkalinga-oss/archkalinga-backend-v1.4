import { ApiOperation } from "@nestjs/swagger";
import {
  Body,
  Controller,
  Delete,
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
import { SessionGuard } from "../../users/guards/session.guard.js";
import { DocumentsService } from "../services/documents.service.js";
import {
  DefineDocumentDto,
  ReviseDocumentDto,
  ReferenceDocumentDto,
  DocumentRevisionDto,
  DocumentListDto,
} from "../dtos/document.dto.js";

@Controller("projects/:projectId")
@UseGuards(SessionGuard)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @ApiOperation({ operationId: "DocumentsController_define" })
  @Post("tasks/:taskId/documents")
  define(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Body() input: DefineDocumentDto,
  ) {
    return this.documents.define(projectId, taskId, request.userId, input);
  }

  @ApiOperation({ operationId: "DocumentsController_revise" })
  @Patch("documents/:id")
  revise(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: ReviseDocumentDto,
  ) {
    return this.documents.revise(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: "DocumentsController_list" })
  @Get("tasks/:taskId/documents")
  list(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Query() input: DocumentListDto,
  ) {
    return this.documents.list(projectId, taskId, request.userId, input);
  }

  @ApiOperation({ operationId: "DocumentsController_history" })
  @Get("documents/:id")
  history(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Query() input: DocumentListDto,
  ) {
    return this.documents.history(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: "DocumentsController_reference" })
  @Post("documents/:id/references")
  reference(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: ReferenceDocumentDto,
  ) {
    return this.documents.reference(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: "DocumentsController_deleteDefinition" })
  @Delete("documents/:id")
  remove(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: DocumentRevisionDto,
  ) {
    return this.documents.deleteDefinition(
      projectId,
      id,
      request.userId,
      input.expectedRevision,
    );
  }
}
