import { PartialType } from '@nestjs/swagger';
import { CreateExtraServiceDto } from './create-extra-service.dto.js';
import { BadRequestException } from '@nestjs/common';

export class UpdateExtraServiceDto extends PartialType(CreateExtraServiceDto, {
    skipNullProperties: false,
}) { }

export function assertNonEmptyExtraServiceUpdate(
    dto: UpdateExtraServiceDto,
): void { //Dönüş tipi void
    if (!Object.values(dto).some(value => value !== undefined)) {
        throw new BadRequestException( //Hiçbir tanımlı değer yoksa BadRequestException fırlat
            'At least one extra service field must be provided.'
        );
    }
}