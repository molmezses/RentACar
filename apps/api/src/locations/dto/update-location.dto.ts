import { PartialType } from '@nestjs/swagger';
import { CreateLocationDto } from './create-location.dto.js';
import { BadRequestException } from '@nestjs/common';

export class UpdateLocationDto extends PartialType(CreateLocationDto, {
    skipNullProperties: false,
}) {}

export function assertNonEmptyLocationUpdate(
    dto: UpdateLocationDto,
): void {
    if (!Object.values(dto).some(value => value !== undefined)){
        throw new BadRequestException(
            'At least one location field must be provided.',
        );
    }
}