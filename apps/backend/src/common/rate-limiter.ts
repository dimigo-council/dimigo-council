/**
 * Counts events per key in fixed time windows, in memory. The counts start over
 * when the server restarts and are not shared between instances.
 */
export class RateLimiter {
  private readonly windows = new Map<
    string,
    { count: number; endsAt: number }
  >();
  private nextCleanupAt = 0;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Milliseconds until the key is allowed again, or 0 when it is allowed now. */
  retryAfter(key: string): number {
    const now = Date.now();
    const window = this.windows.get(key);
    if (!window || window.endsAt <= now || window.count < this.limit) return 0;
    return window.endsAt - now;
  }

  /** Counts one event for the key. */
  record(key: string): void {
    const now = Date.now();
    this.deleteEnded(now);
    const window = this.windows.get(key);
    if (window && window.endsAt > now) window.count += 1;
    else this.windows.set(key, { count: 1, endsAt: now + this.windowMs });
  }

  private deleteEnded(now: number): void {
    if (now < this.nextCleanupAt) return;
    this.nextCleanupAt = now + this.windowMs;
    for (const [key, window] of this.windows)
      if (window.endsAt <= now) this.windows.delete(key);
  }
}
