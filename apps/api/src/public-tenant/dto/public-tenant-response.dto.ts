import { ApiProperty } from "@nestjs/swagger";

export class PublicTenantResponseDto{

    @ApiProperty({
        example: 'atlas-rent-a-car',
        description: 'Unique public URL identifier of the tenant.',
    })
    slug!: string;

    @ApiProperty({
        example: 'Atlas Rent A Car',
        description: 'Public display name of the rental company.',
    })
    name!: string;

    @ApiProperty({
        example: 'Europe/Istanbul',
        description: 'IANA time zone used by the tenant for reservation operations.',
    })
    timeZone!: string;
}