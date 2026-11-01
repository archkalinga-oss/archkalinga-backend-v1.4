import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { expect, it } from 'vitest';
import { SignupDto, ProfileDto } from '../src/users/dtos/account.dto.js';
import {
  CreateWorkspaceDto,
  MemberDto,
  RoleDto,
  PageDto,
} from '../src/workspaces/dtos/workspace.dto.js';
import { UpdateDefinitionDto } from '../src/projects/dtos/configuration.dto.js';

async function errors<T extends object>(type: new () => T, input: unknown) {
  return validate(plainToInstance(type, input), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

it('normalizes email/display names and rejects blank or extra identity fields', async () => {
  const input = plainToInstance(SignupDto, {
    email: ' Person@Example.test ',
    password: 'long-enough-password',
    displayName: ' Person ',
  });
  expect(await validate(input)).toEqual([]);
  expect(
    await errors(SignupDto, {
      email: 'person at example.test',
      password: 'long-enough-password',
      displayName: 'Person',
    }),
  ).not.toEqual([]);
  expect(input.email).toBe('person@example.test');
  expect(input.displayName).toBe('Person');
  expect(
    await errors(SignupDto, {
      email: 'valid@example.test',
      password: 'short',
      displayName: ' ',
    }),
  ).not.toEqual([]);
  expect(
    await errors(SignupDto, {
      email: 'valid@example.test',
      password: 'long-enough-password',
      displayName: 'Person',
      admin: true,
    }),
  ).not.toEqual([]);
});

it('preserves optional versus nullable distinctions and rejects string booleans', async () => {
  expect(await errors(ProfileDto, { bio: null })).toEqual([]);
  expect(await errors(ProfileDto, { displayName: null })).not.toEqual([]);
  expect(
    await errors(CreateWorkspaceDto, {
      name: 'Workspace',
      discoveryEnabled: null,
    }),
  ).not.toEqual([]);
  expect(
    await errors(CreateWorkspaceDto, {
      name: 'Workspace',
      discoveryEnabled: 'false',
    }),
  ).not.toEqual([]);
  expect(
    await errors(MemberDto, { expectedRevision: 1, roleId: null }),
  ).not.toEqual([]);
  expect(
    await errors(UpdateDefinitionDto, { expectedRevision: 1, name: null }),
  ).not.toEqual([]);
});

it('rejects administrative wildcard permission creation and validates explicit list limits', async () => {
  expect(
    await errors(RoleDto, { name: 'Owner imitation', permissions: ['*'] }),
  ).not.toEqual([]);
  expect(
    await errors(RoleDto, {
      name: 'Role',
      permissions: ['tasks.create', 'tasks.create'],
    }),
  ).not.toEqual([]);
  expect(await errors(PageDto, { limit: '0' })).not.toEqual([]);
  expect(await errors(PageDto, { limit: '101' })).not.toEqual([]);
  const query = plainToInstance(PageDto, { limit: '10', offset: '20' });
  expect(await validate(query)).toEqual([]);
  expect(query.limit).toBe(10);
  expect(query.offset).toBe(20);
});
