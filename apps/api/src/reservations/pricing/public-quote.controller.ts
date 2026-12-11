import {
  Body,
  Controller,
  Param,
  Post,
  UseFilters,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOkResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { PublicTenantResolverService } from '../../public-tenant/public-tenant-resolver.service.js';

import { PublicTenantRateLimitService } from '../../public-tenant/rate-limit/public-tenant-rate-limit.service.js';

import { PublicRateLimitGuard } from '../../public-tenant/rate-limit/public-rate-limit.guard.js';

import { PublicExceptionFilter } from '../../public-tenant/errors/public-exception.filter.js';

import { PublicErrorResponseDto } from '../../public-tenant/dto/public-error-response.dto.js';

import { CreateQuoteDto } from './dto/create-quote.dto.js';
import { PricingService } from './pricing.service.js';

@ApiTags('Public Reservations')
@Controller('public/:slug/reservations')
@UseFilters(PublicExceptionFilter)
@UseGuards(PublicRateLimitGuard)
export class PublicQuoteController {
  constructor(
    private readonly resolver: PublicTenantResolverService,
    private readonly tenantRateLimit: PublicTenantRateLimitService,
    private readonly pricing: PricingService,
  ) {}

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate a public reservation quote',
    security: [],
  })
  @ApiParam({
    name: 'slug',
    type: String,
    description: 'Public tenant slug',
    example: 'mustafa-rent',
  })
  @ApiOkResponse({
    description: 'Rental quote calculated successfully.',
    schema: {
      type: 'object',
      required: [
        'rentalDays',
        'dailyPrice',
        'vehicleTotal',
        'extrasTotal',
        'rentalTotal',
        'currency',
        'depositAmount',
        'quoteToken',
      ],
      properties: {
        rentalDays: {
          type: 'integer',
          example: 3,
        },
        dailyPrice: {
          type: 'string',
          example: '1500.00',
        },
        vehicleTotal: {
          type: 'string',
          example: '4500.00',
        },
        extrasTotal: {
          type: 'string',
          example: '1150.00',
        },
        rentalTotal: {
          type: 'string',
          example: '5650.00',
        },
        currency: {
          type: 'string',
          enum: ['TRY', 'USD', 'EUR'],
        },
        depositAmount: {
          type: 'string',
          nullable: true,
          example: '3000.00',
        },
        quoteToken: {
          type: 'string',
          description:
            'Signed, short-lived quote reference. ' +
            'Does not guarantee availability or final price.',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    type: PublicErrorResponseDto,
  })
  @ApiNotFoundResponse({
    type: PublicErrorResponseDto,
  })
  @ApiConflictResponse({
    type: PublicErrorResponseDto,
  })
  @ApiTooManyRequestsResponse({
    type: PublicErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    type: PublicErrorResponseDto,
  })
  async createQuote(@Param('slug') slug: string, @Body() dto: CreateQuoteDto) {
    const context = await this.resolver.resolveBySlug(slug);

    await this.tenantRateLimit.checkLimit(context.tenantId);

    return this.pricing.calculateQuoteFromInputs(
      context.tenantId,
      dto.vehicleId,
      dto.pickupLocationId,
      dto.returnLocationId,
      dto.pickupAt,
      dto.returnAt,
      context.timeZone,
      dto.extras ?? [],
    );
  }
}
