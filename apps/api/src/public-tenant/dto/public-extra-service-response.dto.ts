import { ApiProperty } from "@nestjs/swagger";
import { ExtraServicePricingType, VehicleCurrency } from "../../../generated/prisma/enums.js";

export class PublicExtraServiceResponseDto {

    @ApiProperty({
        example: 'cextra123',
        description: 'Unique identifier of the extra service.',
    })
    id!: string;

    @ApiProperty({
        example: 'Baby seat',
        description: 'Public display name of the extra service.',
    })
    name!: string;

    @ApiProperty({
        example: 'Child safety seat.',
        description: 'Public description of the extra service.',
        nullable: true,
        type: String,
    })
    description!: string | null;

    @ApiProperty({
        enum: ExtraServicePricingType,
        description: 'Pricing model applied to the extra service.',
        example: ExtraServicePricingType.PER_DAY,
    })
    pricingType!: ExtraServicePricingType;

    @ApiProperty({
        example: '150.00',
        description: 'Unit price represented as a decimal string.',
        type: String,
    })
    price!: string;

    @ApiProperty({
        enum: VehicleCurrency,
        description: 'Currency of the extra service price.',
        example: VehicleCurrency.TRY,
    })
    currency!: VehicleCurrency;

    @ApiProperty({
        type: 'integer',
        example: 2,
        description: 'Maximum selectable quantity per reservation.',
        minimum: 1,
    })
    maxQuantity!: number;
}