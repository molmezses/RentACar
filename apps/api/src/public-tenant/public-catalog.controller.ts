import {
    Controller,
    Get,
    Param,
    UseFilters,
    UseGuards,
} from '@nestjs/common';

import {
    ApiTags,
    ApiParam,
    ApiOperation,
    ApiOkResponse,
    ApiBadRequestResponse,
    ApiNotFoundResponse,
    ApiPayloadTooLargeResponse,
    ApiUnsupportedMediaTypeResponse,
    ApiTooManyRequestsResponse,
    ApiInternalServerErrorResponse,
} from '@nestjs/swagger';

import { PublicTenantResolverService } from './public-tenant-resolver.service.js';
import { PublicCatalogService } from './public-catalog.service.js';

import { PublicTenantResponseDto } from './dto/public-tenant-response.dto.js';
import { PublicLocationResponseDto } from './dto/public-location-response.dto.js';
import { PublicExtraServiceResponseDto } from './dto/public-extra-service-response.dto.js';
import { PublicErrorResponseDto } from './dto/public-error-response.dto.js';

import { PublicExceptionFilter } from './errors/public-exception.filter.js';
import { PublicRateLimitGuard } from './rate-limit/public-rate-limit.guard.js';
import { PublicTenantRateLimitService } from './rate-limit/public-tenant-rate-limit.service.js';

@ApiTags('Public Catalog')

@ApiParam({
    name: 'slug',
    type: String,
    example: 'atlas-rent-a-car',
    description: 'Unique public identifier of the rental company.',
    required: true,
    schema: {
        type: 'string',
        pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    },
})

@ApiBadRequestResponse({
    description: 'Malformed or invalid request.',
    type: PublicErrorResponseDto,
})

@ApiNotFoundResponse({
    description: 'Tenant does not exist or is not publicly available.',
    type: PublicErrorResponseDto,
})

@ApiPayloadTooLargeResponse({
    description: 'Request payload exceeds the permitted limit.',
    type: PublicErrorResponseDto,
})

@ApiUnsupportedMediaTypeResponse({
    description: 'Unsupported request charset or content encoding.',
    type: PublicErrorResponseDto,
})

@ApiTooManyRequestsResponse({
    description: 'The public IP or tenant rate limit has been exceeded.',
    type: PublicErrorResponseDto,
    headers: {
        'Retry-After': {
            description: 'Number of seconds before retrying the request.',
            schema: {
                type: 'integer',
                minimum: 0,
                example: 60,
            },
        },
    },
})

@ApiInternalServerErrorResponse({
    description: 'An unexpected server error.',
    type: PublicErrorResponseDto,
})

@Controller('public/:slug')
@UseFilters(PublicExceptionFilter)
@UseGuards(PublicRateLimitGuard)
export class PublicCatalogController {

    constructor(
        private readonly resolver: PublicTenantResolverService,
        private readonly catalog: PublicCatalogService,
        private readonly tenantRateLimit: PublicTenantRateLimitService,
    ) {}

    @Get('tenant')
    @ApiOperation({
        summary: 'Get public tenant information.',
        description: 'Returns publicly available rental company information. Authentication is not required.',
        security: [],
    })
    @ApiOkResponse({
        description: 'Public tenant information retrieved successfully.',
        type: PublicTenantResponseDto,
    })
    async getTenant(
        @Param('slug') slug: string,
    ): Promise<PublicTenantResponseDto> {

        const context = await this.resolver.resolveBySlug(slug);

        await this.tenantRateLimit.checkLimit(context.tenantId);

        return this.catalog.getTenant(context);
    }

    @Get('locations')
    @ApiOperation({
        summary: 'Get public tenant locations.',
        description: 'Returns active, non-deleted locations that allow pickup or return. Authentication is not required.',
        security: [],
    })
    @ApiOkResponse({
        description: 'Public locations retrieved successfully.',
        type: PublicLocationResponseDto,
        isArray: true,
    })
    async findLocations(
        @Param('slug') slug: string,
    ): Promise<PublicLocationResponseDto[]> {

        const context = await this.resolver.resolveBySlug(slug);

        await this.tenantRateLimit.checkLimit(context.tenantId);

        return this.catalog.findLocations(context);
    }

    @Get('extra-services')
    @ApiOperation({
        summary: 'Get public tenant extra services.',
        description: 'Returns active, non-deleted extra services offered by the rental company. Authentication is not required.',
        security: [],
    })
    @ApiOkResponse({
        description: 'Public extra services retrieved successfully.',
        type: PublicExtraServiceResponseDto,
        isArray: true,
    })
    async findExtraServices(
        @Param('slug') slug: string,
    ): Promise<PublicExtraServiceResponseDto[]> {

        const context = await this.resolver.resolveBySlug(slug);

        await this.tenantRateLimit.checkLimit(context.tenantId);

        return this.catalog.findExtraServices(context);
    }
}