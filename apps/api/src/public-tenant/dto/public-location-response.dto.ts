import { ApiProperty } from "@nestjs/swagger";
import { LocationType } from "../../../generated/prisma/enums.js";

export class PublicLocationResponseDto {

    @ApiProperty({
        example: 'clocation123',
        description: 'Unique identifier of the location.',
    })
    id!: string;

    @ApiProperty({
        example: 'Ankara Airport',
        description: 'Public display name of the location.',
    })
    name!: string;

    @ApiProperty({
        example: LocationType.AIRPORT,
        description: 'Type of the rental location.',
        enum: LocationType,
    })
    type!: LocationType;

    @ApiProperty({
        example: 'Ankara, Türkiye',
        description: 'Public address of the location.',
        nullable: true,
        type: String,
    })
    address!: string | null;

    @ApiProperty({
        example: true,
        description: 'Indicates whether vehicle pickup is available.',
    })
    allowsPickup!: boolean;

    @ApiProperty({
        example: true,
        description: 'Indicates whether vehicle return is available.',
    })
    allowsReturn!: boolean;

    @ApiProperty({
        example: 'Europe/Istanbul',
        description: 'Optional IANA time zone of the location.',
        nullable: true,
        type: String,
    })
    timeZone!: string | null;
}