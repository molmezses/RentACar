
import { Module } from "@nestjs/common";

import { PrismaModule } from "../../prisma/prisma.module.js";
import { PublicTenantModule } from "../../public-tenant/public-tenant.module.js";
import { PublicRateLimitModule } from "../../public-tenant/rate-limit/public-rate-limit.module.js";

import { AvailabilityModule } from "../availability/availability.module.js";

import { PricingService } from "./pricing.service.js";
import { PublicQuoteController } from "./public-quote.controller.js";

@Module({
  imports: [
    PrismaModule,
    PublicTenantModule,
    PublicRateLimitModule,
    AvailabilityModule,
  ],
  controllers: [PublicQuoteController],
  providers: [PricingService],
  exports: [PricingService],
})
export class PricingModule {}
