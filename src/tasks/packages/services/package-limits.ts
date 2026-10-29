import type { PackageLimits } from '../interfaces/package-limits.js';

function limit(name: string, maximum: number): number {
  const value =
    process.env[name] === undefined ? maximum : Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1 || value > maximum)
    throw new Error(`INVALID_${name}`);
  return value;
}

export function packageLimits(): PackageLimits {
  return {
    PACKAGE_MAX_CHECKLISTS: limit('PACKAGE_MAX_CHECKLISTS', 100),
    PACKAGE_MAX_FILES: limit('PACKAGE_MAX_FILES', 25),
    PACKAGE_MAX_FILE_BYTES: limit('PACKAGE_MAX_FILE_BYTES', 10 * 1024 * 1024),
    PACKAGE_MAX_JSON_BYTES: limit('PACKAGE_MAX_JSON_BYTES', 2 * 1024 * 1024),
  };
}
