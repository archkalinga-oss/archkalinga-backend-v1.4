import { Readable } from 'node:stream';
import { vi } from 'vitest';
import type { Storage } from '../../src/common/storage/storage.js';

/** Intercept the compiled provider class before app startup; never contact S3. */
export async function mockCompiledStorage() {
  const target = '../../dist/common/storage/storage.js';
  const loaded: unknown = await import(target);
  if (
    !loaded ||
    typeof loaded !== 'object' ||
    !('Storage' in loaded) ||
    typeof loaded.Storage !== 'function'
  )
    throw new Error('BUILD_STORAGE_REQUIRED');
  const storage = loaded.Storage as typeof Storage;
  const objects = new Map<string, Buffer>();
  const put = vi
    .spyOn(storage.prototype, 'put')
    .mockImplementation(async (key, bytes) => {
      objects.set(key, Buffer.from(bytes));
    });
  const remove = vi
    .spyOn(storage.prototype, 'remove')
    .mockImplementation(async (key) => {
      objects.delete(key);
    });
  const get = vi
    .spyOn(storage.prototype, 'get')
    .mockImplementation(async (key) => {
      const bytes = objects.get(key);
      if (!bytes) throw new Error('TEST_OBJECT_UNAVAILABLE');
      return {
        $metadata: {},
        Body: Object.assign(Readable.from([bytes]), {
          transformToByteArray: async () => new Uint8Array(bytes),
          transformToString: async () => bytes.toString(),
          transformToWebStream: () =>
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(bytes));
                controller.close();
              },
            }),
        }),
      };
    });
  return {
    objects,
    restore: () => {
      put.mockRestore();
      remove.mockRestore();
      get.mockRestore();
    },
  };
}
