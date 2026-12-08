import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { configureRequestBodyParsers } from './public-tenant/request-size/configure-request-body-parsers.js';
import { configureTrustedProxy } from './public-tenant/security/configure-trusted-proxy.js';

async function bootstrap() {

    const app = await NestFactory.create<NestExpressApplication>(
        AppModule,
        {
            bodyParser: false,
        },
    );

    configureTrustedProxy(app);

    configureRequestBodyParsers(app);

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    const swaggerConfig = new DocumentBuilder()
        .setTitle('RentACar API')
        .setDescription(
            'RentACar multi-tenant car rental platform API documentation.',
        )
        .setVersion('1.0.0')
        .addBearerAuth()
        .build();

    const documentFactory = () =>
        SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('api', app, documentFactory);

    await app.listen(process.env.PORT ?? 3001);
}

await bootstrap();