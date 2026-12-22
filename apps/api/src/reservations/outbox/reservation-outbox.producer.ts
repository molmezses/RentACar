import { Injectable } from '@nestjs/common';
import { Prisma, ReservationOutboxEventType } from '../../../generated/prisma/client.js';
import { ReservationOutboxCryptoService } from './reservation-outbox-crypto.service.js';

type BaseEvent = {
  tenantId: string;
  reservationId: string;
  recipientEmail: string;
};

export type CreateReservationOutboxEvent = BaseEvent & (
  | { eventType: typeof ReservationOutboxEventType.CREATED_CUSTOMER; encryptedPayload: string }
  | { eventType: Exclude<ReservationOutboxEventType,
      typeof ReservationOutboxEventType.CREATED_CUSTOMER>; encryptedPayload?: never }
);

@Injectable()
export class ReservationOutboxProducer {
  // H5 calls this while creating a reservation in the SAME transaction.
  async enqueueCreatedCustomer(
    tx: Prisma.TransactionClient,
    event: BaseEvent & { trackingCode: string },
    crypto: ReservationOutboxCryptoService,
  ): Promise<void> {
    if (!event.trackingCode?.trim()) throw new Error('Tracking code required.');
    const encryptedPayload = crypto.encrypt(event.trackingCode, event.tenantId, event.reservationId);
    await this.enqueue(tx, { tenantId: event.tenantId, reservationId: event.reservationId,
      recipientEmail: event.recipientEmail,
      eventType: ReservationOutboxEventType.CREATED_CUSTOMER, encryptedPayload });
  }

  async enqueue(tx: Prisma.TransactionClient, event: CreateReservationOutboxEvent): Promise<void> {
    if (event.eventType === ReservationOutboxEventType.CREATED_CUSTOMER &&
      (!event.encryptedPayload || !/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(event.encryptedPayload))) {
      throw new Error('Encrypted reservation payload is required.');
    }
    await tx.reservationOutbox.create({ data: {
      tenantId: event.tenantId,
      reservationId: event.reservationId,
      eventType: event.eventType,
      recipientEmail: event.recipientEmail,
      encryptedPayload: event.eventType === ReservationOutboxEventType.CREATED_CUSTOMER
        ? event.encryptedPayload : null,
    } });
  }
}
