import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { ReservationOutboxCryptoService } from './reservation-outbox-crypto.service.js';
import { ReservationOutboxProducer } from './reservation-outbox.producer.js';
import { ReservationOutboxRepository } from './reservation-outbox.repository.js';
import { ReservationOutboxWorker } from './reservation-outbox.worker.js';
import { ReservationOutboxScheduler } from './reservation-outbox.scheduler.js';
import { ReservationSmtpEmailSender } from './reservation-outbox-email.sender.js';
import { RESERVATION_EMAIL_SENDER } from './reservation-outbox.types.js';

@Module({
  imports: [ConfigModule, PrismaModule],
  providers: [ReservationOutboxCryptoService, ReservationOutboxProducer,
    ReservationOutboxRepository, ReservationOutboxWorker, ReservationOutboxScheduler,
    { provide: RESERVATION_EMAIL_SENDER, useClass: ReservationSmtpEmailSender }],
  exports: [ReservationOutboxCryptoService, ReservationOutboxProducer],
})
export class ReservationOutboxModule {}
