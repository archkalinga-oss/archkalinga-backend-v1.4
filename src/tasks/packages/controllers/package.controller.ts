import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../../users/interfaces/authenticated-request.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import { PackageDto } from '../dtos/package.dto.js';
import { PackagesService } from '../services/packages.service.js';
import { packageLimits } from '../services/package-limits.js';

@Controller('projects/:projectId/task-packages')
@UseGuards(SessionGuard)
export class PackageController {
  constructor(
    @Inject(PackagesService) private readonly service: PackagesService,
  ) {}

  @ApiOperation({ operationId: 'PackageController_create' })
  @Post()
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        files: 25,
        fileSize: 10 * 1024 * 1024,
        fieldSize: 2 * 1024 * 1024,
        fields: 1,
      },
    }),
  )
  async create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: AuthenticatedRequest,
    @Body(
      new ValidationPipe({ validateCustomDecorators: false, transform: false }),
    )
    body: unknown,
    @UploadedFiles()
    files: {
      fieldname: string;
      originalname: string;
      mimetype: string;
      buffer: Buffer;
    }[] = [],
  ) {
    let payload: unknown = body;
    if (request.is('multipart/form-data')) {
      if (
        typeof body !== 'object' ||
        body === null ||
        Array.isArray(body) ||
        !('payload' in body) ||
        typeof body.payload !== 'string' ||
        Object.keys(body).length !== 1
      )
        throw new DomainError('INVALID_PACKAGE_PART', 400);
      if (
        Buffer.byteLength(body.payload) > packageLimits().PACKAGE_MAX_JSON_BYTES
      )
        throw new DomainError('PACKAGE_TOO_LARGE', 413);
      try {
        payload = JSON.parse(body.payload);
      } catch {
        throw new DomainError('INVALID_PACKAGE_JSON', 400);
      }
    }
    if (
      typeof payload !== 'object' ||
      payload === null ||
      Array.isArray(payload)
    )
      throw new DomainError('VALIDATION_FAILED', 400);
    const input = plainToInstance(PackageDto, payload);
    const errors = await validate(input, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    });
    if (errors.length) throw new DomainError('VALIDATION_FAILED', 400);
    return this.service.create(
      projectId,
      request.userId,
      input,
      files.map((file) => ({
        fileKey: file.fieldname,
        name: file.originalname,
        contentType: file.mimetype,
        bytes: file.buffer,
      })),
    );
  }
}
