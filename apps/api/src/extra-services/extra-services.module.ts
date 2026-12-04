import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ExtraServicesService } from './extra-services.service.js';
import { ExtraServicesController } from './extra-services.controller.js';

@Module({
    imports: [
        PrismaModule,
        AuthModule,
    ],
    controllers: [ExtraServicesController],
    providers: [ExtraServicesService],
})
export class ExtraServicesModule {}