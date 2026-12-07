import type { INestApplication } from '@nestjs/common';
import { json, urlencoded } from 'express';

import { createPublicBodyParsers } from './public-body-parser.js';
import { publicBodyParserErrorHandler } from './public-body-parser-error.handler.js';

export function configureRequestBodyParsers(
    app: INestApplication,
): void {
    app.use('/public', ...createPublicBodyParsers());

    app.use('/public', publicBodyParserErrorHandler);

    app.use(json());

    app.use(urlencoded({ extended: true }));
}