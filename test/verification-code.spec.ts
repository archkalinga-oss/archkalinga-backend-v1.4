import 'reflect-metadata';
import { expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  SecurityTokenDto,
  ResetPasswordDto,
} from '../src/users/dtos/account.dto.js';
import {
  newVerificationCode,
  newSecret,
} from '../src/users/services/token-crypto.js';

it('generates six digit verification codes without shortening session secrets', () => {
  for (let index = 0; index < 100; index++)
    expect(newVerificationCode()).toMatch(/^[0-9]{6}$/);
  expect(newSecret()).toHaveLength(43);
});

it('requires an email and exactly six digits as a string for account codes', async () => {
  for (const type of [SecurityTokenDto, ResetPasswordDto]) {
    const input = {
      email: 'Person@Example.test',
      token: '123456',
      password: 'long-enough-password',
    };
    expect(await validate(plainToInstance(type, input))).toEqual([]);
    for (const token of [
      123456,
      '12345',
      '1234567',
      'abcdef',
      ' 123456',
      '123456\n',
    ]) {
      expect(
        await validate(plainToInstance(type, { ...input, token })),
      ).not.toEqual([]);
    }
    expect(
      await validate(plainToInstance(type, { ...input, email: undefined })),
    ).not.toEqual([]);
  }
});
