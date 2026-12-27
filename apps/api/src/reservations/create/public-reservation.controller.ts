import {
    Body,
    Controller,
    Header,
    Headers,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    UseFilters,
    UseGuards,
} from '@nestjs/common';

import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiHeader,
    ApiInternalServerErrorResponse,
    ApiNotFoundResponse,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
    ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import {
    VehicleCurrency,
} from '../../../generated/prisma/client.js';

import {
    PublicTenantResolverService,
} from '../../public-tenant/public-tenant-resolver.service.js';

import {
    PublicTenantRateLimitService,
} from '../../public-tenant/rate-limit/public-tenant-rate-limit.service.js';

import {
    PublicRateLimitGuard,
} from '../../public-tenant/rate-limit/public-rate-limit.guard.js';

import {
    PublicExceptionFilter,
} from '../../public-tenant/errors/public-exception.filter.js';

import {
    PublicErrorResponseDto,
} from '../../public-tenant/dto/public-error-response.dto.js';

import {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

import {
    ReservationCreateService,
} from './reservation-create.service.js';

import type {
    ReservationCreateResponse,
} from './reservation-create.service.js';

import {
    ReservationRateLimitService,
} from './reservation-rate-limit.service.js';

@ApiTags('Public Reservations')
@Controller('public/:slug/reservations')
@UseFilters(PublicExceptionFilter)
@UseGuards(PublicRateLimitGuard)
export class PublicReservationController {

    constructor(
        private readonly resolver: PublicTenantResolverService,
        private readonly tenantRateLimit: PublicTenantRateLimitService,
        private readonly reservationCreate: ReservationCreateService,
        private readonly reservationRateLimit: ReservationRateLimitService,
    ) { }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({
        summary: 'Create an accountless reservation',
        description:
            'Creates a pending reservation. ' +
            'A matching idempotency request can replay ' +
            'the original successful response for 30 minutes.',
        security: [],
    })
    @ApiParam({
        name: 'slug',
        type: String,
        description: 'Public tenant slug',
        example: 'mustafarentrent-rentacar',
    })
    @ApiHeader({
        name: 'Idempotency-Key',
        required: true,
        description:
            'Client-generated UUID v4. Reuse the same key ' +
            'and payload when retrying the same reservation.',
        schema: {
            type: 'string',
            format: 'uuid',
        },
    })
    @ApiBody({
        type: CreateReservationDto,
    })
    @ApiCreatedResponse({
        description:
            'Reservation created or successfully replayed. ' +
            'Email notification is queued, not guaranteed delivered.',
        headers: {
            'Cache-Control': {
                schema: {
                    type: 'string',
                    example: 'no-store',
                },
            },
        },
        schema: {
            type: 'object',
            required: [
                'reservation',
                'emailNotification',
            ],
            properties: {
                reservation: {
                    type: 'object',
                    required: [
                        'id',
                        'trackingCode',
                        'status',
                        'vehicle',
                        'pickup',
                        'return',
                        'pricing',
                    ],
                    properties: {
                        id: {
                            type: 'string',
                        },
                        trackingCode: {
                            type: 'string',
                            example:
                                'RC-A1B2-C3D4-E5F6-7890-1234-5678-9ABC-DEF0',
                        },
                        status: {
                            type: 'string',
                            enum: ['PENDING'],
                        },
                        vehicle: {
                            type: 'object',
                            required: ['make', 'model'],
                            properties: {
                                make: {
                                    type: 'string',
                                    example: 'Renault',
                                },
                                model: {
                                    type: 'string',
                                    example: 'Clio',
                                },
                            },
                        },
                        pickup: {
                            type: 'object',
                            required: ['locationName', 'at'],
                            properties: {
                                locationName: {
                                    type: 'string',
                                    example: 'Ankara Ofis',
                                },
                                at: {
                                    type: 'string',
                                    format: 'date-time',
                                },
                            },
                        },
                        return: {
                            type: 'object',
                            required: ['locationName', 'at'],
                            properties: {
                                locationName: {
                                    type: 'string',
                                    example: 'Ankara Havalimanı',
                                },
                                at: {
                                    type: 'string',
                                    format: 'date-time',
                                },
                            },
                        },
                        pricing: {
                            type: 'object',
                            required: [
                                'rentalDays',
                                'vehicleTotal',
                                'extrasTotal',
                                'rentalTotal',
                                'depositAmount',
                                'currency',
                            ],
                            properties: {
                                rentalDays: {
                                    type: 'integer',
                                    example: 2,
                                },
                                vehicleTotal: {
                                    type: 'string',
                                    example: '2000.00',
                                },
                                extrasTotal: {
                                    type: 'string',
                                    example: '200.00',
                                },
                                rentalTotal: {
                                    type: 'string',
                                    example: '2200.00',
                                },
                                depositAmount: {
                                    type: 'string',
                                    nullable: true,
                                    example: '3000.00',
                                },
                                currency: {
                                    type: 'string',
                                    enum: Object.values(
                                        VehicleCurrency,
                                    ),
                                    example: 'TRY',
                                },
                            },
                        },
                    },
                },
                emailNotification: {
                    type: 'object',
                    required: ['status'],
                    properties: {
                        status: {
                            type: 'string',
                            enum: ['QUEUED'],
                        },
                    },
                },
            },
        },
    })
    @ApiBadRequestResponse({
        description:
            'Invalid request, idempotency key, dates or customer data.',
        type: PublicErrorResponseDto,
    })
    @ApiNotFoundResponse({
        description: 'Tenant or resource unavailable.',
        type: PublicErrorResponseDto,
    })
    @ApiConflictResponse({
        description:
            'Reservation conflict, price change, ' +
            'idempotency conflict or expired replay.',
        type: PublicErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        description: 'Request body exceeds the allowed size.',
        type: PublicErrorResponseDto,
    })
    @ApiTooManyRequestsResponse({
        description: 'Public request rate limit exceeded.',
        type: PublicErrorResponseDto,
        headers: {
            'Retry-After': {
                schema: {
                    type: 'integer',
                    example: 60,
                },
            },
        },
    })
    @ApiInternalServerErrorResponse({
        description: 'Unexpected server error.',
        type: PublicErrorResponseDto,
    })
    async createReservation(
        @Param('slug') slug: string,
        @Headers('idempotency-key') idempotencyKey: unknown,
        @Body() dto: CreateReservationDto,
    ): Promise<ReservationCreateResponse> {

        //URL üzerinden gelen slugı alarak gerçek şirketi bulur
        const context =
            await this.resolver.resolveBySlug(slug);

        await this.tenantRateLimit.checkLimit(
            context.tenantId,
        );

        await this.reservationRateLimit.checkLimit(
            context.tenantId,
            dto.customer.email,
        );

        //Rezervasyon oluşturma sürecini başlatır
        return this.reservationCreate.create(
            context.tenantId,
            idempotencyKey,
            dto,
        );
    }
}