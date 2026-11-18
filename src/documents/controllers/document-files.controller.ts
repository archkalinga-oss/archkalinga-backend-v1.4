import { UploadDocumentDto } from '../dtos/document.dto.js';
import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { SessionGuard } from '../../users/guards/session.guard.js';
import { DocumentsService } from '../services/documents.service.js';
import { DomainError } from '../../common/errors/domain-error.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class DocumentFilesController {
  constructor(private readonly documents: DocumentsService) {}

  @ApiOperation({ operationId: 'DocumentsController_upload' })
  @Post('documents/:id/files')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  upload(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: UploadDocumentDto,
    @UploadedFile()
    file:
      { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    if (!file) throw new DomainError('FILE_REQUIRED', 400);
    return this.documents.upload(
      projectId,
      id,
      request.userId,
      {
        bytes: file.buffer,
        name: file.originalname,
        contentType: file.mimetype,
      },
      input.idempotencyKey,
    );
  }

  @ApiOperation({ operationId: 'DocumentsController_content' })
  @Get('attachments/:id/content')
  async content(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Res() response: Response,
  ) {
    const { attachment, body } = await this.documents.content(
      projectId,
      id,
      request.userId,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
    );
    return response.contentType(attachment.contentType).send(body);
  }

  @ApiOperation({ operationId: 'DocumentsController_tombstone' })
  @Delete('attachments/:id')
  tombstone(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
  ) {
    return this.documents.tombstone(projectId, id, request.userId);
  }
}
