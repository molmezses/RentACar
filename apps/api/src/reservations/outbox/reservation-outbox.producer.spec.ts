
import { describe, expect, it, vi } from 'vitest';

import {
  Prisma,
  ReservationOutboxEventType,
} from '../../../generated/prisma/client.js';

import { ReservationOutboxProducer } from './reservation-outbox.producer.js';

describe('ReservationOutboxProducer', () => {
  const producer = new ReservationOutboxProducer();

  const create = vi.fn().mockResolvedValue({
    id: 'outbox-1',
  });

  const tx = {
    reservationOutbox: {
      create,
    },
  } as unknown as Prisma.TransactionClient;

  it('uses the provided transaction client', async () => {
    create.mockClear();

    await producer.enqueue(tx, {
      tenantId: 'tenant-a',
      reservationId: 'reservation-1',
      eventType: ReservationOutboxEventType.CREATED_TENANT,
      recipientEmail: 'admin@example.test',
    });

    expect(create).toHaveBeenCalledOnce();

    expect(create).toHaveBeenCalledWith({
      data: {
        tenantId: 'tenant-a',
        reservationId: 'reservation-1',
        eventType: ReservationOutboxEventType.CREATED_TENANT,
        recipientEmail: 'admin@example.test',
        encryptedPayload: null,
      },
    });
  });

  it('rejects empty encrypted customer payload', async () => {
    create.mockClear();

    await expect(
      producer.enqueue(tx, {
        tenantId: 'tenant-a',
        reservationId: 'reservation-1',
        eventType: ReservationOutboxEventType.CREATED_CUSTOMER,
        recipientEmail: 'customer@example.test',
        encryptedPayload: '',
      }),
    ).rejects.toThrow(
      'Encrypted reservation payload is required.',
    );

    expect(create).not.toHaveBeenCalled();
  });
});
