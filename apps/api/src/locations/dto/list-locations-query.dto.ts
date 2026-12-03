import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsInt, Min, Max, IsString, MaxLength, IsOptional, IsEnum, IsBoolean, ValidateIf, IsIn } from 'class-validator';
import { LocationType } from '../../../generated/prisma/enums.js';

//URL üzerinden gelen Query parametrelerini doğrulayacağız
export class ListLocationsQueryDto {
    @ApiPropertyOptional({
        description: 'Page number',
        example: 1,
        default: 1,
        minimum: 1,
        maximum: 100000,
        type: Number,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100000)
    page: number = 1;

    @ApiPropertyOptional({
        description: 'Number of locations per page',
        example: 20,
        default: 20,
        minimum: 1,
        maximum: 100,
        type: Number,
    })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;

    @ApiPropertyOptional({
        description: 'Search locations by name or address',
        example: 'Ankara',
        maxLength: 100,
    })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;


    @ApiPropertyOptional({
        enum: LocationType,
        example: LocationType.AIRPORT,
    })
    @IsOptional()
    @IsEnum(LocationType)
    type?: LocationType;

    //Burda url den gelen isActive değeri string dönüşüm için @Type(() => Boolean) bu yöntemi kullanmıyoruz çünkü  Javascriptte Boolean("true")-> true Boolean("false") -> true buyüzden kendi dönüşümümmüzü yaptık
    @ApiPropertyOptional({
        description: 'Filter locations by active status',
        example: true,
        type: Boolean,
    })
    @Transform(({ value }) => {
        if (value === 'true') return true;
        if (value === 'false') return false;

        return value;
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    isActive?: boolean;

    @ApiPropertyOptional({
        description: 'Field to sort locations by',
        enum: ['name', 'createdAt'],
        default: 'createdAt',
    })
    @IsIn(['name', 'createdAt'])
    sortBy: 'name' | 'createdAt' = 'createdAt';

    @ApiPropertyOptional({
        description: 'Sort direction',
        enum: ['asc', 'desc'],     //swaggerdaki seçenekleri gösteriyoruz
        default: 'desc',
    })
    @IsIn(['asc', 'desc'])   //Gelen http isteğini doğrular
    sortOrder: 'asc' | 'desc' = 'desc';




}