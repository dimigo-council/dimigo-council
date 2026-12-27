import { vi } from 'vitest';
import { Permission } from '#/db/schema/index';
import { RealtimeService } from './realtime.service.ts';

describe('RealtimeService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ends a stream when the access token expires', () => {
    const complete = vi.fn();
    new RealtimeService()
      .stream(
        {
          id: 'council-id',
          name: 'Council',
          grade: 2,
          class: 3,
          permissions: Permission.isStudentCouncil,
        },
        new Date(Date.now() + 60_000),
      )
      .subscribe({ complete });
    vi.advanceTimersByTime(59_000);
    expect(complete).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(complete).toHaveBeenCalledOnce();
  });
});
