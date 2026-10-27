import { ApiOperation } from "@nestjs/swagger";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import type { Request, Response } from "express";
import { SessionGuard } from "../../users/guards/session.guard.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { ChangeRequestFilesService } from "../services/change-request-files.service.js";
import {
  AddRequestMessageDto,
  UploadRequestFileDto,
} from "../dtos/change-request.dto.js";

@Controller("projects/:projectId/change-requests")
@UseGuards(SessionGuard)
export class ChangeRequestFilesController {
  constructor(private readonly files: ChangeRequestFilesService) {}

  @ApiOperation({ operationId: "ChangeRequestFilesController_upload" })
  @Post(":requestId/files")
  upload(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Body() body: UploadRequestFileDto,
  ) {
    return this.files.upload(
      projectId,
      id,
      request.userId,
      {
        body: body.body,
        idempotencyKey: body.idempotencyKey,
        expectedRevision: body.expectedRevision,
      },
      {
        bytes: Buffer.from(body.bytesBase64, "base64"),
        name: body.fileName,
        contentType: body.contentType,
      },
    );
  }

  @ApiOperation({ operationId: "ChangeRequestFilesController_multipart" })
  @Post(":requestId/files/multipart")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 1 },
    }),
  )
  async multipart(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("requestId", ParseUUIDPipe) id: string,
    @Body() body: { payload?: unknown },
    @UploadedFile()
    file:
      { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    if (!file || typeof body.payload !== "string")
      throw new DomainError("INVALID_MULTIPART_PAYLOAD", 400);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body.payload);
    } catch {
      throw new DomainError("INVALID_MULTIPART_PAYLOAD", 400);
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      throw new DomainError("INVALID_MULTIPART_PAYLOAD", 400);
    const input = plainToInstance(AddRequestMessageDto, parsed);
    if (
      (await validate(input, { whitelist: true, forbidNonWhitelisted: true }))
        .length
    )
      throw new DomainError("INVALID_MULTIPART_PAYLOAD", 400);
    return this.files.upload(projectId, id, request.userId, input, {
      bytes: file.buffer,
      name: file.originalname,
      contentType: file.mimetype,
    });
  }

  @ApiOperation({ operationId: "ChangeRequestFilesController_content" })
  @Get("files/:attachmentId/content")
  async content(
    @Req() request: Request & { userId: string },
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("attachmentId", ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const { attachment, body } = await this.files.content(
      projectId,
      id,
      request.userId,
    );
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
    );
    response.setHeader("X-Content-Type-Options", "nosniff");
    return response.contentType(attachment.contentType).send(body);
  }
}
