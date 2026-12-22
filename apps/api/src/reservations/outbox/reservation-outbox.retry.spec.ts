import { describe, expect, it } from 'vitest';
import { nextOutboxAttempt } from './reservation-outbox.retry.js';

describe('H4 retry policy', () => {
  it('uses exponential delay', () => {
    const now = new Date('2027-01-01T00:00:00Z');
    expect(nextOutboxAttempt(1, now)?.getTime()).toBe(now.getTime() + 60_000);
    expect(nextOutboxAttempt(2, now)?.getTime()).toBe(now.getTime() + 120_000);
    expect(nextOutboxAttempt(4, now)?.getTime()).toBe(now.getTime() + 480_000);
    expect(nextOutboxAttempt(5, now)).toBeNull();
  });
});
