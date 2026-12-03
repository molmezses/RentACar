import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { LocationsController } from './locations.controller.js';
import { LocationsService } from './locations.service.js';

@Module({
    imports: [
        PrismaModule,
        AuthModule,
    ],
    controllers: [LocationsController],
    providers: [LocationsService],
})
export class LocationsModule {}