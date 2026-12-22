export const MAX_OUTBOX_ATTEMPTS = 5;
export const OUTBOX_LEASE_MS = 120_000;
export const OUTBOX_POLL_INTERVAL_MS = 10_000;
export const OUTBOX_REDACTION_AFTER_DAYS = 30;

export function nextOutboxAttempt(attempts: number, now: Date): Date | null {
  if (!Number.isInteger(attempts) || attempts < 1) throw new Error('Invalid attempts.');
  if (attempts >= MAX_OUTBOX_ATTEMPTS) return null;
  const delay = Math.min(60_000 * 2 ** (attempts - 1), 15 * 60_000);
  return new Date(now.getTime() + delay);
}
