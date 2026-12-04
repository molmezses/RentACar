//ek servisleri listelerken frontende sayfalama bilgilerini göndermek için oluşturduk
import { ApiProperty } from "@nestjs/swagger";
import { TenantExtraServiceResponseDto } from "./extra-service-response.dto.js";

export class ExtraServicePaginationDto {

    @ApiProperty({
        example: 1,
        description: 'Current page number',
    })
    page!: number;

    @ApiProperty({
        example: 20,
        description: 'Maximum number of items per page.',
    })
    limit!: number;

    @ApiProperty({
        example: 45,
        description: 'Total number of matching extra services.',
    })
    total!: number;

    @ApiProperty({
        example: 3,
        description: 'Total number of pages.',
    })
    totalPages!: number;
}

export class TenantExtraServiceListResponseDto {
    @ApiProperty({
        type: [TenantExtraServiceResponseDto],
        description: 'List of extra services.',
    })
    items!: TenantExtraServiceResponseDto[];

    @ApiProperty({
        type: ExtraServicePaginationDto,
        description: 'Pagination metadata.',
    })
    pagination!: ExtraServicePaginationDto;
}