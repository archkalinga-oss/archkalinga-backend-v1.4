import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const environment = {
  ...process.env,
  DOTENV_CONFIG_PATH: '/dev/null',
  SECRET_KEY: '',
};

describe('compiled application startup', () => {
  for (const entry of ['dist/main', 'dist/main.js']) {
    it(`enters bootstrap when launched as ${entry}`, () => {
      const result = spawnSync(process.execPath, [entry], {
        env: environment,
        encoding: 'utf8',
        timeout: 10000,
      });
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('SECRET_KEY_REQUIRED');
    });
  }

  it('allows importing the application factory without bootstrapping', () => {
    const result = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', 'await import("./dist/main.js")'],
      { env: environment, encoding: 'utf8', timeout: 10000 },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
  });
});
