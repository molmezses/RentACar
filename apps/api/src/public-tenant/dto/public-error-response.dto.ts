import { ApiProperty } from '@nestjs/swagger';

import { PublicErrorCode } from '../errors/public-error-code.js';

export class PublicErrorDto {

    @ApiProperty({
        enum: PublicErrorCode,
        description: 'Machine-readable public error code.',
        example: PublicErrorCode.RESOURCE_NOT_FOUND,
        nullable: false,
    })
    code!: PublicErrorCode;

    @ApiProperty({
        type: String,
        description: 'Human-readable public error message.',
        example: 'Resource not found.',
        nullable: false,
    })
    message!: string;
}

export class PublicErrorResponseDto {

    @ApiProperty({
        type: PublicErrorDto,
        description: 'Public API error details.',
        nullable: false,
    })
    error!: PublicErrorDto;
}