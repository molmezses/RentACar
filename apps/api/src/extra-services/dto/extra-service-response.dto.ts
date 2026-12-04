import { ApiProperty } from '@nestjs/swagger';
import { ExtraServicePricingType, VehicleCurrency } from '../../../generated/prisma/enums.js';

export class TenantExtraServiceResponseDto {

    @ApiProperty({
        example: 'extra-123',
        description: 'Unique identifier of the extra service.',
    })
    id!: string;

    @ApiProperty({
        example: 'Baby Seat',
        description: 'Name of the extra service.',
    })
    name!: string;

    @ApiProperty({
        example: 'Child safety seat',
        description: 'Optional description of the extra service.',
        nullable: true,
        type: String,
    })
    description!: string | null

    @ApiProperty({
        enum: ExtraServicePricingType,
        example: ExtraServicePricingType.PER_DAY,
        description: 'Pricing type of the extra service.',
    })
    pricingType!: ExtraServicePricingType;

    @ApiProperty({
        example: '150.00',
        description: 'Unit price as a decimal string.',
        type: String,
    })
    price!: string;

    @ApiProperty({
        enum: VehicleCurrency,
        example: VehicleCurrency.TRY,
        description: 'Currency of the extra service price.',
    })
    currency!: VehicleCurrency;

    @ApiProperty({
        example: 2,
        description: 'Maximum selectable quantity per reservation.',
    })
    maxQuantity!: number;

    @ApiProperty({
        example: true,
        description: 'Whether the extra service is active.'
    })
    isActive!: boolean;

    @ApiProperty({
        example: '2026-12-04T10:00:00.000Z',
        description: 'Date and time when the extra service was created.',
        format: 'date-time',
    })
    createdAt!: string;

    @ApiProperty({
        example: '2026-12-04T10:00:00.000Z',
        description: 'Date and time when the extra service was last updated.',
        format: 'date-time',
    })
    updatedAt!: string;
}