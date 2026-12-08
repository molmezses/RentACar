import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { PublicRateLimitGuard } from './public-rate-limit.guard.js';
import { PublicRateLimitModule } from './public-rate-limit.module.js';

class TestablePublicRateLimitGuard extends PublicRateLimitGuard {
    public createKey(
        context: ExecutionContext,
        tracker: string,
        name: string,
    ): string {
        return this.generateKey(context, tracker, name);
    }
}

describe('PublicRateLimitGuard', () => {
    let testingModule: TestingModule;
    let guard: TestablePublicRateLimitGuard;
    const context = {} as ExecutionContext;

    beforeEach(async () => {
        testingModule = await Test.createTestingModule({
            imports: [PublicRateLimitModule],
            providers: [TestablePublicRateLimitGuard],
        }).compile();

        guard = testingModule.get(TestablePublicRateLimitGuard);
    });

    afterEach(async () => {
        await testingModule.close();
    });

    it('should be defined', () => {
        expect(guard).toBeDefined();
    });

    it('should generate a public rate limit key', () => {
        const result = guard.createKey(
            context,
            '192.168.1.10',
            'public',
        );

        expect(result).toBe(
            'public-api:public:192.168.1.10',
        );
    });
    it('should generate the same key for the same IP address', () => {
        const firstKey = guard.createKey(
            context,
            '192.168.1.10',
            'public',
        );

        const secondKey = guard.createKey(
            context,
            '192.168.1.10',
            'public',
        );

        expect(firstKey).toBe(secondKey);
    });
    it('should generate different keys for different IP addresses', () => {
        const firstKey = guard.createKey(
            context,
            '192.168.1.10',
            'public',
        );

        const secondKey = guard.createKey(
            context,
            '192.168.1.20',
            'public',
        );

        expect(firstKey).not.toBe(secondKey);
    });
    it('should generate different keys for different policy names', () => {
        const firstKey = guard.createKey(
            context,
            '192.168.1.10',
            'public',
        );

        const secondKey = guard.createKey(
            context,
            '192.168.1.10',
            'reservation',
        );

        expect(firstKey).not.toBe(secondKey);
    });
    it('should generate the same key for different endpoints', () => {
        const tenantContext = {
            getHandler: vi.fn().mockReturnValue(
                function getTenant() { },
            ),
        } as unknown as ExecutionContext;

        const locationsContext = {
            getHandler: vi.fn().mockReturnValue(
                function getLocations() { },
            ),
        } as unknown as ExecutionContext;

        const firstKey = guard.createKey(
            tenantContext,
            '192.168.1.10',
            'public',
        );

        const secondKey = guard.createKey(
            locationsContext,
            '192.168.1.10',
            'public',
        );

        expect(firstKey).toBe(secondKey);
    });

    it('should generate the same key for different tenant slugs', () => {
        const firstContext = {
            switchToHttp: () => ({
                getRequest: () => ({
                    params: {
                        slug: 'eda-rentacar',
                    },
                }),
            }),
        } as unknown as ExecutionContext;

        const secondContext = {
            switchToHttp: () => ({
                getRequest: () => ({
                    params: {
                        slug: 'elif-rentacar',
                    },
                }),
            }),
        } as unknown as ExecutionContext;

        const firstKey = guard.createKey(
            firstContext,
            '192.168.1.10',
            'public',
        );

        const secondKey = guard.createKey(
            secondContext,
            '192.168.1.10',
            'public',
        );

        expect(firstKey).toBe(secondKey);
    });
});