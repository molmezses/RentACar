import { Injectable } from '@nestjs/common';

import { InjectThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorage } from '@nestjs/throttler';

import { PUBLIC_TENANT_RATE_LIMIT_POLICY } from './public-tenant-rate-limit.policy.js';

import { PublicApiException } from '../errors/public-api.exception.js';
import { PublicErrorCode } from '../errors/public-error-code.js';

@Injectable()
export class PublicTenantRateLimitService {

    constructor(
        @InjectThrottlerStorage()
        private readonly storage: ThrottlerStorage,
    ) {}

    async checkLimit(tenantId: string): Promise<void> {

        const policy = PUBLIC_TENANT_RATE_LIMIT_POLICY;

        const key = `public-api:${policy.name}:${tenantId}`;

        const result = await this.storage.increment(
            key,
            policy.ttl,
            policy.limit,
            policy.blockDuration,
            policy.name,
        );

        if (result.isBlocked) {
            throw new PublicApiException(
                PublicErrorCode.RATE_LIMITED,
                result.timeToBlockExpire,
            );
        }
    }
}