import { randomUUID } from 'node:crypto';
import type { LiveEvent } from '../interfaces/live-event.js';
import { catchError, exhaustMap, Observable, of, takeWhile, timer } from 'rxjs';
import { DomainError } from '../../common/errors/domain-error.js';

/** Bounded reconciliation intentionally carries no resource identifiers or audit payloads. */
export function liveEvents(
  snapshot: () => Promise<string>,
  intervalMs = 3000,
): Observable<LiveEvent> {
  const streamId = randomUUID();
  let sequence = 0;
  let previous: string | undefined;
  return timer(0, intervalMs).pipe(
    exhaustMap(async (): Promise<LiveEvent> => {
      const current = await snapshot();
      if (current === previous) return { comment: 'heartbeat' };
      previous = current;
      const id = `${streamId}:${++sequence}`;
      return {
        id,
        type: 'refresh',
        data: {
          version: 1,
          eventId: id,
          kind: 'RECONCILE',
          scope: 'AUTHORIZED_VIEWS_AND_INBOX',
          clearUnauthorizedViews: true,
          refetchOnReconnect: true,
        },
      };
    }),
    catchError((error: unknown) => {
      const revoked = error instanceof DomainError && error.status === 401;
      const id = `${streamId}:${++sequence}`;
      return of({
        id,
        type: revoked ? 'session-ended' : 'stream-reset',
        data: {
          version: 1,
          eventId: id,
          kind: revoked ? 'SESSION_ENDED' : 'RECONNECT_REQUIRED',
          scope: 'ALL_CACHED_VIEWS',
          clear: true,
        },
      });
    }),
    takeWhile((event) => event.type !== 'session-ended', true),
  );
}
