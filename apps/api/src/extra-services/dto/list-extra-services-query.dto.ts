import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsInt, Min, Max, IsString, MaxLength, IsOptional, IsEnum, IsBoolean, ValidateIf, IsIn } from 'class-validator';
import { ExtraServicePricingType, VehicleCurrency } from '../../../generated/prisma/enums.js';

//URL üzerinden gelen Query parametrelerini doğrulayacağız
export class ListExtraServicesQueryDto {

    @ApiPropertyOptional({
        description: 'Page number for pagination.',
        example: 1,
        default: 1,
        minimum: 1,
        maximum: 100000,
        type: Number,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100000)
    page: number = 1;

    @ApiPropertyOptional({
        description: 'Maximum number of extra services per page.',
        example: 20,
        default: 20,
        minimum: 1,
        maximum: 100,
        type: Number,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;

    @ApiPropertyOptional({
        type: String,
        description: 'Search by extra service name or description.',
        example: 'Baby Seat',
        maxLength: 100,
    })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @ApiPropertyOptional({
        enum: ExtraServicePricingType,
        example: ExtraServicePricingType.PER_DAY,
        description: 'Filter extra services by pricing type.',
    })
    @IsOptional()
    @IsEnum(ExtraServicePricingType)
    pricingType?: ExtraServicePricingType;

    @ApiPropertyOptional({
        enum: VehicleCurrency,
        description: 'Filter extra services by currency.',
        example: VehicleCurrency.TRY,
    })
    @IsOptional()
    @IsEnum(VehicleCurrency)
    currency?: VehicleCurrency;

    @ApiPropertyOptional({
        description: 'Filter extra services by active status.',
        example: true,
    })
    @Transform(({ value }) => {
        if (value === 'true') return true;
        if (value === 'false') return false;

        return value;
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    isActive?: boolean;

    @ApiPropertyOptional({
        description: 'Field used to sort extra services.',
        default: 'createdAt',
        enum: ['name', 'price', 'createdAt'],
        example: 'createdAt',
        type: String,
    })
    @IsIn(['name', 'price', 'createdAt'])
    sortBy: 'name' | 'price' | 'createdAt' = 'createdAt';


    @ApiPropertyOptional({
        description: 'Sort order of the results.',
        default: 'desc',
        enum: ['asc', 'desc'],
        example: 'desc',
        type: String,
    })
    @IsIn(['asc', 'desc'])
    sortOrder: 'asc' | 'desc' = 'desc';
}