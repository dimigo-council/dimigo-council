import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { filter, map, merge, Subject, takeUntil, timer } from 'rxjs';
import type { Observable } from 'rxjs';
import { isCouncil, type Viewer } from '#/common/viewer';

/** Tells a screen what to load again. Events carry ids only, never content. */
export type RealtimeEvent =
  | { type: 'chat.message'; roomId: number; messageId: number }
  | { type: 'chat.room'; roomId: number }
  | { type: 'survey.results'; surveyId: number };

/** User ids, or everyone who may use the council's features. */
type Audience = readonly string[] | 'council';

const HEARTBEAT_MS = 25_000;
/** Streams end with the access token's lifetime, so clients reconnect with a new token. */
const STREAM_LIFETIME_MS = 15 * 60 * 1000;

/** Pushes events to the streams open on this server process. */
@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly events = new Subject<{
    audience: Audience;
    event: RealtimeEvent;
  }>();
  private readonly disconnects = new Subject<string>();
  private readonly shutdown = new Subject<void>();

  /** Call after the change is committed, so a client that reloads finds it. */
  publish(audience: Audience, event: RealtimeEvent): void {
    this.events.next({ audience, event });
  }

  /** Closes a user's streams, for example when their 학생회 권한 is revoked. */
  disconnect(userId: string): void {
    this.disconnects.next(userId);
  }

  stream(viewer: Viewer): Observable<{ data: object }> {
    return merge(
      this.events.pipe(
        filter(({ audience }) =>
          audience === 'council'
            ? isCouncil(viewer)
            : audience.includes(viewer.id),
        ),
        map(({ event }) => ({ data: event })),
      ),
      timer(0, HEARTBEAT_MS).pipe(map(() => ({ data: { type: 'ping' } }))),
    ).pipe(
      takeUntil(
        merge(
          this.shutdown,
          timer(STREAM_LIFETIME_MS),
          this.disconnects.pipe(filter((userId) => userId === viewer.id)),
        ),
      ),
    );
  }

  onModuleDestroy(): void {
    this.shutdown.next();
  }
}
