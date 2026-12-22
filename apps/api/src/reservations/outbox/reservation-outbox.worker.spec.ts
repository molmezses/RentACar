import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReservationOutboxEventType } from '../../../generated/prisma/client.js';
import { ReservationOutboxWorker } from './reservation-outbox.worker.js';
import { ReservationOutboxCryptoService } from './reservation-outbox-crypto.service.js';
import type { ReservationOutboxRepository } from './reservation-outbox.repository.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ConfigService } from '@nestjs/config';

const claim = { id: 'outbox-1', claimId: 'claim-1' };
const tenant = { id: 'tenant-1', slug: 'atlas', name: 'Atlas', admin: {
  email: 'admin@example.test', activatedAt: new Date(), emailVerifiedAt: new Date(), disabledAt: null } };
const reservation = { id: 'reservation-1', tenantId: 'tenant-1', tenant,
  customerEmailSnapshot: 'customer@example.test', vehicleMakeSnapshot: 'Toyota',
  vehicleModelSnapshot: 'Corolla', pickupAt: new Date('2027-01-01'), returnAt: new Date('2027-01-03') };
const event = { id: claim.id, claimId: claim.claimId, status: 'PROCESSING',
  lockedUntil: new Date(Date.now() + 100_000), attempts: 1,
  tenantId: 'tenant-1', reservationId: 'reservation-1', reservation,
  eventType: ReservationOutboxEventType.CREATED_CUSTOMER,
  recipientEmail: 'customer@example.test', encryptedPayload: null as string | null };

const repository = { claimNext: vi.fn(), markSent: vi.fn(), markFailed: vi.fn() };
const prisma = { reservationOutbox: { findUnique: vi.fn() } };
const send = vi.fn();
const config = { getOrThrow: vi.fn((key: string) => {
  if (key === 'RESERVATION_OUTBOX_ENCRYPTION_KEY_V1') return '12'.repeat(32);
  if (key === 'RESERVATION_PUBLIC_BASE_URL') return 'https://public.example.test';
  if (key === 'RESERVATION_ADMIN_BASE_URL') return 'https://admin.example.test';
  throw new Error('unexpected config');
}) };
const crypto = new ReservationOutboxCryptoService(config as unknown as ConfigService);
const worker = new ReservationOutboxWorker(
  repository as unknown as ReservationOutboxRepository,
  prisma as unknown as PrismaService,
  crypto,
  config as unknown as ConfigService,
  { send },
);

describe('ReservationOutboxWorker', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    repository.claimNext.mockResolvedValue(claim);
    repository.markSent.mockResolvedValue(true);
    repository.markFailed.mockResolvedValue(true);
    prisma.reservationOutbox.findUnique.mockResolvedValue({ ...event,
      encryptedPayload: crypto.encrypt('CODE-123', 'tenant-1', 'reservation-1') });
    send.mockResolvedValue(undefined);
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'RESERVATION_OUTBOX_ENCRYPTION_KEY_V1') return '12'.repeat(32);
      if (key === 'RESERVATION_PUBLIC_BASE_URL') return 'https://public.example.test';
      if (key === 'RESERVATION_ADMIN_BASE_URL') return 'https://admin.example.test';
      throw new Error('unexpected config');
    });
  });

  it('does not send when there is no claim', async () => {
    repository.claimNext.mockResolvedValue(null);
    expect(await worker.processOne()).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends customer code only in message body, never in URL', async () => {
    expect(await worker.processOne()).toBe(true);
    const message = send.mock.calls[0][0] as { text: string; recipientEmail: string };
    expect(message.recipientEmail).toBe('customer@example.test');
    expect(message.text).toContain('CODE-123');
    expect(message.text).toContain('https://public.example.test/book/atlas/track');
    expect(message.text).not.toContain('?code=');
    expect(repository.markSent).toHaveBeenCalledOnce();
  });

  it('rejects cross-tenant recipient mismatch', async () => {
    prisma.reservationOutbox.findUnique.mockResolvedValue({ ...event,
      recipientEmail: 'attacker@example.test' });
    await worker.processOne();
    expect(send).not.toHaveBeenCalled();
    expect(repository.markFailed).toHaveBeenCalledWith(
      claim.id, claim.claimId, expect.any(Date), null, 'RECIPIENT_MISMATCH');
  });

  it('marks tampered ciphertext terminally failed', async () => {
    prisma.reservationOutbox.findUnique.mockResolvedValue({ ...event,
      encryptedPayload: crypto.encrypt('CODE-123', 'tenant-2', 'reservation-1') });
    await worker.processOne();
    expect(send).not.toHaveBeenCalled();
    expect(repository.markFailed).toHaveBeenCalledWith(
      claim.id, claim.claimId, expect.any(Date), null, 'DECRYPTION_FAILED');
  });

  it('retries SMTP failure with bounded backoff', async () => {
    send.mockRejectedValue(new Error('SMTP rejected'));
    await worker.processOne();
    expect(repository.markSent).not.toHaveBeenCalled();
    expect(repository.markFailed).toHaveBeenCalledWith(
      claim.id, claim.claimId, expect.any(Date), expect.any(Date), 'EMAIL_SEND_FAILED');
  });

  it('does not mark SMTP as failed when DB markSent throws', async () => {
    repository.markSent.mockRejectedValue(new Error('DB down'));
    await expect(worker.processOne()).rejects.toThrow('RESERVATION_OUTBOX_WORKER_DB_ERROR');
    expect(send).toHaveBeenCalledOnce();
    expect(repository.markFailed).not.toHaveBeenCalled();
  });

  it.each([
    ReservationOutboxEventType.CREATED_TENANT,
    ReservationOutboxEventType.CONFIRMED_CUSTOMER,
    ReservationOutboxEventType.REJECTED_CUSTOMER,
    ReservationOutboxEventType.CANCELLED_CUSTOMER,
  ])('handles %s event', async (eventType) => {
    prisma.reservationOutbox.findUnique.mockResolvedValue({ ...event, eventType,
      recipientEmail: eventType === ReservationOutboxEventType.CREATED_TENANT
        ? 'admin@example.test' : 'customer@example.test', encryptedPayload: null });
    await worker.processOne();
    expect(send).toHaveBeenCalledOnce();
    expect(repository.markSent).toHaveBeenCalledOnce();
  });
});
