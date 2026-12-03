import {
    Controller,
    Req,
    UseGuards,
    Post,
    Body,
    Get,
    Query,
    Param,
    Patch,
    Delete,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiTags,
    ApiOperation,
    ApiResponse,
} from '@nestjs/swagger';

import {
    TenantJwtAuthGuard,
    type TenantAuthenticatedRequest,
} from '../auth/guards/tenant-jwt-auth.guard.js';

import { getTenantAuthContext } from '../auth/tenant-auth-context.js';
import { LocationsService } from './locations.service.js';
import { CreateLocationDto } from './dto/create-location.dto.js';
import { TenantLocationResponseDto } from './dto/location-response.dto.js';
import { ListLocationsQueryDto } from './dto/list-locations-query.dto.js';
import { TenantLocationListResponseDto } from './dto/location-list-response.dto.js';
import { UpdateLocationDto } from './dto/update-location.dto.js';

@ApiTags('Tenant Locations')
@ApiBearerAuth()
@UseGuards(TenantJwtAuthGuard)
@Controller('tenant/locations')
export class LocationsController {
    constructor(
        private readonly locationsService: LocationsService,
    ) { }

    @Post()
    @ApiOperation({
        summary: 'Create a location for the authenticated tenant',
    })
    @ApiResponse({
        status: 201,
        description: 'Location created successfully.',
        type: TenantLocationResponseDto,
    })
    @ApiResponse({
        status: 400,
        description: 'Invalid location data.',
    })
    @ApiResponse({
        status: 401,
        description: 'Missing or invalid Tenant Admin session.',
    })
    async create(
        @Req() request: TenantAuthenticatedRequest,
        @Body() dto: CreateLocationDto,
    ): Promise<TenantLocationResponseDto> {

        //doğrulanmış oturum bilgilerini alır
        const auth = getTenantAuthContext(request);

        return this.locationsService.createForTenant(
            auth.tenantId,
            dto,
        );
    }


    @Get()
    @ApiOperation({
        summary: 'List locations for the authenticated tenant',
    })
    @ApiResponse({
        status: 200,
        description: 'Locations retrieved successfully.',
        type: TenantLocationListResponseDto,
    })
    @ApiResponse({
        status: 400,
        description: 'Invalid query parameters.',
    })
    @ApiResponse({
        status: 401,
        description: 'Missing or invalid Tenant Admin session.',
    })
    async findAll(
        @Req() request: TenantAuthenticatedRequest,
        @Query() query: ListLocationsQueryDto,
    ): Promise<TenantLocationListResponseDto> {

        const auth = getTenantAuthContext(request);

        return this.locationsService.findAllForTenant(
            auth.tenantId,
            query,
        );
    }


    @Get(':id')
    @ApiOperation({
        summary: 'Get a location for the authenticated tenant',
    })
    @ApiResponse({
        status: 200,
        description: 'Location retrieved successfully.',
        type: TenantLocationResponseDto,
    })
    @ApiResponse({
        status: 401,
        description: 'Missing or invalid Tenant Admin session.',
    })
    @ApiResponse({
        status: 404,
        description: 'Location not found.',
    })
    async findOne(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string,
    ): Promise<TenantLocationResponseDto> {

        const auth = getTenantAuthContext(request);

        return this.locationsService.findOneForTenant(
            auth.tenantId,
            id,
        );
    }

    @Patch(':id')
    @ApiOperation({
        summary: 'Update a location for the authenticated tenant',
    })
    @ApiResponse({
        status: 200,
        description: 'Location updated successfully.',
        type: TenantLocationResponseDto,
    })
    @ApiResponse({
        status: 400,
        description: 'Invalid or empty update data.',
    })
    @ApiResponse({
        status: 401,
        description: 'Missing or invalid Tenant Admin session.',
    })
    @ApiResponse({
        status: 404,
        description: 'Location not found.',
    })
    async update(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string, //hangi lokasyonu güncellicez
        @Body() dto: UpdateLocationDto,
    ): Promise<TenantLocationResponseDto> {

        const auth = getTenantAuthContext(request);

        return this.locationsService.updateForTenant(
            auth.tenantId,
            id,
            dto,
        );
    }


    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({
        summary: 'Delete a location for the authenticated tenant',
        description:
            'Hard deletes unreferenced locations and soft deletes locations referenced by reservations.',
    })
    @ApiResponse({
        status: 204,
        description: 'Location deleted successfully.',
    })
    @ApiResponse({
        status: 401,
        description: 'Missing or invalid Tenant Admin session.',
    })
    @ApiResponse({
        status: 404,
        description: 'Location not found.',
    })
    @ApiResponse({
        status: 409,
        description: 'Location deletion conflict.',
    })
    async delete(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string,
    ): Promise<void> {

        const auth = getTenantAuthContext(request);

        await this.locationsService.deleteForTenant(
            auth.tenantId,
            id,
        );
    }
}