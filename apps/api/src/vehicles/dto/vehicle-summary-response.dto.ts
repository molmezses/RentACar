import { ApiProperty } from "@nestjs/swagger";

export class VehicleSummaryResponseDto {
    @ApiProperty({
        type: "integer",
        minimum:0,
        example:12,
        description: "Tenant'a ait toplam araç sayısı.",
    })
    totalVehicles!: number ;

    @ApiProperty({
        type:"integer",
        minimum:0,
        example:9,
        description: "ACTIVE filo durumundaki araç sayısı.",
    })
    activeVehicles!: number;

    @ApiProperty({
        type:"integer",
        minimum:0,
        example:3,
        description: "INACTIVE filo durumundaki toplam araç sayısı.",
    })
    inactiveVehicles!: number;
}