import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Server } from 'node:http';
import request from 'supertest';
import { expect, it } from 'vitest';
import { startHttpTestApplication } from './support/start-http-test-application.js';

let receivedRequests = 0;

@Controller('listener-probe')
class ListenerProbeController {
  @Get()
  readProbe() {
    receivedRequests++;
    return { marker: 'owned-test-listener' };
  }
}

@Module({ controllers: [ListenerProbeController] })
class ListenerProbeModule {}

it('keeps sequential and concurrent HTTP requests on one owned IPv4 test listener', async () => {
  const application = await NestFactory.create(ListenerProbeModule, {
    logger: false,
  });
  const server: Server = application.getHttpServer();
  receivedRequests = 0;
  try {
    await startHttpTestApplication(application);
    const address = server.address();
    expect(address).toMatchObject({ address: '127.0.0.1', family: 'IPv4' });
    expect(server.listening).toBe(true);
    await request(server)
      .get('/listener-probe')
      .expect(200, { marker: 'owned-test-listener' });
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => request(server).get('/listener-probe')),
    );
    for (const response of responses) {
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ marker: 'owned-test-listener' });
    }
    expect(receivedRequests).toBe(21);
    expect(server.address()).toEqual(address);
    expect(server.listening).toBe(true);
    await request(server).get('/missing-route').expect(404);
    expect(server.address()).toEqual(address);
  } finally {
    await application.close();
  }
  expect(server.listening).toBe(false);
});
