import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { PublicRateLimitGuard } from './public-rate-limit.guard.js';
import { PublicTenantRateLimitService } from './public-tenant-rate-limit.service.js';

@Module({
    imports: [//forRoot(): modülün temel yapılandırmasını belirlememizi sağlar
        ThrottlerModule.forRoot([
            { //100 istek 60 sn
                name: 'public',  //rate limiting politikasının adı
                ttl: 60_000,     //time to live
                limit: 100,      //max istek sayısı
            },
        ]),
    ],
    providers: [
        PublicRateLimitGuard,
        PublicTenantRateLimitService,
    ],
    exports: [
        ThrottlerModule,
        PublicRateLimitGuard,
        PublicTenantRateLimitService,
    ],
})
export class PublicRateLimitModule { }