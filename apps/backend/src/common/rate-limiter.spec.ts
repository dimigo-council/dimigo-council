import { vi } from 'vitest';
import { RateLimiter } from './rate-limiter.ts';

describe('RateLimiter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('limits each key on its own until the window ends', () => {
    const limiter = new RateLimiter(2, 1000);
    limiter.record('a');
    expect(limiter.retryAfter('a')).toBe(0);
    vi.advanceTimersByTime(400);
    limiter.record('a');
    expect(limiter.retryAfter('a')).toBe(600);
    expect(limiter.retryAfter('b')).toBe(0);
    vi.advanceTimersByTime(600);
    expect(limiter.retryAfter('a')).toBe(0);
    limiter.record('a');
    expect(limiter.retryAfter('a')).toBe(0);
  });

  it('forgets keys whose window ended', () => {
    const limiter = new RateLimiter(1, 1000);
    limiter.record('a');
    vi.advanceTimersByTime(1000);
    limiter.record('b');
    expect([...limiter['windows'].keys()]).toEqual(['b']);
  });
});
