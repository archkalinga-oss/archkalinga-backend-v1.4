import { startHttpTestApplication } from './support/start-http-test-application.js';
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

beforeAll(async () => {
  database = await isolatedDatabase();
  process.env.DATABASE_URL = database.container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Compile the application before Swagger tests');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
  await database?.close();
});

it('serves the generated contract with current groups, inherited requests, nested wizard inputs and authentication', async () => {
  const response = await request(app.getHttpServer())
    .get('/api/docs-json')
    .expect(200);
  const exported: unknown = JSON.parse(
    readFileSync(new URL('../docs/openapi.json', import.meta.url), 'utf8'),
  );
  expect(response.body).toEqual(exported);
  expect(response.body.tags).toContainEqual({ name: 'Tasks' });
  expect(response.body.tags).toContainEqual({ name: 'Users' });
  const schemas = response.body.components.schemas;
  expect(schemas.RequestSignupDto.properties.password.minLength).toBe(12);
  expect(schemas.RequestSignupDto.required).toContain('email');
  expect(
    schemas.RequestTaskSubmissionDetailsDto.properties.earliestStartDate
      .anyOf[0].format,
  ).toBe('date');
  expect(schemas.RequestTaskSubmissionDto.properties.task.$ref).toBe(
    '#/components/schemas/RequestTaskSubmissionDetailsDto',
  );
  expect(
    schemas.RequestTaskSubmissionChecklistDto.properties.deliverables.items
      .$ref,
  ).toBe('#/components/schemas/RequestTaskDocumentDefinitionDto');
  expect(
    response.body.paths['/identity/sessions'].get.parameters.find(
      (parameter: { name: string }) => parameter.name === 'limit',
    ).schema.default,
  ).toBe(100);
  const wizard =
    response.body.paths['/projects/{projectId}/task-submissions'].post;
  const editWizard =
    response.body.paths['/projects/{projectId}/task-submissions/{taskId}']
      .patch;
  const formRead =
    response.body.paths['/projects/{projectId}/task-submissions/{taskId}'].get;
  expect(formRead.operationId).toBe('TaskEditWizardController_getTaskForm');
  expect(formRead).not.toHaveProperty('requestBody');
  expect(schemas.RequestEditTaskSubmissionDto.properties.branchFrom.$ref).toBe(
    '#/components/schemas/RequestTaskBranchInputDto',
  );
  expect(
    response.body.paths['/projects/{projectId}/checklist/{id}/branch'].post
      .requestBody.content['application/json'].schema.$ref,
  ).toBe('#/components/schemas/RequestTaskSubmissionDto');
  expect(editWizard.requestBody.content['application/json'].schema.$ref).toBe(
    '#/components/schemas/RequestEditTaskSubmissionDto',
  );
  expect(schemas.RequestEditTaskSubmissionDto.required).toEqual([
    'idempotencyKey',
    'expectedRevision',
  ]);
  expect(
    schemas.RequestTaskSubmissionDetailsDto.properties.reporteeMembershipId
      .format,
  ).toBe('uuid');
  expect(
    schemas.RequestEditTaskDetailsDto.properties.description,
  ).not.toHaveProperty('default');
  expect(wizard.security).toEqual([{ bearerAuth: [] }]);
  expect(wizard.requestBody.content['application/json'].schema.$ref).toBe(
    '#/components/schemas/RequestTaskSubmissionDto',
  );
  expect(
    wizard.requestBody.content['multipart/form-data'].schema.properties.payload
      .contentSchema,
  ).toEqual(wizard.requestBody.content['application/json'].schema);
  expect(
    response.body.paths['/identity/accounts/signup'].post.security,
  ).toEqual([]);
  expect(
    response.body.paths['/identity/sessions/refresh'].post.security,
  ).toEqual([{ refreshCookie: [], csrfCookie: [] }]);
  expect(schemas.RequestTaskSubmissionDetailsDto.properties).not.toHaveProperty(
    'pkid',
  );
});

it('uses the documented inherited signup constraints in actual compiled HTTP validation', async () => {
  await request(app.getHttpServer())
    .post('/identity/accounts/signup')
    .send({
      email: 'invalid',
      password: 'short',
      displayName: 'Swagger fixture',
    })
    .expect(400);
  await request(app.getHttpServer())
    .post('/identity/accounts/signup')
    .send({
      email: 'swagger@example.test',
      password: 'valid-password-123',
      displayName: 'Swagger fixture',
      pkid: 1,
    })
    .expect(400);
});
