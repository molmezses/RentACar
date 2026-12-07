import { Prisma } from '../../../generated/prisma/client.js';

const OVERLAP_CONSTRAINT = 'Reservation_confirmed_no_overlap';

export function isReservationOverlapError(error: unknown): boolean {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23P01' &&
    'constraint' in error
  ) {
    return error.constraint === OVERLAP_CONSTRAINT;
  }

if (
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2039'
) {
  const adapterError = error.meta?.driverAdapterError;

  if (typeof adapterError !== 'object' || adapterError === null) {
    return false;
  }

  const cause = Reflect.get(adapterError, 'cause');

  if (typeof cause !== 'object' || cause === null) {
    return false;
  }

  const code = Reflect.get(cause, 'code');
  const adapterMessage = Reflect.get(adapterError, 'message');
  const originalMessage = Reflect.get(cause, 'originalMessage');

  const matchesConstraint = [adapterMessage, originalMessage].some(
    (message) =>
      typeof message === 'string' &&
      message.includes(
        `exclusion constraint "${OVERLAP_CONSTRAINT}"`,
      ),
  );

  return code === '23P01' && matchesConstraint;
}

  return false;
}
