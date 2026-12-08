import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';

import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

import dotenv from 'dotenv';

import { NotFoundException } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../generated/prisma/client.js';

import type { PrismaService } from '../../src/prisma/prisma.service.js';

import { PublicTenantResolverService } from '../../src/public-tenant/public-tenant-resolver.service.js';
import { PublicCatalogService } from '../../src/public-tenant/public-catalog.service.js';

const envPath = new URL(
    '../../../../.env.test',
    import.meta.url,
);

const testEnv = dotenv.parse(
    readFileSync(envPath),
);

const databaseUrl = testEnv['DATABASE_URL'];

if (!databaseUrl) {
    throw new Error('Test DATABASE_URL is missing.');
}

const url = new URL(databaseUrl);

if (
    url.pathname !== '/rentacar_test' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.port !== '5432'
) {
    throw new Error(
        'Integration tests must use the local rentacar_test database.',
    );
}

const adapter = new PrismaPg({
    connectionString: databaseUrl,
});

const prisma = new PrismaClient({ adapter });

const resolver = new PublicTenantResolverService(
    prisma as unknown as PrismaService,
);

const catalog = new PublicCatalogService(
    prisma as unknown as PrismaService,
);

describe('Public Catalog PostgreSQL Integration', () => {

    const runId = randomUUID();

    const fixtureTenantIds: string[] = [];

    const now = new Date();

    type FixtureOptions = {
        status?: 'PENDING' | 'APPROVED' | 'REJECTED';
        createAdmin?: boolean;
        passwordHash?: string | null;
        activatedAt?: Date | null;
        emailVerifiedAt?: Date | null;
        disabledAt?: Date | null;
    };

    async function createTenant(
        suffix: string,
        options: FixtureOptions = {},
    ) {

        const tenant = await prisma.tenant.create({
            data: {
                name: `Public Integration ${suffix}`,
                slug: `public-test-${runId}-${suffix}`,
                status: options.status ?? 'APPROVED',
                timeZone: 'Europe/Istanbul',
            },
        });

        fixtureTenantIds.push(tenant.id);

        if (options.createAdmin !== false) {

            await prisma.tenantAdmin.create({
                data: {
                    tenantId: tenant.id,

                    email: `${runId}-${suffix}@example.test`,

                    passwordHash:
                        options.passwordHash === undefined
                            ? 'integration-test-hash'
                            : options.passwordHash,

                    activatedAt:
                        options.activatedAt === undefined
                            ? now
                            : options.activatedAt,

                    emailVerifiedAt:
                        options.emailVerifiedAt === undefined
                            ? now
                            : options.emailVerifiedAt,

                    disabledAt:
                        options.disabledAt ?? null,
                },
            });
        }

        return tenant;
    }

    let tenantA: Awaited<ReturnType<typeof createTenant>>;
    let tenantB: Awaited<ReturnType<typeof createTenant>>;
    let emptyTenant: Awaited<ReturnType<typeof createTenant>>;

    beforeAll(async () => {

        await prisma.$connect();

        const database = await prisma.$queryRaw<
            Array<{ database_name: string }>
        >`
            SELECT current_database() AS database_name
        `;

        if (database[0]?.database_name !== 'rentacar_test') {
            throw new Error('Unexpected database connection.');
        }

        tenantA = await createTenant('atlas');

        tenantB = await createTenant('another');

        emptyTenant = await createTenant('empty');

        await prisma.location.createMany({
            data: [
                {
                    tenantId: tenantA.id,
                    name: 'Zulu Branch',
                    type: 'BRANCH',
                    address: 'Ankara',
                    isActive: true,
                    allowsPickup: true,
                    allowsReturn: true,
                    timeZone: 'Europe/Istanbul',
                },
                {
                    tenantId: tenantA.id,
                    name: 'Alpha Airport',
                    type: 'AIRPORT',
                    isActive: true,
                    allowsPickup: true,
                    allowsReturn: false,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Beta Return Office',
                    type: 'BRANCH',
                    isActive: true,
                    allowsPickup: false,
                    allowsReturn: true,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Inactive Location',
                    type: 'BRANCH',
                    isActive: false,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Deleted Location',
                    type: 'BRANCH',
                    isActive: false,
                    deletedAt: now,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Unavailable Location',
                    type: 'OTHER',
                    isActive: true,
                    allowsPickup: false,
                    allowsReturn: false,
                },
                {
                    tenantId: tenantB.id,
                    name: 'Other Tenant Location',
                    type: 'BRANCH',
                    isActive: true,
                },
            ],
        });

        await prisma.extraService.createMany({
            data: [
                {
                    tenantId: tenantA.id,
                    name: 'Zulu Additional Driver',
                    description: 'Additional driver service.',
                    pricingType: 'FIXED',
                    price: '250.00',
                    currency: 'TRY',
                    maxQuantity: 1,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Alpha Baby Seat',
                    description: 'Child safety seat.',
                    pricingType: 'PER_DAY',
                    price: '150.00',
                    currency: 'TRY',
                    maxQuantity: 2,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Inactive Extra Service',
                    pricingType: 'FIXED',
                    price: '100.00',
                    currency: 'TRY',
                    isActive: false,
                },
                {
                    tenantId: tenantA.id,
                    name: 'Deleted Extra Service',
                    pricingType: 'FIXED',
                    price: '100.00',
                    currency: 'TRY',
                    isActive: false,
                    deletedAt: now,
                },
                {
                    tenantId: tenantB.id,
                    name: 'Other Tenant Extra Service',
                    pricingType: 'FIXED',
                    price: '500.00',
                    currency: 'TRY',
                },
            ],
        });
    });

    afterAll(async () => {

        try {

            if (fixtureTenantIds.length > 0) {

                await prisma.$transaction(async (tx) => {

                    const where = {
                        tenantId: {
                            in: fixtureTenantIds,
                        },
                    };

                    await tx.extraService.deleteMany({
                        where,
                    });

                    await tx.location.deleteMany({
                        where,
                    });

                    await tx.tenantAdmin.deleteMany({
                        where,
                    });

                    await tx.tenant.deleteMany({
                        where: {
                            id: {
                                in: fixtureTenantIds,
                            },
                        },
                    });
                });
            }

        } finally {
            await prisma.$disconnect();
        }
    });

    describe('PublicTenantResolverService', () => {

        it('should use the isolated test database', async () => {

            const result = await prisma.$queryRaw<
                Array<{ database_name: string }>
            >`
                SELECT current_database() AS database_name
            `;

            expect(result[0]?.database_name)
                .toBe('rentacar_test');
        });

        it('should resolve an approved tenant with an active administrator', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            expect(context).toEqual({
                tenantId: tenantA.id,
                slug: tenantA.slug,
                name: tenantA.name,
                timeZone: tenantA.timeZone,
            });
        });

        it('should resolve different tenants independently', async () => {

            const first = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const second = await resolver.resolveBySlug(
                tenantB.slug,
            );

            expect(first.tenantId).toBe(tenantA.id);

            expect(second.tenantId).toBe(tenantB.id);

            expect(first.tenantId)
                .not.toBe(second.tenantId);
        });

        it('should reject an unknown tenant slug', async () => {

            await expect(
                resolver.resolveBySlug(
                    `unknown-${runId}`,
                ),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject an invalid slug', async () => {

            await expect(
                resolver.resolveBySlug('INVALID SLUG'),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it.each([
            'PENDING',
            'REJECTED',
        ] as const)('should reject a %s tenant', async (
            status,
        ) => {

            const tenant = await createTenant(
                status.toLowerCase(),
                { status },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject a tenant without an administrator', async () => {

            const tenant = await createTenant(
                'no-admin',
                {
                    createAdmin: false,
                },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject a tenant with no administrator password', async () => {

            const tenant = await createTenant(
                'no-password',
                {
                    passwordHash: null,
                },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject a tenant with an inactive administrator account', async () => {

            const tenant = await createTenant(
                'not-activated',
                {
                    activatedAt: null,
                },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject a tenant with an unverified administrator email', async () => {

            const tenant = await createTenant(
                'not-verified',
                {
                    emailVerifiedAt: null,
                },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('should reject a tenant with a disabled administrator', async () => {

            const tenant = await createTenant(
                'disabled-admin',
                {
                    disabledAt: now,
                },
            );

            await expect(
                resolver.resolveBySlug(tenant.slug),
            ).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('Public tenant information', () => {

        it('should return only public tenant fields', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const response = catalog.getTenant(context);

            expect(response).toEqual({
                slug: tenantA.slug,
                name: tenantA.name,
                timeZone: tenantA.timeZone,
            });
        });

        it('should not expose internal tenant information', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const response = catalog.getTenant(context);

            expect(response).not.toHaveProperty('tenantId');

            expect(response).not.toHaveProperty('status');

            expect(response).not.toHaveProperty('admin');

            expect(response).not.toHaveProperty('createdAt');
        });
    });

    describe('Public locations', () => {

        it('should return only publicly available locations', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.map((location) => location.name))
                .toEqual([
                    'Alpha Airport',
                    'Beta Return Office',
                    'Zulu Branch',
                ]);
        });

        it('should exclude inactive locations', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.map((location) => location.name))
                .not.toContain('Inactive Location');
        });

        it('should exclude soft-deleted locations', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.map((location) => location.name))
                .not.toContain('Deleted Location');
        });

        it('should exclude locations that allow neither pickup nor return', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.map((location) => location.name))
                .not.toContain('Unavailable Location');
        });

        it('should include pickup-only locations', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            const location = result.find(
                (item) => item.name === 'Alpha Airport',
            );

            expect(location).toMatchObject({
                allowsPickup: true,
                allowsReturn: false,
            });
        });

        it('should include return-only locations', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            const location = result.find(
                (item) => item.name === 'Beta Return Office',
            );

            expect(location).toMatchObject({
                allowsPickup: false,
                allowsReturn: true,
            });
        });

        it('should isolate locations between tenants', async () => {

            const contextA = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const contextB = await resolver.resolveBySlug(
                tenantB.slug,
            );

            const first = await catalog.findLocations(contextA);

            const second = await catalog.findLocations(contextB);

            expect(first.map((location) => location.name))
                .not.toContain('Other Tenant Location');

            expect(second.map((location) => location.name))
                .toEqual(['Other Tenant Location']);
        });

        it('should order locations by name', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.map((location) => location.name))
                .toEqual([
                    'Alpha Airport',
                    'Beta Return Office',
                    'Zulu Branch',
                ]);
        });

        it('should return an empty list when the tenant has no locations', async () => {

            const context = await resolver.resolveBySlug(
                emptyTenant.slug,
            );

            await expect(
                catalog.findLocations(context),
            ).resolves.toEqual([]);
        });

        it('should not expose internal location fields', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(result.length).toBeGreaterThan(0);

            for (const location of result) {

                expect(Object.keys(location).sort())
                    .toEqual([
                        'id',
                        'name',
                        'type',
                        'address',
                        'allowsPickup',
                        'allowsReturn',
                        'timeZone',
                    ].sort());
            }
        });

        it('should preserve location address and timezone values', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findLocations(
                context,
            );

            expect(
                result.find(
                    (location) => location.name === 'Zulu Branch',
                ),
            ).toMatchObject({
                address: 'Ankara',
                timeZone: 'Europe/Istanbul',
            });
        });
    });

    describe('Public extra services', () => {

        it('should return only active non-deleted extra services', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result.map((service) => service.name))
                .toEqual([
                    'Alpha Baby Seat',
                    'Zulu Additional Driver',
                ]);
        });

        it('should exclude inactive extra services', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result.map((service) => service.name))
                .not.toContain('Inactive Extra Service');
        });

        it('should exclude soft-deleted extra services', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result.map((service) => service.name))
                .not.toContain('Deleted Extra Service');
        });

        it('should isolate extra services between tenants', async () => {

            const contextA = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const contextB = await resolver.resolveBySlug(
                tenantB.slug,
            );

            const first = await catalog.findExtraServices(
                contextA,
            );

            const second = await catalog.findExtraServices(
                contextB,
            );

            expect(first.map((service) => service.name))
                .not.toContain('Other Tenant Extra Service');

            expect(second.map((service) => service.name))
                .toEqual(['Other Tenant Extra Service']);
        });

        it('should serialize decimal prices as strings', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result[0].price).toBe('150.00');

            expect(result[1].price).toBe('250.00');

            expect(typeof result[0].price).toBe('string');
        });

        it('should preserve extra service pricing information', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result[0]).toMatchObject({
                name: 'Alpha Baby Seat',
                description: 'Child safety seat.',
                pricingType: 'PER_DAY',
                price: '150.00',
                currency: 'TRY',
                maxQuantity: 2,
            });
        });

        it('should order extra services by name', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result.map((service) => service.name))
                .toEqual([
                    'Alpha Baby Seat',
                    'Zulu Additional Driver',
                ]);
        });

        it('should return an empty list when the tenant has no extra services', async () => {

            const context = await resolver.resolveBySlug(
                emptyTenant.slug,
            );

            await expect(
                catalog.findExtraServices(context),
            ).resolves.toEqual([]);
        });

        it('should not expose internal extra service fields', async () => {

            const context = await resolver.resolveBySlug(
                tenantA.slug,
            );

            const result = await catalog.findExtraServices(
                context,
            );

            expect(result.length).toBeGreaterThan(0);

            for (const service of result) {

                expect(Object.keys(service).sort())
                    .toEqual([
                        'id',
                        'name',
                        'description',
                        'pricingType',
                        'price',
                        'currency',
                        'maxQuantity',
                    ].sort());
            }
        });
    });
});