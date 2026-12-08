import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PublicTenantResolverService } from "./public-tenant-resolver.service.js";
import { PublicCatalogService } from "./public-catalog.service.js";
import { PublicCatalogController } from "./public-catalog.controller.js";
import { PublicRateLimitModule } from './rate-limit/public-rate-limit.module.js';

@Module({
    imports: [
        PrismaModule,
        PublicRateLimitModule,
    ],
    controllers: [PublicCatalogController], //http isteklerini karşılayan controllerı kaydeder
    providers: [PublicTenantResolverService, PublicCatalogService],  //iş mantığını gerçekleştiren servisleri kaydeder
    exports: [PublicTenantResolverService],
})
export class PublicTenantModule { }