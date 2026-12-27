import {
    Module,
} from '@nestjs/common';

import {
    ConfigModule,
} from '@nestjs/config';

import {
    PrismaModule,
} from '../../prisma/prisma.module.js';

import {
    PublicTenantModule,
} from '../../public-tenant/public-tenant.module.js';

import {
    PublicRateLimitModule,
} from '../../public-tenant/rate-limit/public-rate-limit.module.js';

import {
    AvailabilityModule,
} from '../availability/availability.module.js';

import {
    PricingModule,
} from '../pricing/pricing.module.js';

import {
    ReservationOutboxModule,
} from '../outbox/reservation-outbox.module.js';

import {
    PublicReservationController,
} from './public-reservation.controller.js';

import {
    ReservationCreateService,
} from './reservation-create.service.js';

import {
    ReservationCatalogLockService,
} from './reservation-catalog-lock.service.js';

import {
    ReservationPreparationService,
} from './reservation-preparation.service.js';

import {
    TrackingCodeCryptoService,
} from './tracking-code-crypto.service.js';

import {
    ReservationRequestFingerprintService,
} from './reservation-request-fingerprint.service.js';

import {
    ReservationIdempotencyCryptoService,
} from './reservation-idempotency-crypto.service.js';

import {
    ReservationIdempotencyService,
} from './reservation-idempotency.service.js';

import {
    ReservationIdempotencyCleanupService,
} from './reservation-idempotency-cleanup.service.js';

import {
    ReservationRateLimitService,
} from './reservation-rate-limit.service.js';


@Module({
    imports: [
        ConfigModule,
        PrismaModule,
        PublicTenantModule,
        PublicRateLimitModule,
        AvailabilityModule,
        PricingModule,
        ReservationOutboxModule,
    ],

    controllers: [
        PublicReservationController,
    ],

    providers: [
        ReservationCreateService,
        ReservationCatalogLockService,
        ReservationPreparationService,
        TrackingCodeCryptoService,
        ReservationRequestFingerprintService,
        ReservationIdempotencyCryptoService,
        ReservationIdempotencyService,
        ReservationIdempotencyCleanupService,
        ReservationRateLimitService,
    ],

    exports: [
        TrackingCodeCryptoService,
    ],
})
export class ReservationCreateModule {}