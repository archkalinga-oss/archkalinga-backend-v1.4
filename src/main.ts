import { registerRequestBodyParsers } from './common/http/request-body-parsers.js';
import { readTaskSubmissionLimits } from './tasks/services/shared/read-task-submission-limits.js';
import { PublicResponseInterceptor } from './common/serializers/public-response.interceptor.js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { readEnvironment } from './configuration/environment.js';
import { DomainError } from './common/errors/domain-error.js';
import { validationIssues } from './common/http/validation-errors.js';
import { ErrorFilter } from './common/http/filters/error-filter.js';

export async function createApplication(): Promise<NestExpressApplication> {
  const config = readEnvironment();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.set('trust proxy', config.trustedProxyAddresses);
  app.use(helmet());
  app.use(cookieParser());
  registerRequestBodyParsers(
    app,
    readTaskSubmissionLimits().TASK_SUBMISSION_MAX_JSON_BYTES,
  );
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.locals.requestId = randomUUID();
    next();
  });
  app.enableCors({
    origin: config.webOrigins,
    credentials: true,
    exposedHeaders: ['Retry-After'],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      exceptionFactory: (errors) =>
        new DomainError('VALIDATION_FAILED', 400, {
          issues: validationIssues(errors),
        }),
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalInterceptors(new PublicResponseInterceptor());
  app.useGlobalFilters(new ErrorFilter());
  const contract: unknown = JSON.parse(
    readFileSync(
      new URL('./common/http/contracts/openapi.json', import.meta.url),
      'utf8',
    ),
  );
  SwaggerModule.setup('api/docs', app, contract as OpenAPIObject);
  app.enableShutdownHooks();
  return app;
}

if (
  process.argv[1] &&
  import.meta.url ===
    pathToFileURL(createRequire(import.meta.url).resolve(process.argv[1])).href
) {
  const config = readEnvironment();
  const app = await createApplication();
  await app.listen(config.port, config.host);
}
