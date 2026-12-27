import { Logger } from '@nestjs/common';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    IDEMPOTENCY_CLEANUP_INTERVAL_MS,
    ReservationIdempotencyCleanupService,
} from './reservation-idempotency-cleanup.service.js';

describe('ReservationIdempotencyCleanupService', () => {

    const now = new Date(
        '2027-01-10T10:00:00.000Z',
    );

    const updateMany = vi.fn();

    const prisma = {
        reservationIdempotency: {
            updateMany,
        },
    } as unknown as PrismaService;

    let service: ReservationIdempotencyCleanupService;

    beforeEach(() => {

        vi.resetAllMocks();

        vi.useFakeTimers();

        vi.setSystemTime(now);

        updateMany.mockResolvedValue({
            count: 3,
        });

        service =
            new ReservationIdempotencyCleanupService(
                prisma,
            );
    });

    afterEach(() => {

        service.onModuleDestroy();

        vi.useRealTimers();

        vi.restoreAllMocks();
    });

    it('clears only expired encrypted responses', async () => {

        const count =
            await service.purgeExpiredResponses(now);

        expect(updateMany).toHaveBeenCalledExactlyOnceWith({
            where: {
                responseExpiresAt: {
                    lte: now,
                },
                encryptedResponse: {
                    not: null,
                },
            },
            data: {
                encryptedResponse: null,
            },
        });

        expect(count).toBe(3);
    });

    it('returns zero when no responses require cleanup', async () => {

        updateMany.mockResolvedValue({
            count: 0,
        });

        const count =
            await service.purgeExpiredResponses(now);

        expect(count).toBe(0);
    });

    it('runs cleanup after the configured interval', async () => {

        service.onModuleInit();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS - 1,
        );

        expect(updateMany).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);

        expect(updateMany).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(2);
    });

    it('does not start multiple cleanup timers', async () => {

        service.onModuleInit();

        service.onModuleInit();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(1);
    });

    it('prevents overlapping cleanup operations', async () => {

        let resolveCleanup!: (
            result: { count: number },
        ) => void;

        updateMany.mockImplementationOnce(() =>
            new Promise<{ count: number }>((resolve) => {
                resolveCleanup = resolve;
            }),
        );

        service.onModuleInit();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(1);

        resolveCleanup({
            count: 3,
        });

        await vi.advanceTimersByTimeAsync(0);

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(2);
    });

    it('logs failures safely and continues future cleanup operations', async () => {

        const loggerSpy = vi
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => {});

        updateMany.mockRejectedValueOnce(
            new Error('Sensitive database details'),
        );

        service.onModuleInit();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(loggerSpy).toHaveBeenCalledExactlyOnceWith(
            'Reservation idempotency cleanup failed.',
        );

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(2);
    });

    it('stops scheduled cleanup when the module is destroyed', async () => {

        service.onModuleInit();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS,
        );

        expect(updateMany).toHaveBeenCalledTimes(1);

        service.onModuleDestroy();

        await vi.advanceTimersByTimeAsync(
            IDEMPOTENCY_CLEANUP_INTERVAL_MS * 3,
        );

        expect(updateMany).toHaveBeenCalledTimes(1);
    });
});