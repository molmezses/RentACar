//lokasyonları listelerken frontende sayfalama bilgilerini göndermek için oluşturduk
import { ApiProperty } from '@nestjs/swagger';
import { TenantLocationResponseDto } from './location-response.dto.js';

export class LocationPaginationDto {

    @ApiProperty({
        example: 1,
    })
    page!: number;

    @ApiProperty({
        example: 20,
    })
    limit!: number;

    @ApiProperty({
        example: 45,
    })
    total!: number;

    @ApiProperty({
        example: 3
    })
    totalPages!: number;

}

export class TenantLocationListResponseDto {
    @ApiProperty({
        example: [TenantLocationResponseDto],
    })
    items!: TenantLocationResponseDto[];

    @ApiProperty({
        example: LocationPaginationDto,
    })
    pagination!: LocationPaginationDto;
}