import {
    ApiProperty,
    ApiPropertyOptional,
} from '@nestjs/swagger';

import {
    IsString,
    Length,
    MaxLength,
    IsOptional,
    IsEnum,
    Matches,
    IsInt,
    Min,
    Max,
    IsBoolean,
    ValidateIf,
} from 'class-validator';

import { Transform } from 'class-transformer';

import {
    ExtraServicePricingType,
    VehicleCurrency,
} from '../../../generated/prisma/client.js';

export class CreateExtraServiceDto {

    @ApiProperty({
        example: 'Baby Seat',
        minLength: 1,
        maxLength: 120,
    })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @IsString()
    @Length(1, 120)
    name!: string;

    @ApiPropertyOptional({
        example: 'Child safety seat',
        maxLength: 500,
        type: String,
        nullable: true,
    })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string | null;

    @ApiProperty({
        enum: ExtraServicePricingType,
        example: ExtraServicePricingType.PER_DAY,
    })
    @IsEnum(ExtraServicePricingType)
    pricingType!: ExtraServicePricingType;

    @ApiProperty({
        example: '150.00',
        type: String,
    })
    @IsString()
    @Matches(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/)
    price!: string;

    @ApiProperty({
        enum: VehicleCurrency,
        example: VehicleCurrency.TRY,
    })
    @IsEnum(VehicleCurrency)
    currency!: VehicleCurrency;

    @ApiPropertyOptional({
        type: Number,
        example: 2,
        default: 1,
        minimum: 1,
        maximum: 2147483647,
        nullable: false,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsInt()
    @Min(1)
    @Max(2147483647)
    maxQuantity?: number;

    @ApiPropertyOptional({
        type: Boolean,
        default: true,
        example: true,
    })
    @ValidateIf((_, value) => value !== undefined) //sadece undefined geldiğinde doğrulama atlansın
    @IsBoolean()
    isActive?: boolean;
}