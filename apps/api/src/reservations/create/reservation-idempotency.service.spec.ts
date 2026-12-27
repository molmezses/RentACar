import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    hashIdempotencyKey,
} from './idempotency-key.js';

import type {
    ReservationRequestFingerprintService,
} from './reservation-request-fingerprint.service.js';

import type {
    ReservationIdempotencyCryptoService,
} from './reservation-idempotency-crypto.service.js';

import {
    ReservationIdempotencyService,
    IDEMPOTENCY_RESPONSE_TTL_MS,
} from './reservation-idempotency.service.js';

import type {
    NewReservationIdempotency,
} from './reservation-idempotency.service.js';

describe('ReservationIdempotencyService', () => {

    const tenantId = 'tenant-1';

    const rawKey =
        '550e8400-e29b-41d4-a716-446655440000';

    const keyHash = hashIdempotencyKey(
        tenantId,
        rawKey,
    );

    const now = new Date(
        '2027-01-10T10:00:00.000Z',
    );

    const validInput = {
        vehicleId: 'vehicle-1',
        pickupLocationId: 'location-1',
        returnLocationId: 'location-2',
        pickupAt: '2027-01-11T10:00:00+03:00',
        returnAt: '2027-01-14T10:00:00+03:00',
        quoteToken: 'signed-quote-token',
        customer: {
            firstName: 'Ahmet',
            lastName: 'Yilmaz',
            phone: '+905551234567',
            email: 'ahmet@example.com',
            dateOfBirth: '1998-05-10',
        },
    } satisfies CreateReservationDto;

    const fingerprint = {
        requestFingerprint: 'a'.repeat(64),
        fingerprintKeyVersion: 1,
    };

    const validRecord = {
        tenantId,
        keyHash,
        reservationId: 'reservation-1',
        ...fingerprint,
        encryptedResponse: 'encrypted-response',
        responseExpiresAt: new Date(
            now.getTime() +
            IDEMPOTENCY_RESPONSE_TTL_MS,
        ),
    };

    const responseJson = JSON.stringify({
        reservationId: 'reservation-1',
        status: 'PENDING',
        trackingCode: 'test-tracking-code',
    });

    const pending: NewReservationIdempotency = {
        kind: 'new',
        tenantId,
        keyHash,
        ...fingerprint,
    };

    const queryRaw = vi.fn();

    const findUnique = vi.fn();

    const create = vi.fn();

    const createFingerprint = vi.fn();

    const matchesFingerprint = vi.fn();

    const encrypt = vi.fn();

    const decrypt = vi.fn();

    const tx = {
        $queryRaw: queryRaw,
        reservationIdempotency: {
            findUnique,
            create,
        },
    } as unknown as Prisma.TransactionClient;

    const fingerprintService = {
        createFingerprint,
        matchesFingerprint,
    } as unknown as ReservationRequestFingerprintService;

    const cryptoService = {
        encrypt,
        decrypt,
    } as unknown as ReservationIdempotencyCryptoService;

    let service: ReservationIdempotencyService;

    beforeEach(() => {

        vi.resetAllMocks();

        vi.useFakeTimers();
        vi.setSystemTime(now);

        queryRaw.mockResolvedValue([
            { locked: 1 },
        ]);

        findUnique.mockResolvedValue(null);

        create.mockResolvedValue({
            id: 'idempotency-1',
        });

        createFingerprint.mockReturnValue(
            fingerprint,
        );

        matchesFingerprint.mockReturnValue(true);

        encrypt.mockReturnValue(
            'encrypted-response',
        );

        decrypt.mockReturnValue(responseJson);

        service = new ReservationIdempotencyService(
            fingerprintService,
            cryptoService,
        );
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('returns a new request when no record exists', async () => {

        const result = await service.lockAndRead(
            tx,
            tenantId,
            rawKey,
            validInput,
        );

        expect(result).toEqual(pending);

        expect(createFingerprint)
            .toHaveBeenCalledWith(
                tenantId,
                validInput,
            );

        expect(decrypt).not.toHaveBeenCalled();

        expect(create).not.toHaveBeenCalled();
    });

    it('acquires the transaction lock before reading the record', async () => {

        await service.lockAndRead(
            tx,
            tenantId,
            rawKey,
            validInput,
        );

        expect(queryRaw).toHaveBeenCalledTimes(1);

        expect(findUnique).toHaveBeenCalledTimes(1);

        expect(
            queryRaw.mock.invocationCallOrder[0],
        ).toBeLessThan(
            findUnique.mock.invocationCallOrder[0],
        );
    });

    it('scopes the record lookup to the tenant and key hash', async () => {

        await service.lockAndRead(
            tx,
            tenantId,
            rawKey,
            validInput,
        );

        expect(findUnique).toHaveBeenCalledWith({
            where: {
                tenantId_keyHash: {
                    tenantId,
                    keyHash,
                },
            },
            select: {
                tenantId: true,
                reservationId: true,
                keyHash: true,
                requestFingerprint: true,
                fingerprintKeyVersion: true,
                encryptedResponse: true,
                responseExpiresAt: true,
            },
        });
    });

    it('rejects an invalid key before querying the database', async () => {

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                'invalid-key',
                validInput,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.VALIDATION_ERROR,
        });

        expect(queryRaw).not.toHaveBeenCalled();

        expect(findUnique).not.toHaveBeenCalled();
    });

    it('returns the original encrypted response as a replay', async () => {

        findUnique.mockResolvedValue(validRecord);

        const result = await service.lockAndRead(
            tx,
            tenantId,
            rawKey,
            validInput,
        );

        expect(result).toEqual({
            kind: 'replay',
            responseJson,
        });

        expect(matchesFingerprint)
            .toHaveBeenCalledWith(
                tenantId,
                validInput,
                fingerprint.requestFingerprint,
                fingerprint.fingerprintKeyVersion,
            );

        expect(decrypt).toHaveBeenCalledWith(
            'encrypted-response',
            {
                tenantId,
                reservationId: 'reservation-1',
                keyHash,
                ...fingerprint,
                responseExpiresAt:
                    validRecord.responseExpiresAt,
            },
        );

        expect(createFingerprint)
            .not.toHaveBeenCalled();

        expect(create).not.toHaveBeenCalled();
    });

    it('rejects a different payload using the same key', async () => {

        findUnique.mockResolvedValue(validRecord);

        matchesFingerprint.mockReturnValue(false);

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                rawKey,
                validInput,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
        });

        expect(decrypt).not.toHaveBeenCalled();

        expect(create).not.toHaveBeenCalled();
    });

    it.each([-1, 0])(
        'rejects replay when expiry offset is %s milliseconds',
        async (offset) => {

            findUnique.mockResolvedValue({
                ...validRecord,
                responseExpiresAt: new Date(
                    now.getTime() + offset,
                ),
            });

            await expect(
                service.lockAndRead(
                    tx,
                    tenantId,
                    rawKey,
                    validInput,
                ),
            ).rejects.toMatchObject({
                code:
                    PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
            });

            expect(decrypt).not.toHaveBeenCalled();

            expect(create).not.toHaveBeenCalled();
        },
    );

    it('accepts replay one millisecond before expiry', async () => {

        findUnique.mockResolvedValue({
            ...validRecord,
            responseExpiresAt: new Date(
                now.getTime() + 1,
            ),
        });

        const result = await service.lockAndRead(
            tx,
            tenantId,
            rawKey,
            validInput,
        );

        expect(result).toEqual({
            kind: 'replay',
            responseJson,
        });
    });

    it('rejects an expired record after response cleanup', async () => {

        findUnique.mockResolvedValue({
            ...validRecord,
            encryptedResponse: null,
            responseExpiresAt: now,
        });

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                rawKey,
                validInput,
            ),
        ).rejects.toMatchObject({
            code:
                PublicErrorCode.IDEMPOTENCY_REPLAY_EXPIRED,
        });

        expect(createFingerprint)
            .not.toHaveBeenCalled();

        expect(decrypt).not.toHaveBeenCalled();

        expect(create).not.toHaveBeenCalled();
    });

    it('rejects a missing response before expiry', async () => {

        findUnique.mockResolvedValue({
            ...validRecord,
            encryptedResponse: null,
        });

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                rawKey,
                validInput,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.INTERNAL_ERROR,
        });

        expect(create).not.toHaveBeenCalled();
    });

    it('checks the fingerprint before the replay expiry', async () => {

        findUnique.mockResolvedValue({
            ...validRecord,
            responseExpiresAt: now,
        });

        matchesFingerprint.mockReturnValue(false);

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                rawKey,
                validInput,
            ),
        ).rejects.toMatchObject({
            code: PublicErrorCode.IDEMPOTENCY_CONFLICT,
        });

        expect(decrypt).not.toHaveBeenCalled();
    });

    it('does not create a new record when decryption fails', async () => {

        findUnique.mockResolvedValue(validRecord);

        decrypt.mockImplementation(() => {
            throw new Error('Decryption failed');
        });

        await expect(
            service.lockAndRead(
                tx,
                tenantId,
                rawKey,
                validInput,
            ),
        ).rejects.toThrow('Decryption failed');

        expect(createFingerprint)
            .not.toHaveBeenCalled();

        expect(create).not.toHaveBeenCalled();
    });

    it('encrypts and persists the completed response', async () => {

        await service.persistCompletedResponse(
            tx,
            pending,
            'reservation-1',
            responseJson,
        );

        const expectedContext = {
            tenantId,
            reservationId: 'reservation-1',
            keyHash,
            ...fingerprint,
            responseExpiresAt: new Date(
                now.getTime() +
                IDEMPOTENCY_RESPONSE_TTL_MS,
            ),
        };

        expect(encrypt).toHaveBeenCalledWith(
            responseJson,
            expectedContext,
        );

        expect(create).toHaveBeenCalledWith({
            data: {
                ...expectedContext,
                encryptedResponse:
                    'encrypted-response',
            },
            select: {
                id: true,
            },
        });

        expect(
            encrypt.mock.invocationCallOrder[0],
        ).toBeLessThan(
            create.mock.invocationCallOrder[0],
        );
    });

    it('uses a 30 minute response lifetime', () => {

        expect(
            IDEMPOTENCY_RESPONSE_TTL_MS,
        ).toBe(1800000);
    });

    it('does not persist a response if encryption fails', async () => {

        encrypt.mockImplementation(() => {
            throw new Error('Encryption failed');
        });

        await expect(
            service.persistCompletedResponse(
                tx,
                pending,
                'reservation-1',
                responseJson,
            ),
        ).rejects.toThrow('Encryption failed');

        expect(create).not.toHaveBeenCalled();
    });
});