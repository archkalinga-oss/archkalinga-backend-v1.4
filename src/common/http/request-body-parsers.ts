import type { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';

/** Keep large JSON inputs scoped to the endpoints that explicitly support them. */
export function registerRequestBodyParsers(
  app: NestExpressApplication,
  taskSubmissionBytes: number,
): void {
  app.use(
    [
      '/projects/:projectId/task-submissions',
      '/projects/:projectId/checklist/:id/branch',
    ],
    json({ limit: taskSubmissionBytes }),
  );
  // The existing base64 upload DTO allows 14,000,000 characters plus metadata.
  app.use(
    '/projects/:projectId/change-requests/:requestId/files',
    json({ limit: 14 * 1024 * 1024 }),
  );
  app.use(json({ limit: 100 * 1024 }));
  app.use(urlencoded({ extended: true, limit: 100 * 1024 }));
}
