//rezervasyon oluşturmak için gönderilen request body'nin tamamını doğrular
import {
    ApiProperty,
    ApiPropertyOptional,
} from '@nestjs/swagger';

import {
    IsString,
    Length,
    Matches,
    IsDefined,
    IsObject,
    ValidateNested,
    ValidateIf,
    IsArray,
    ArrayMaxSize,
    ArrayUnique,
} from 'class-validator';

import {
    Transform,
    Type,
} from 'class-transformer';

import {
    ReservationCustomerDto,
} from './reservation-customer.dto.js';

import {
    QuoteExtraSelectionDto,
} from '../../pricing/dto/quote-extra-selection.dto.js';

export class CreateReservationDto {

    @ApiProperty({
        example: 'vehicle-123',
        minLength: 1,
        maxLength: 128,
    })
    @IsString()
    @Length(1, 128)
    @Matches(/\S/)
    vehicleId!: string;

    @ApiProperty({
        example: 'location-1',
        minLength: 1,
        maxLength: 128,
    })
    @IsString()
    @Length(1, 128)
    @Matches(/\S/)
    pickupLocationId!: string;

    @ApiProperty({
        example: 'location-2',
        minLength: 1,
        maxLength: 128,
    })
    @IsString()
    @Length(1, 128)
    @Matches(/\S/)
    returnLocationId!: string;

    @ApiProperty({
        example: '2027-01-10T10:00:00+03:00',
        minLength: 1,
        maxLength: 64,
    })
    @IsString()
    @Length(1, 64)
    @Matches(/\S/)
    pickupAt!: string;

    @ApiProperty({
        example: '2027-01-13T10:00:00+03:00',
        minLength: 1,
        maxLength: 64,
    })
    @IsString()
    @Length(1, 64)
    @Matches(/\S/)
    returnAt!: string;

    @ApiProperty({
        type: ReservationCustomerDto,
    })
    @IsDefined()
    @IsObject()
    @ValidateNested()
    @Type(() => ReservationCustomerDto)
    customer!: ReservationCustomerDto;

    @ApiProperty({
        example: 'example-signed-token',
        minLength: 1,
        maxLength: 8192,
    })
    @IsString()
    @Length(1, 8192)
    @Matches(/\S/)
    quoteToken!: string;

    @ApiPropertyOptional({
        example: 'TK1234',
        minLength: 1,
        maxLength: 32,
    })
    @ValidateIf((_, value) => value !== undefined)
    @Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @Length(1, 32)
    flightNumber?: string;

    @ApiPropertyOptional({
        type: [QuoteExtraSelectionDto],
        maxItems: 20,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsArray()
    @ArrayMaxSize(20)
    @IsObject({ each: true })
    @ArrayUnique((extra: unknown) => {
        if (
            typeof extra === 'object' &&
            extra !== null &&
            'extraServiceId' in extra
        ) {
            return extra.extraServiceId;
        }

        return extra;
    })
    @ValidateNested({ each: true })
    @Type(() => QuoteExtraSelectionDto)
    extras?: QuoteExtraSelectionDto[];
}