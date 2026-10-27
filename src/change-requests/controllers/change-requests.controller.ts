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
import { SessionGuard } from "../../users/guards/session.guard.js";
import { ChangeRequestsService } from "../services/change-requests.service.js";
import {
  CreateChangeRequestDto,
  ChangeRequestActionDto,
  AddRequestMessageDto,
  EditRequestMessageDto,
  ChangeRequestListDto,
} from "../dtos/change-request.dto.js";

@Controller("projects/:projectId/change-requests")
@UseGuards(SessionGuard)
export class ChangeRequestsController {
  constructor(private readonly requests: ChangeRequestsService) {}

  @ApiOperation({ operationId: "ChangeRequestsController_create" })
  @Post("tasks/:taskId")
  create(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Body() body: CreateChangeRequestDto,
  ) {
    return this.requests.create(request.userId, projectId, taskId, body);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_list" })
  @Get()
  list(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Query() query: ChangeRequestListDto,
  ) {
    return this.requests.list(request.userId, projectId, query);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_read" })
  @Get(":requestId")
  get(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
  ) {
    return this.requests.get(request.userId, projectId, id);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_impactMap" })
  @Get(":requestId/impact-map")
  impactMap(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
  ) {
    return this.requests.impactMap(request.userId, projectId, id);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_command" })
  @Post(":requestId/commands")
  action(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Body() body: ChangeRequestActionDto,
  ) {
    return this.requests.action(request.userId, projectId, id, body);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_messages" })
  @Get(":requestId/messages")
  messages(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Query() query: ChangeRequestListDto,
  ) {
    return this.requests.messages(request.userId, projectId, id, query);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_message" })
  @Post(":requestId/messages")
  message(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Body() body: AddRequestMessageDto,
  ) {
    return this.requests.addMessage(request.userId, projectId, id, body);
  }

  @ApiOperation({ operationId: "ChangeRequestsController_editMessage" })
  @Patch(":requestId/messages/:messageId")
  editMessage(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Param("messageId", ParseUUIDPipe) messageId: string,
    @Body() body: EditRequestMessageDto,
  ) {
    return this.requests.editMessage(
      request.userId,
      projectId,
      id,
      messageId,
      body,
    );
  }
}
