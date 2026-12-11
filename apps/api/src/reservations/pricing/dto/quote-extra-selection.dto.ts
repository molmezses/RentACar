import { ApiProperty } from "@nestjs/swagger";
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class QuoteExtraSelectionDto {
  @ApiProperty({ example: "extra-123" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  extraServiceId!: string;

  @ApiProperty({
    example: 2,
    minimum: 1,
    maximum: 1000,
  })
  @IsInt()
  @Min(1)
  @Max(1000)
  quantity!: number;
}
