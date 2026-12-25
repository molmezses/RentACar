import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { VehicleCurrency } from '../../../generated/prisma/client.js';

import { PublicTenantResolverService } from '../../public-tenant/public-tenant-resolver.service.js';
import { PublicTenantRateLimitService } from '../../public-tenant/rate-limit/public-tenant-rate-limit.service.js';
import { PublicRateLimitGuard } from '../../public-tenant/rate-limit/public-rate-limit.guard.js';
import { PublicExceptionFilter } from '../../public-tenant/errors/public-exception.filter.js';

import { AvailabilityService } from './availability.service.js';

import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { PublicErrorResponseDto } from '../../public-tenant/dto/public-error-response.dto.js';

function requireQueryString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`${name} is required`);
  }

  return value;
}

function parsePaginationNumber(
  value: string | undefined,
  defaultValue: number,
): number {
  if (value === undefined) {
    return defaultValue;
  }

  if (!/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException('Invalid availability pagination');
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number)) {
    throw new BadRequestException('Invalid availability pagination');
  }

  return number;
}

@ApiTags('Public Availability')
@Controller('public/:slug/vehicles')
@UseFilters(PublicExceptionFilter)
@UseGuards(PublicRateLimitGuard)
export class PublicAvailabilityController {
  constructor(
    private readonly resolver: PublicTenantResolverService,
    private readonly tenantRateLimit: PublicTenantRateLimitService,
    private readonly availability: AvailabilityService,
  ) {}

  @Get('availability')
  @ApiParam({
    name: 'slug',
    type: String,
    description: 'Public tenant slug',
    example: 'mustafa-rent',
  })
  @ApiOkResponse({
    description: 'Available vehicles retrieved successfully.',
    schema: {
      type: 'object',
      required: ['items', 'pagination'],
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'id',
              'make',
              'model',
              'modelYear',
              'category',
              'transmission',
              'fuelType',
              'seatCount',
              'hasAirConditioning',
              'dailyPrice',
              'currency',
            ],
            properties: {
              id: { type: 'string' },
              make: { type: 'string' },
              model: { type: 'string' },
              modelYear: { type: 'integer' },
              category: { type: 'string' },
              transmission: { type: 'string' },
              fuelType: { type: 'string' },
              seatCount: { type: 'integer' },
              hasAirConditioning: {
                type: 'boolean',
                nullable: true,
              },
              dailyPrice: {
                type: 'string',
                pattern: '^(?:0|[1-9]\\d{0,9})\\.\\d{2}$',
                example: '1500.00',
                description: 'Daily unit price, not a reservation quote or total.',
              },
              currency: {
                type: 'string',
                enum: Object.values(VehicleCurrency),
                example: 'TRY',
              },
            },
          },
        },
        pagination: {
          type: 'object',
          required: ['page', 'limit', 'hasNextPage'],
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            hasNextPage: { type: 'boolean' },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid dates, locations or pagination.',
    type: PublicErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Tenant not found or unavailable.',
    type: PublicErrorResponseDto,
  })
  @ApiTooManyRequestsResponse({
    description: 'Public request rate limit exceeded.',
    type: PublicErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Unexpected server error.',
    type: PublicErrorResponseDto,
  })
  @ApiQuery({ name: 'pickupLocationId', type: String, required: true })
  @ApiQuery({ name: 'returnLocationId', type: String, required: true })
  @ApiQuery({ name: 'pickupAt', type: String, required: true })
  @ApiQuery({ name: 'returnAt', type: String, required: true })
  @ApiQuery({ name: 'page', type: Number, required: false, example: 1 })
  @ApiQuery({ name: 'limit', type: Number, required: false, example: 20 })
  @ApiOperation({
    summary: 'Get available vehicles for a public tenant',
    security: [],
  })
  async findAvailableVehicles(
    @Param('slug') slug: string,
    @Query('pickupLocationId') pickupLocationId: string,
    @Query('returnLocationId') returnLocationId: string,
    @Query('pickupAt') pickupAt: string,
    @Query('returnAt') returnAt: string,
    @Query('page') pageInput?: string,
    @Query('limit') limitInput?: string,
  ) {
    const context = await this.resolver.resolveBySlug(slug);

    await this.tenantRateLimit.checkLimit(context.tenantId);

    const validatedPickupLocationId = requireQueryString(
      pickupLocationId,
      'pickupLocationId',
    );

    const validatedReturnLocationId = requireQueryString(
      returnLocationId,
      'returnLocationId',
    );

    const validatedPickupAt = requireQueryString(pickupAt, 'pickupAt');

    const validatedReturnAt = requireQueryString(returnAt, 'returnAt');

    return this.availability.findAvailableVehiclesFromInputs(
      context.tenantId,
      validatedPickupLocationId,
      validatedReturnLocationId,
      validatedPickupAt,
      validatedReturnAt,
      context.timeZone,
      parsePaginationNumber(pageInput, 1),
      parsePaginationNumber(limitInput, 20),
    );
  }
}