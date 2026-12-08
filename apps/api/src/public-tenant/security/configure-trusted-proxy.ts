import type { NestExpressApplication } from '@nestjs/platform-express';

export function configureTrustedProxy(
    app: NestExpressApplication,
): void {
    app.set('trust proxy', false);
}