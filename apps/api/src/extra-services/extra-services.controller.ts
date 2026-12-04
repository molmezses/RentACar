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
    ApiParam,
    ApiOperation,
    ApiCreatedResponse,
    ApiBadRequestResponse,
    ApiUnauthorizedResponse,
    ApiOkResponse,
    ApiNotFoundResponse,
    ApiNoContentResponse,
    ApiConflictResponse,
} from '@nestjs/swagger';

import {
    TenantJwtAuthGuard,
    type TenantAuthenticatedRequest,
} from '../auth/guards/tenant-jwt-auth.guard.js';

import { getTenantAuthContext } from '../auth/tenant-auth-context.js';
import { ExtraServicesService } from './extra-services.service.js';
import { CreateExtraServiceDto } from './dto/create-extra-service.dto.js';
import { TenantExtraServiceResponseDto } from './dto/extra-service-response.dto.js';
import { ListExtraServicesQueryDto } from './dto/list-extra-services-query.dto.js';
import { TenantExtraServiceListResponseDto } from './dto/extra-service-list-response.dto.js';
import { UpdateExtraServiceDto } from './dto/update-extra-service.dto.js';

@ApiTags('Tenant Extra Services')
@ApiBearerAuth()
@UseGuards(TenantJwtAuthGuard)
@Controller('tenant/extra-services')
export class ExtraServicesController {
    constructor(
        private readonly extraServicesService: ExtraServicesService,
    ) { }

    @Post()
    @ApiOperation({
        summary: 'Create an extra service',
    })
    @ApiCreatedResponse({
        description: 'Extra service created successfully.',
        type: TenantExtraServiceResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Invalid extra service data.',
    })
    @ApiUnauthorizedResponse({
        description: 'Authentication required.',
    })
    async create(
        @Req() request: TenantAuthenticatedRequest,
        @Body() dto: CreateExtraServiceDto,
    ): Promise<TenantExtraServiceResponseDto> {

        //doğrulanmış oturum bilgilerini alır
        const auth = getTenantAuthContext(request);

        return this.extraServicesService.createForTenant(
            auth.tenantId,
            dto
        );
    }

    @Get()
    @ApiOperation({
        summary: 'List extra services',
    })
    @ApiOkResponse({
        description: 'Extra services retrieved successfully.',
        type: TenantExtraServiceListResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Invalid query parameters.',
    })
    @ApiUnauthorizedResponse({
        description: 'Authentication required.',
    })
    async findAll(
        @Req() request: TenantAuthenticatedRequest,
        @Query() query: ListExtraServicesQueryDto,
    ): Promise<TenantExtraServiceListResponseDto> {

        const auth = getTenantAuthContext(request);

        return this.extraServicesService.findAllForTenant(
            auth.tenantId,
            query,
        );
    }

    @Get(':id')
    @ApiOperation({
        summary: 'Get extra service details',
    })
    @ApiParam({
        name: 'id',
        description: 'Extra service ID',
        type: String,
        required: true,
    })
    @ApiOkResponse({
        description: 'Extra service retrieved successfully.',
        type: TenantExtraServiceResponseDto,
    })
    @ApiUnauthorizedResponse({
        description: 'Authentication required.',
    })
    @ApiNotFoundResponse({
        description: 'Extra service not found.',
    })
    async findOne(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string,
    ): Promise<TenantExtraServiceResponseDto> {

        // Doğrulanmış oturum bilgilerini alır
        const auth = getTenantAuthContext(request);

        return this.extraServicesService.findOneForTenant(
            auth.tenantId,
            id,
        );
    }

    @Patch(':id')
    @ApiOperation({
        summary: 'Update an extra service.',
    })
    @ApiParam({
        name: 'id',
        description: 'Extra service ID',
        type: String,
        required: true,
    })
    @ApiOkResponse({
        description: 'Extra service updated successfully.',
        type: TenantExtraServiceResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Invalid extra service update data.',
    })
    @ApiUnauthorizedResponse({
        description: 'Authentication required.',
    })
    @ApiNotFoundResponse({
        description: 'Extra service not found.',
    })
    async update(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string, //hangi ek hizmeti güncellicez
        @Body() dto: UpdateExtraServiceDto,
    ): Promise<TenantExtraServiceResponseDto> {

        const auth = getTenantAuthContext(request);

        return this.extraServicesService.updateForTenant(
            auth.tenantId,
            id,
            dto,
        );
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({
        summary: 'Delete an extra service',
    })
    @ApiParam({
        name: 'id',
        description: 'Extra service ID',
        type: String,
        required: true,
    })
    @ApiNoContentResponse({
        description: 'Extra service deleted successfully.',
    })
    @ApiUnauthorizedResponse({
        description: 'Authentication required.',
    })
    @ApiNotFoundResponse({
        description: 'Extra service not found.',
    })
    @ApiConflictResponse({
        description: 'Extra service cannot be deleted because it is referenced by another record.'
    })
    async remove(
        @Req() request: TenantAuthenticatedRequest,
        @Param('id') id: string,
    ): Promise<void> {
        const auth = getTenantAuthContext(request);

        await this.extraServicesService.deleteForTenant(
            auth.tenantId,
            id,
        );
    }
}
