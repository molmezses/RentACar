
import { Module } from '@nestjs/common';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { PrismaModule } from './prisma/prisma.module.js';
import { TenantsModule } from './tenants/tenants.module.js';
import { TenantApplicationsModule } from './tenant-applications/tenant-applications.module.js';
import { AuthModule } from './auth/auth.module.js';
import { InvitationDeliveryModule } from './invitation-delivery/invitation-delivery.module.js';
import { VehiclesModule } from './vehicles/vehicles.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { ExtraServicesModule } from './extra-services/extra-services.module.js';
import { PublicTenantModule } from './public-tenant/public-tenant.module.js';
import { AvailabilityModule } from "./reservations/availability/availability.module.js";
import { PricingModule } from "./reservations/pricing/pricing.module.js";
import { ReservationOutboxModule } from './reservations/outbox/reservation-outbox.module.js';
import { ReservationCreateModule } from './reservations/create/reservation-create.module.js';

@Module({
  imports: [
    PrismaModule,
    TenantsModule,
    TenantApplicationsModule,
    AuthModule,
    InvitationDeliveryModule,
    VehiclesModule,
    LocationsModule,
    ExtraServicesModule,
    PublicTenantModule,
    AvailabilityModule,
    PricingModule,
    ReservationOutboxModule,
    ReservationCreateModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
