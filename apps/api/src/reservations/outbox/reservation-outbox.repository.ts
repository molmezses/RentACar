import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAX_OUTBOX_ATTEMPTS, OUTBOX_REDACTION_AFTER_DAYS } from './reservation-outbox.retry.js';

export interface ClaimedOutbox { id: string; claimId: string }

@Injectable()
export class ReservationOutboxRepository {
  constructor(private readonly prisma: PrismaService) {}

  async claimNext(now: Date, leaseMs: number): Promise<ClaimedOutbox | null> {
    if (!Number.isSafeInteger(leaseMs) || leaseMs <= 0) throw new Error('Invalid lease.');
    const claimId = randomUUID();
    const lockedUntil = new Date(now.getTime() + leaseMs);
    const claimed = await this.prisma.$queryRaw<ClaimedOutbox[]>(Prisma.sql`
      WITH candidate AS (
        SELECT id FROM "ReservationOutbox"
        WHERE "attempts" < ${MAX_OUTBOX_ATTEMPTS}
          AND (
            ("status" = 'PENDING' AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= ${now}))
            OR ("status" = 'FAILED' AND "nextAttemptAt" IS NOT NULL AND "nextAttemptAt" <= ${now})
            OR ("status" = 'PROCESSING' AND "lockedUntil" IS NOT NULL AND "lockedUntil" <= ${now})
          )
        ORDER BY "createdAt", id
        FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE "ReservationOutbox"
      SET "status" = 'PROCESSING', "claimId" = ${claimId},
          "lockedUntil" = ${lockedUntil}, "nextAttemptAt" = NULL,
          "attempts" = "attempts" + 1, "updatedAt" = ${now}
      WHERE id IN (SELECT id FROM candidate)
      RETURNING id, "claimId"
    `);
    return claimed[0] ?? null;
  }

  async markSent(id: string, claimId: string, now: Date): Promise<boolean> {
    const result = await this.prisma.reservationOutbox.updateMany({
      where: { id, claimId, status: 'PROCESSING', lockedUntil: { gt: now } },
      data: { status: 'SENT', sentAt: now, claimId: null, lockedUntil: null,
        nextAttemptAt: null, lastErrorCode: null, encryptedPayload: null },
    });
    return result.count === 1;
  }

  async markFailed(id: string, claimId: string, now: Date,
    nextAttemptAt: Date | null, errorCode: string): Promise<boolean> {
    const result = await this.prisma.reservationOutbox.updateMany({
      where: { id, claimId, status: 'PROCESSING', lockedUntil: { gt: now } },
      data: { status: 'FAILED', claimId: null, lockedUntil: null,
        nextAttemptAt, lastErrorCode: errorCode,
        ...(nextAttemptAt === null ? { encryptedPayload: null } : {}) },
    });
    return result.count === 1;
  }

  async recoverExhausted(now: Date): Promise<number> {
    const result = await this.prisma.reservationOutbox.updateMany({
      where: { status: 'PROCESSING', attempts: { gte: MAX_OUTBOX_ATTEMPTS },
        lockedUntil: { lte: now } },
      data: { status: 'FAILED', claimId: null, lockedUntil: null,
        nextAttemptAt: null, encryptedPayload: null, lastErrorCode: 'MAX_ATTEMPTS_EXCEEDED' },
    });
    return result.count;
  }

  // Keep unique event keys for dedupe; redact PII instead of deleting the row.
  async redactOldTerminal(now: Date): Promise<number> {
    const olderThan = new Date(now.getTime() - OUTBOX_REDACTION_AFTER_DAYS * 86_400_000);
    const result = await this.prisma.reservationOutbox.updateMany({
      where: {
        OR: [
          { status: 'SENT', sentAt: { lte: olderThan } },
          { status: 'FAILED', nextAttemptAt: null, updatedAt: { lte: olderThan } },
        ],
        recipientEmail: { not: 'redacted@invalid.example' },
      },
      data: { recipientEmail: 'redacted@invalid.example', encryptedPayload: null },
    });
    return result.count;
  }
}
