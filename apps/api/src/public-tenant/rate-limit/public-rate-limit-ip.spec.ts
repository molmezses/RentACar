import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';

import type { ExecutionContext } from '@nestjs/common';

import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';

import { PublicRateLimitModule } from './public-rate-limit.module.js';
import { PublicRateLimitGuard } from './public-rate-limit.guard.js';

class TestablePublicRateLimitGuard extends PublicRateLimitGuard {

    public async resolveTracker(ip: string): Promise<string> {
        return this.getTracker({ ip });
    }

    public createKey(
        tracker: string,
        name: string,
    ): string {
        return this.generateKey(
            {} as ExecutionContext,
            tracker,
            name,
        );
    }
}

describe('Public Rate Limit IP Normalization', () => {

    let testingModule: TestingModule;
    let guard: TestablePublicRateLimitGuard;

    beforeEach(async () => {

        testingModule = await Test.createTestingModule({
            imports: [
                PublicRateLimitModule,
            ],
        })
            .overrideProvider(PublicRateLimitGuard)
            .useClass(TestablePublicRateLimitGuard)
            .compile();

        await testingModule.init();

        guard = testingModule.get(
            PublicRateLimitGuard,
        ) as TestablePublicRateLimitGuard;
    });

    afterEach(async () => {
        if (testingModule) {
            await testingModule.close();
        }
    });

    it('should preserve a standard IPv4 address', async () => {

        const tracker = await guard.resolveTracker(
            '203.0.113.10',
        );

        expect(tracker).toBe('203.0.113.10');
    });

    it('should normalize IPv4-mapped IPv6 addresses', async () => {

        const tracker = await guard.resolveTracker(
            '::ffff:203.0.113.10',
        );

        expect(tracker).toBe('203.0.113.10');
    });

    it('should generate the same tracker for IPv4 and mapped IPv6', async () => {

        const ipv4 = await guard.resolveTracker(
            '203.0.113.10',
        );

        const mappedIpv6 = await guard.resolveTracker(
            '::ffff:203.0.113.10',
        );

        expect(ipv4).toBe(mappedIpv6);
    });

    it('should keep different IPv4 addresses separate', async () => {

        const first = await guard.resolveTracker(
            '203.0.113.10',
        );

        const second = await guard.resolveTracker(
            '203.0.113.11',
        );

        expect(first).not.toBe(second);
    });

    it('should normalize IPv6 addresses to a /64 subnet', async () => {

        const tracker = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        expect(tracker).toBe(
            '2001:db8:abcd:1234::/64',
        );
    });

    it('should group IPv6 addresses from the same subnet', async () => {

        const first = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        const second = await guard.resolveTracker(
            '2001:db8:abcd:1234::ffff',
        );

        expect(first).toBe(second);
    });

    it('should keep different IPv6 subnets separate', async () => {

        const first = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        const second = await guard.resolveTracker(
            '2001:db8:abcd:1235::1',
        );

        expect(first).not.toBe(second);
    });

    it('should normalize compressed and expanded IPv6 representations equally', async () => {

        const compressed = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        const expanded = await guard.resolveTracker(
            '2001:0db8:abcd:1234:0000:0000:0000:0001',
        );

        expect(compressed).toBe(expanded);
    });

    it('should normalize uppercase IPv6 addresses', async () => {

        const tracker = await guard.resolveTracker(
            '2001:DB8:ABCD:1234::1',
        );

        expect(tracker).toBe(
            '2001:db8:abcd:1234::/64',
        );
    });

    it('should remove IPv6 zone identifiers', async () => {

        const first = await guard.resolveTracker(
            'fe80::1%eth0',
        );

        const second = await guard.resolveTracker(
            'fe80::1%eth1',
        );

        expect(first).toBe(second);

        expect(first).toBe('fe80::/64');
    });

    it('should preserve the IPv6 loopback address', async () => {

        const tracker = await guard.resolveTracker(
            '::1',
        );

        expect(tracker).toBe('::1');
    });

    it('should normalize expanded IPv6 loopback addresses', async () => {

        const tracker = await guard.resolveTracker(
            '0:0:0:0:0:0:0:1',
        );

        expect(tracker).toBe('::1');
    });

    it('should normalize NAT64 embedded IPv4 addresses', async () => {

        const tracker = await guard.resolveTracker(
            '64:ff9b::cb00:710a',
        );

        expect(tracker).toBe('203.0.113.10');
    });

    it('should generate the same rate limit key for equivalent IPv4 addresses', async () => {

        const ipv4 = await guard.resolveTracker(
            '203.0.113.10',
        );

        const mappedIpv6 = await guard.resolveTracker(
            '::ffff:203.0.113.10',
        );

        const firstKey = guard.createKey(
            ipv4,
            'public',
        );

        const secondKey = guard.createKey(
            mappedIpv6,
            'public',
        );

        expect(firstKey).toBe(secondKey);

        expect(firstKey).toBe(
            'public-api:public:203.0.113.10',
        );
    });

    it('should generate the same rate limit key for IPv6 addresses in the same subnet', async () => {

        const first = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        const second = await guard.resolveTracker(
            '2001:db8:abcd:1234::2',
        );

        const firstKey = guard.createKey(
            first,
            'public',
        );

        const secondKey = guard.createKey(
            second,
            'public',
        );

        expect(firstKey).toBe(secondKey);

        expect(firstKey).toBe(
            'public-api:public:2001:db8:abcd:1234::/64',
        );
    });

    it('should generate different rate limit keys for different IPv6 subnets', async () => {

        const first = await guard.resolveTracker(
            '2001:db8:abcd:1234::1',
        );

        const second = await guard.resolveTracker(
            '2001:db8:abcd:1235::1',
        );

        expect(
            guard.createKey(first, 'public'),
        ).not.toBe(
            guard.createKey(second, 'public'),
        );
    });
});