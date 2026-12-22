import { ReservationOutboxEventType } from '../../../generated/prisma/client.js';

export type ReservationMailEvent =
  | { eventType: typeof ReservationOutboxEventType.CREATED_CUSTOMER; trackingCode: string }
  | { eventType: Exclude<ReservationOutboxEventType, typeof ReservationOutboxEventType.CREATED_CUSTOMER> };

export interface ReservationEmail {
  recipientEmail: string;
  subject: string;
  text: string;
}

export interface ReservationEmailSender {
  send(message: ReservationEmail): Promise<void>;
}
export const RESERVATION_EMAIL_SENDER = Symbol('RESERVATION_EMAIL_SENDER');
