import { cp } from 'node:fs/promises';

await cp('src/database/migrations/sql', 'dist/database/migrations/sql', {
  recursive: true,
});

await cp('src/common/http/contracts', 'dist/common/http/contracts', {
  recursive: true,
});
