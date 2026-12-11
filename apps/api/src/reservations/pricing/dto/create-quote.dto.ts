import {
  ApiProperty,
  ApiPropertyOptional,
} from "@nestjs/swagger";

import { Type } from "class-transformer";

import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";

import { QuoteExtraSelectionDto } from "./quote-extra-selection.dto.js";

export class CreateQuoteDto {
  @ApiProperty({ example: "vehicle-123" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  vehicleId!: string;

  @ApiProperty({ example: "location-1" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  pickupLocationId!: string;

  @ApiProperty({ example: "location-2" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  returnLocationId!: string;

  @ApiProperty({
    example: "2027-01-10T13:00:00+03:00",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  pickupAt!: string;

  @ApiProperty({
    example: "2027-01-13T13:00:00+03:00",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  returnAt!: string;

  @ApiPropertyOptional({
    type: [QuoteExtraSelectionDto],
    maxItems: 20,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => QuoteExtraSelectionDto)
  extras?: QuoteExtraSelectionDto[];
}
