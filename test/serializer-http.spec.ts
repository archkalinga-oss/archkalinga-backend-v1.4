import { startHttpTestApplication } from './support/start-http-test-application.js';
import { User } from '../src/users/entities/user.entity.js';
import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { beforeAll, afterAll, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { PublicResponseInterceptor } from '../src/common/serializers/public-response.interceptor.js';
import { ErrorFilter } from '../src/common/http/filters/error-filter.js';
import { DomainError } from '../src/common/errors/domain-error.js';

const id = randomUUID();

let unregisteredCalled = false;

@Controller('serializer-fixture')
class SerializerFixtureController {
  @Get('array')
  @ApiOperation({ operationId: 'WorkController_list' })
  array() {
    return {
      items: [
        {
          id,
          title: 'Visible task',
          revision: 1,
          taskTypeId: null,
          priorityId: null,
          severityId: null,
          stage: 'TODO',
          percent: 0,
          pkid: 55,
          passwordHash: 'secret',
          newlyAddedPrivateField: 'secret',
        },
      ],
      total: 1,
      projectPercent: 0,
      pkid: 1,
      newlyAddedPrivateField: 'secret',
    };
  }

  @Get('nested-users')
  @ApiOperation({ operationId: 'CollaborationController_view' })
  nestedUsers() {
    const user = new User();
    Object.assign(user, {
      id,
      pkid: 66,
      displayName: 'Visible person',
      email: 'private@example.test',
      passwordHash: 'private',
      newlyAddedPrivateField: 'private',
    });
    Object.assign(user, { circularPrivateRelation: user });
    return {
      items: [
        {
          id,
          title: 'Task',
          description: '',
          parent: null,
          assignees: [user],
          reportee: user,
          startDate: null,
          endDate: null,
          rank: 0,
          pkid: 55,
        },
      ],
    };
  }

  @Get('tokens')
  @ApiOperation({ operationId: 'SessionController_refresh' })
  tokens() {
    return {
      accessToken: 'intentional-public-token',
      expiresIn: 900,
      csrfToken: 'intentional-csrf-token',
      pkid: 1,
      passwordHash: 'secret',
      refreshTokenHash: 'secret',
    };
  }

  @Get('error')
  @ApiOperation({ operationId: 'WorkController_list' })
  error() {
    throw new DomainError('VALIDATION_FAILED', 400, {
      issues: [
        {
          path: 'title',
          message: 'Required',
          value: 'secret',
          newlyAddedPrivateField: 'secret',
        },
      ],
      pkid: 1,
      passwordHash: 'secret',
    });
  }

  @Get('offer-decision')
  @ApiOperation({ operationId: 'TaskAssignmentConsentController_decide' })
  offerDecision() {
    const receipt = {
      id,
      taskId: id,
      status: 'ACCEPTED',
      revision: 2,
      decidedAt: new Date(),
      pkid: 9,
      passwordHash: 'private',
    };
    return {
      ...receipt,
      receipt,
      replayed: false,
      current: {
        ...receipt,
        title: 'Offer',
        projectId: id,
        projectName: 'Project',
        workspaceId: id,
        workspaceName: 'Workspace',
        canDecide: false,
        credential: 'private',
      },
    };
  }

  @Get('schedule-absence')
  @ApiOperation({ operationId: 'SchedulingController_item' })
  scheduleAbsence() {
    return {
      status: 'NOT_IN_RUN',
      runId: id,
      calendar: {
        timezone: 'UTC',
        workingWeekdays: [1, 2, 3, 4, 5],
        hoursPerDay: 8,
        dateBasis: 'WORKING_DAYS',
        datesAreInstants: false,
        privateGraph: 'private',
        pkid: 7,
      },
      pkid: 8,
      storageKey: 'private',
    };
  }

  @Get('unregistered') unregistered() {
    return { pkid: 1, passwordHash: 'secret' };
  }
}

@Module({ controllers: [SerializerFixtureController] })
class SerializerFixtureModule {}

let app: INestApplication;

beforeAll(async () => {
  app = await NestFactory.create(SerializerFixtureModule, { logger: false });
  app.useGlobalInterceptors(new PublicResponseInterceptor());
  app.useGlobalFilters(new ErrorFilter());
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
});

it('maps actual plain array envelopes in an HTTP response and strips newly added server fields', async () => {
  const response = await request(app.getHttpServer())
    .get('/serializer-fixture/array')
    .expect(200);
  expect(response.body).toEqual({
    items: [
      {
        id,
        title: 'Visible task',
        revision: 1,
        taskTypeId: null,
        priorityId: null,
        severityId: null,
        stage: 'TODO',
        percent: 0,
      },
    ],
    total: 1,
    projectPercent: 0,
  });
});

it('preserves deliberate authentication tokens and filters actual error response details', async () => {
  await request(app.getHttpServer())
    .get('/serializer-fixture/tokens')
    .expect(200, {
      accessToken: 'intentional-public-token',
      expiresIn: 900,
      csrfToken: 'intentional-csrf-token',
    });
  const response = await request(app.getHttpServer())
    .get('/serializer-fixture/error')
    .expect(400);
  expect(response.body.error.details).toEqual({
    issues: [{ path: 'title', message: 'Required' }],
  });
  expect(JSON.stringify(response.body)).not.toContain('secret');
});

it('fails closed for a new endpoint without an explicit public response contract', async () => {
  const response = await request(app.getHttpServer())
    .get('/serializer-fixture/unregistered')
    .expect(500);
  expect(response.body.error.code).toBe('RESPONSE_SERIALIZER_REQUIRED');
  expect(unregisteredCalled).toBe(false);
  expect(JSON.stringify(response.body)).not.toContain('passwordHash');
});

it('maps actual nested entity relations and relation arrays through endpoint-specific user allowlists', async () => {
  const response = await request(app.getHttpServer())
    .get('/serializer-fixture/nested-users')
    .expect(200);
  expect(response.body).toEqual({
    items: [
      {
        id,
        title: 'Task',
        description: '',
        parent: null,
        assignees: [{ id, displayName: 'Visible person' }],
        reportee: { id, displayName: 'Visible person' },
        startDate: null,
        endDate: null,
        rank: 0,
      },
    ],
  });
  expect(JSON.stringify(response.body)).not.toContain('private');
});

it('maps new nested offer context and schedule absence through their actual HTTP allowlists', async () => {
  const offer = await request(app.getHttpServer())
    .get('/serializer-fixture/offer-decision')
    .expect(200);
  expect(offer.body.current).toMatchObject({
    projectId: id,
    workspaceId: id,
    canDecide: false,
  });
  const absent = await request(app.getHttpServer())
    .get('/serializer-fixture/schedule-absence')
    .expect(200);
  expect(absent.body).toMatchObject({
    status: 'NOT_IN_RUN',
    calendar: { dateBasis: 'WORKING_DAYS' },
  });
  expect(JSON.stringify([offer.body, absent.body])).not.toMatch(
    /pkid|private|credential|passwordHash|storageKey/,
  );
});
