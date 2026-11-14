import type { INestApplication } from '@nestjs/common';

/** Keep the test listener's address family aligned with Supertest's IPv4 client. */
export async function startHttpTestApplication(
  application: INestApplication,
): Promise<void> {
  await application.listen(0, '127.0.0.1');
}
