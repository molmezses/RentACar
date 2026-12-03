import { ApiProperty } from '@nestjs/swagger';
import { LocationType } from '../../../generated/prisma/enums.js';

export class TenantLocationResponseDto {
    @ApiProperty({
        example: 'clx123abc',
    })
    id!: string;

    @ApiProperty({
        example: 'Esenboğa Havalimanı',
    })
    name!: string;

    @ApiProperty({
        enum: LocationType,
        example: LocationType.AIRPORT,
    })
    type!: LocationType;

    @ApiProperty({
        example: 'Ankara, Türkiye',
        type: String,
        nullable: true,
    })
    address!: string | null;

    @ApiProperty({
        example: true,
    })
    isActive!: boolean;

    @ApiProperty({
        example: true,
    })
    allowsPickup!: boolean;

    @ApiProperty({
        example: true,
    })
    allowsReturn!: boolean;

    @ApiProperty({
        example: '2026-12-02T10:00:00.000Z',
        format: 'date-time',
    })
    createdAt!: string;

    @ApiProperty({
        example: '2026-12-02T10:00:00.000Z',
        format: 'date-time',
    })
    updatedAt!: string;

}