
import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { PublicTenantModule } from "../../public-tenant/public-tenant.module.js";
import { PublicRateLimitModule } from "../../public-tenant/rate-limit/public-rate-limit.module.js";

import { AvailabilityService } from "./availability.service.js";

import { PublicAvailabilityController } from "./public-availability.controller.js";

@Module({
  imports: [
    PrismaModule,
    PublicTenantModule,
    PublicRateLimitModule,
  ],
  providers: [AvailabilityService],
  exports: [AvailabilityService],
  controllers: [PublicAvailabilityController],
})
export class AvailabilityModule {}
