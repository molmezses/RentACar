import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ReservationOutboxRepository } from './reservation-outbox.repository.js';
import { ReservationOutboxWorker } from './reservation-outbox.worker.js';
import { OUTBOX_POLL_INTERVAL_MS } from './reservation-outbox.retry.js';

@Injectable()
export class ReservationOutboxScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReservationOutboxScheduler.name);
  private timer: NodeJS.Timeout | null = null;
  private processing = false;
  private stopping = false;
  private ticks = 0;
  constructor(private readonly worker: ReservationOutboxWorker,
    private readonly repository: ReservationOutboxRepository,
    private readonly config: ConfigService) {}

  onModuleInit(): void {
    if (this.config.get<string>('RESERVATION_OUTBOX_WORKER_ENABLED') !== 'true') {
      this.logger.log('Reservation outbox scheduler disabled.');
      return;
    }
    this.stopping = false;
    this.timer = setInterval(() => { void this.tick(); }, OUTBOX_POLL_INTERVAL_MS);
    this.timer.unref();
    this.logger.log('Reservation outbox scheduler started.');
  }

  onModuleDestroy(): void {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private async tick(): Promise<void> {
    if (this.processing || this.stopping) return;
    this.processing = true;
    try {
      const now = new Date();
      await this.repository.recoverExhausted(now);
      await this.worker.processOne();
      if (++this.ticks % 360 === 0) await this.repository.redactOldTerminal(now);
    } catch {
      this.logger.error('Reservation outbox processing failed.');
    } finally {
      this.processing = false;
    }
  }
}
