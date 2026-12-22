import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ReservationOutboxEventType } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ReservationOutboxCryptoService } from './reservation-outbox-crypto.service.js';
import { ReservationOutboxRepository } from './reservation-outbox.repository.js';
import {
  nextOutboxAttempt,
  OUTBOX_LEASE_MS,
} from './reservation-outbox.retry.js';
import { RESERVATION_EMAIL_SENDER } from './reservation-outbox.types.js';
import type {
  ReservationEmail,
  ReservationEmailSender,
} from './reservation-outbox.types.js';

@Injectable()
export class ReservationOutboxWorker {
  constructor(
    private readonly repository: ReservationOutboxRepository,
    private readonly prisma: PrismaService,
    private readonly crypto: ReservationOutboxCryptoService,
    private readonly config: ConfigService,
    @Inject(RESERVATION_EMAIL_SENDER)
    private readonly emailSender: ReservationEmailSender,
  ) {
    // Fail fast for invalid public/admin link origins at startup.
    this.safeOrigin('RESERVATION_PUBLIC_BASE_URL');
    this.safeOrigin('RESERVATION_ADMIN_BASE_URL');
  }

  async processOne(): Promise<boolean> {
    const claim = await this.repository.claimNext(new Date(), OUTBOX_LEASE_MS);
    if (!claim) return false;
    const { id, claimId } = claim;

    try {
      const event = await this.prisma.reservationOutbox.findUnique({
        where: { id },
        include: {
          reservation: { include: { tenant: { include: { admin: true } } } },
        },
      });
      if (
        !event ||
        event.claimId !== claimId ||
        event.status !== 'PROCESSING' ||
        !event.lockedUntil ||
        event.lockedUntil <= new Date()
      ) {
        return true;
      }
      const { reservation } = event;
      if (
        reservation.id !== event.reservationId ||
        reservation.tenantId !== event.tenantId ||
        reservation.tenant.id !== event.tenantId
      ) {
        await this.repository.markFailed(
          id,
          claimId,
          new Date(),
          null,
          'TENANT_MISMATCH',
        );
        return true;
      }
      const isTenantMail =
        event.eventType === ReservationOutboxEventType.CREATED_TENANT;
      const expectedEmail = isTenantMail
        ? reservation.tenant.admin?.email
        : reservation.customerEmailSnapshot;
      const validAdmin =
        !isTenantMail ||
        Boolean(
          reservation.tenant.admin?.emailVerifiedAt &&
          reservation.tenant.admin?.activatedAt &&
          !reservation.tenant.admin?.disabledAt,
        );
      if (
        !validAdmin ||
        !expectedEmail ||
        expectedEmail.trim().toLowerCase() !==
          event.recipientEmail.trim().toLowerCase()
      ) {
        await this.repository.markFailed(
          id,
          claimId,
          new Date(),
          null,
          'RECIPIENT_MISMATCH',
        );
        return true;
      }

      let trackingCode: string | null = null;
      if (event.eventType === ReservationOutboxEventType.CREATED_CUSTOMER) {
        if (!event.encryptedPayload) {
          await this.repository.markFailed(
            id,
            claimId,
            new Date(),
            null,
            'PAYLOAD_MISSING',
          );
          return true;
        }
        try {
          trackingCode = this.crypto.decrypt(
            event.encryptedPayload,
            event.tenantId,
            event.reservationId,
          );
          if (trackingCode.length < 1 || trackingCode.length > 256)
            throw new Error('Invalid code length.');
        } catch {
          await this.repository.markFailed(
            id,
            claimId,
            new Date(),
            null,
            'DECRYPTION_FAILED',
          );
          return true;
        }
      }

      let message: ReservationEmail;
      try {
        message = this.buildEmail(
          event.eventType,
          event.recipientEmail,
          reservation.tenant.slug,
          reservation.tenant.name,
          reservation.vehicleMakeSnapshot,
          reservation.vehicleModelSnapshot,
          reservation.pickupAt,
          reservation.returnAt,
          trackingCode,
        );
      } catch {
        await this.repository.markFailed(
          id,
          claimId,
          new Date(),
          null,
          'CONFIG_INVALID',
        );
        return true;
      }

      try {
        await this.emailSender.send(message);
      } catch {
        const failedAt = new Date();
        await this.repository.markFailed(
          id,
          claimId,
          failedAt,
          nextOutboxAttempt(event.attempts, failedAt),
          'EMAIL_SEND_FAILED',
        );
        return true;
      }

      // Must NOT classify DB failure here as SMTP failure. At-least-once semantics.
      await this.repository.markSent(id, claimId, new Date());
      return true;
    } catch (error) {
      // Claim/repository read failures should bubble up to scheduler and be retried on lease expiry.
      // Never log or rethrow messages containing sensitive mail payload.
      if (error instanceof Error)
        throw new Error('RESERVATION_OUTBOX_WORKER_DB_ERROR');
      throw new Error('RESERVATION_OUTBOX_WORKER_ERROR');
    }
  }

  private safeOrigin(name: string): URL {
    const raw = this.config.getOrThrow<string>(name);
    const url = new URL(raw);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')
    ) {
      throw new Error('Invalid trusted email origin.');
    }
    return url;
  }

  private buildEmail(
    eventType: ReservationOutboxEventType,
    recipientEmail: string,
    slug: string,
    tenantName: string,
    vehicleMake: string,
    vehicleModel: string,
    pickupAt: Date,
    returnAt: Date,
    trackingCode: string | null,
  ): ReservationEmail {
    const subject = {
      CREATED_CUSTOMER: 'Rezervasyon talebiniz alındı',
      CREATED_TENANT: 'Yeni rezervasyon talebi',
      CONFIRMED_CUSTOMER: 'Rezervasyonunuz onaylandı',
      REJECTED_CUSTOMER: 'Rezervasyon talebiniz reddedildi',
      CANCELLED_CUSTOMER: 'Rezervasyonunuz iptal edildi',
    }[eventType];
    if (!subject) throw new Error('Unknown outbox event.');
    const details = [
      `Firma: ${tenantName}`,
      `Araç: ${vehicleMake} ${vehicleModel}`,
      `Alış: ${pickupAt.toISOString()}`,
      `İade: ${returnAt.toISOString()}`,
    ];

    if (eventType === ReservationOutboxEventType.CREATED_TENANT) {
      return {
        recipientEmail,
        subject,
        text: [
          subject,
          '',
          ...details,
          '',
          'Yeni bir rezervasyon talebi aldınız.',
          'Rezervasyon yönetimi özelliği kullanıma açıldığında',
          'talebi yönetim panelinizden inceleyebilirsiniz.',
        ].join('\n'),
      };
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
      throw new Error('Invalid tenant slug.');
    const trackingUrl = new URL(
      `/book/${encodeURIComponent(slug)}/track`,
      this.safeOrigin('RESERVATION_PUBLIC_BASE_URL'),
    );
    const codeLine =
      eventType === ReservationOutboxEventType.CREATED_CUSTOMER
        ? [
            `Takip kodunuz: ${trackingCode ?? ''}`,
            'Takip kodunuzu kimseyle paylaşmayın.',
          ]
        : [];
    return {
      recipientEmail,
      subject,
      text: [
        subject,
        '',
        ...details,
        '',
        ...codeLine,
        'Rezervasyon takibi:',
        trackingUrl.toString(),
      ].join('\n'),
    };
  }
}
