import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, IsEnum, IsOptional, MaxLength, IsBoolean, ValidateIf, } from 'class-validator';
import { LocationType } from '../../../generated/prisma/client.js';

export class CreateLocationDto {
    @ApiProperty({
        example: 'Esenboğa Havalimanı',
        minLength: 1,
        maxLength: 120,
    })
    //Gelen veriyi doğrulamadan önce dönüştürür
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @Length(1, 120)
    name!: string;

    @ApiProperty({
        enum: LocationType,
        example: LocationType.AIRPORT,
    })
    @IsEnum(LocationType)
    type!: LocationType;

    @ApiPropertyOptional({
        example: 'Ankara, Türkiye',
        maxLength: 500,
        nullable: true,
    })

    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsOptional()
    @IsString()
    @MaxLength(500)
    address?: string | null;
    
    @ApiPropertyOptional({
        example: true,
        default: true,
    })

    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    isActive?: boolean;

    @ApiPropertyOptional({
        example: true,
        default: true,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    allowsPickup?: boolean;

    @ApiPropertyOptional({
        example: true,
        default: true,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    allowsReturn?: boolean;





}