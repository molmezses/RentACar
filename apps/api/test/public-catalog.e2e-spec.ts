import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';

import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { JwtService } from '@nestjs/jwt';
import { getOptionsToken } from '@nestjs/throttler';

import { randomBytes, randomUUID } from 'node:crypto';

import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

import { configureTrustedProxy } from '../src/public-tenant/security/configure-trusted-proxy.js';

import { configureRequestBodyParsers } from '../src/public-tenant/request-size/configure-request-body-parsers.js';

describe('I3 - Public Catalog E2E', () => {

    let app: NestExpressApplication;

    let prisma: PrismaService;

    let jwtService: JwtService;

    let databaseVerified = false;

    const suffix = randomUUID();

    const tenantIds: string[] = [];

    const adminIds: string[] = [];

    const now = new Date();

    const resourceNotFoundResponse = {
        error: {
            code: 'RESOURCE_NOT_FOUND',
            message: 'Resource not found.',
        },
    };

    const rateLimitedResponse = {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests.',
        },
    };

    type TenantFixtureOptions = {
        status?: 'PENDING' | 'APPROVED' | 'REJECTED';
        createAdmin?: boolean;
        activatedAt?: Date | null;
        emailVerifiedAt?: Date | null;
        passwordHash?: string | null;
        disabledAt?: Date | null;
    };

    type TenantFixture = {
        id: string;
        slug: string;
        name: string;
        timeZone: string;
        token: string;
    };

    let tenantA: TenantFixture;

    let tenantB: TenantFixture;

    let emptyTenant: TenantFixture;

    let pendingTenant: TenantFixture;

    let rejectedTenant: TenantFixture;

    let unactivatedTenant: TenantFixture;

    let disabledTenant: TenantFixture;

    let unverifiedTenant: TenantFixture;

    let noPasswordTenant: TenantFixture;

    let noAdminTenant: TenantFixture;

    let locationAId: string;

    let locationBId: string;

    let extraServiceAId: string;

    let extraServiceBId: string;

    let platformToken: string;

    async function createTestApp(
        ipLimit?: number,
    ): Promise<NestExpressApplication> {

        const builder = Test.createTestingModule({
            imports: [AppModule],
        });

        if (ipLimit !== undefined) {

            builder
                .overrideProvider(getOptionsToken())
                .useValue([
                    {
                        name: 'public',
                        ttl: 60_000,
                        blockDuration: 60_000,
                        limit: ipLimit,
                    },
                ]);
        }

        const moduleFixture = await builder.compile();

        const application =
            moduleFixture.createNestApplication<NestExpressApplication>({
                bodyParser: false,
            });

        configureTrustedProxy(application);

        configureRequestBodyParsers(application);

        application.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        );

        try {

            await application.listen(
                0,
                '127.0.0.1',
            );

            return application;

        } catch (error) {

            await application.close();

            throw error;
        }
    }

    async function assertTestDatabase(
        client: PrismaService,
    ): Promise<void> {

        const result = await client.$queryRaw<
            Array<{ name: string }>
        >`
            SELECT current_database() AS name
        `;

        if (result[0]?.name !== 'rentacar_test') {

            throw new Error(
                'Only rentacar_test is allowed.',
            );
        }
    }

    async function createTenant(
        label: string,
        options: TenantFixtureOptions = {},
    ): Promise<TenantFixture> {

        const tenant = await prisma.tenant.create({
            data: {
                name: `I3 Test Tenant ${label}`,
                slug: `i3-e2e-${label}-${suffix}`,
                status: options.status ?? 'APPROVED',
                timeZone: 'Europe/Istanbul',
            },
        });

        tenantIds.push(tenant.id);

        let token = '';

        if (options.createAdmin !== false) {

            const admin = await prisma.tenantAdmin.create({
                data: {
                    tenantId: tenant.id,

                    email:
                        `i3-${label}-${suffix}@example.test`,

                    passwordHash:
                        options.passwordHash === undefined
                            ? 'e2e-test-password-hash'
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

            adminIds.push(admin.id);

            const session =
                await prisma.tenantAdminSession.create({
                    data: {
                        tenantAdminId: admin.id,

                        refreshTokenHash:
                            randomBytes(32).toString('hex'),

                        expiresAt: new Date(
                            Date.now() + 60 * 60 * 1000,
                        ),
                    },
                });

            token = await jwtService.signAsync({
                sub: admin.id,
                type: 'tenant_admin',
                tenantId: tenant.id,
                sessionId: session.id,
            });
        }

        return {
            id: tenant.id,
            slug: tenant.slug,
            name: tenant.name,
            timeZone: tenant.timeZone,
            token,
        };
    }

    function publicPath(
        tenant: TenantFixture,
        resource: string,
    ): string {

        return `/public/${tenant.slug}/${resource}`;
    }

    beforeAll(async () => {

        app = await createTestApp();

        prisma = app.get(PrismaService);

        jwtService = app.get(JwtService);

        await assertTestDatabase(prisma);

        databaseVerified = true;

        tenantA = await createTenant('atlas');

        tenantB = await createTenant('another');

        emptyTenant = await createTenant('empty');

        pendingTenant = await createTenant(
            'pending',
            {
                status: 'PENDING',
            },
        );

        rejectedTenant = await createTenant(
            'rejected',
            {
                status: 'REJECTED',
            },
        );

        unactivatedTenant = await createTenant(
            'unactivated',
            {
                activatedAt: null,
            },
        );

        disabledTenant = await createTenant(
            'disabled',
            {
                disabledAt: now,
            },
        );

        unverifiedTenant = await createTenant(
            'unverified',
            {
                emailVerifiedAt: null,
            },
        );

        noPasswordTenant = await createTenant(
            'no-password',
            {
                passwordHash: null,
            },
        );

        noAdminTenant = await createTenant(
            'no-admin',
            {
                createAdmin: false,
            },
        );

        platformToken = await jwtService.signAsync({
            sub: `i3-platform-${suffix}`,
            type: 'platform_admin',
        });

        const locationA =
            await prisma.location.create({
                data: {
                    tenantId: tenantA.id,
                    name: 'Atlas Branch',
                    type: 'BRANCH',
                    address: 'Ankara',
                    timeZone: 'Europe/Istanbul',
                },
            });

        locationAId = locationA.id;

        const locationB =
            await prisma.location.create({
                data: {
                    tenantId: tenantB.id,
                    name: 'Another Branch',
                    type: 'BRANCH',
                    address: 'Istanbul',
                },
            });

        locationBId = locationB.id;

        await prisma.location.createMany({
            data: [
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
                    allowsPickup: false,
                    allowsReturn: false,
                },
            ],
        });

        const extraServiceA =
            await prisma.extraService.create({
                data: {
                    tenantId: tenantA.id,
                    name: 'Baby Seat',
                    description: 'Child safety seat.',
                    pricingType: 'PER_DAY',
                    price: '150.00',
                    currency: 'TRY',
                    maxQuantity: 2,
                },
            });

        extraServiceAId = extraServiceA.id;

        const extraServiceB =
            await prisma.extraService.create({
                data: {
                    tenantId: tenantB.id,
                    name: 'Additional Driver',
                    pricingType: 'FIXED',
                    price: '250.00',
                    currency: 'TRY',
                },
            });

        extraServiceBId = extraServiceB.id;

        await prisma.extraService.createMany({
            data: [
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
            ],
        });

    }, 15_000);

    afterAll(async () => {

        try {

            if (databaseVerified && tenantIds.length > 0) {

                await assertTestDatabase(prisma);

                const tenantWhere = {
                    tenantId: {
                        in: tenantIds,
                    },
                };

                await prisma.$transaction([

                    prisma.extraService.deleteMany({
                        where: tenantWhere,
                    }),

                    prisma.location.deleteMany({
                        where: tenantWhere,
                    }),

                    prisma.tenantAdminSession.deleteMany({
                        where: {
                            tenantAdminId: {
                                in: adminIds,
                            },
                        },
                    }),

                    prisma.tenantAdmin.deleteMany({
                        where: {
                            id: {
                                in: adminIds,
                            },
                        },
                    }),

                    prisma.tenant.deleteMany({
                        where: {
                            id: {
                                in: tenantIds,
                            },
                        },
                    }),
                ]);
            }

        } finally {

            await app?.close();
        }
    });

    describe('Public tenant endpoint', () => {

        it('should use the isolated test database', async () => {

            await assertTestDatabase(prisma);
        });

        it('should return tenant information without authentication', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'tenant'))
                .expect(200);

            expect(response.body).toEqual({
                slug: tenantA.slug,
                name: tenantA.name,
                timeZone: tenantA.timeZone,
            });
        });

        it('should return the requested tenant independently', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantB, 'tenant'))
                .expect(200);

            expect(response.body).toEqual({
                slug: tenantB.slug,
                name: tenantB.name,
                timeZone: tenantB.timeZone,
            });
        });

        it('should not expose internal tenant fields', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'tenant'))
                .expect(200);

            expect(Object.keys(response.body).sort())
                .toEqual([
                    'slug',
                    'name',
                    'timeZone',
                ].sort());
        });

        it('should not require a valid authorization header', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'tenant'))
                .set(
                    'Authorization',
                    'Bearer invalid.jwt.signature',
                )
                .expect(200);

            expect(response.body.slug)
                .toBe(tenantA.slug);
        });

        it('should resolve the tenant from the URL instead of the JWT', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'tenant'))
                .set(
                    'Authorization',
                    `Bearer ${tenantB.token}`,
                )
                .expect(200);

            expect(response.body.slug)
                .toBe(tenantA.slug);
        });
    });

    describe('Public tenant availability', () => {

        it.each([
            'tenant',
            'locations',
            'extra-services',
        ])('should reject unknown tenants for %s', async (
            resource,
        ) => {

            const response = await request(app.getHttpServer())
                .get(`/public/unknown-${suffix}/${resource}`)
                .expect(404);

            expect(response.body)
                .toEqual(resourceNotFoundResponse);
        });

        it('should reject invalid slug syntax', async () => {

            const response = await request(app.getHttpServer())
                .get('/public/INVALID_SLUG/tenant')
                .expect(404);

            expect(response.body)
                .toEqual(resourceNotFoundResponse);
        });

        it.each([
            'pending',
            'rejected',
            'unactivated',
            'disabled',
            'unverified',
            'no-password',
            'no-admin',
        ])('should reject unavailable tenant: %s', async (
            label,
        ) => {

            const tenants: Record<string, TenantFixture> = {
                pending: pendingTenant,
                rejected: rejectedTenant,
                unactivated: unactivatedTenant,
                disabled: disabledTenant,
                unverified: unverifiedTenant,
                'no-password': noPasswordTenant,
                'no-admin': noAdminTenant,
            };

            for (const resource of [
                'tenant',
                'locations',
                'extra-services',
            ]) {

                const response = await request(app.getHttpServer())
                    .get(publicPath(tenants[label], resource))
                    .expect(404);

                expect(response.body)
                    .toEqual(resourceNotFoundResponse);
            }
        });
    });

    describe('Public locations endpoint', () => {

        it('should return the exact public location contract', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'locations'))
                .expect(200);

            expect(response.body).toEqual([
                {
                    id: locationAId,
                    name: 'Atlas Branch',
                    type: 'BRANCH',
                    address: 'Ankara',
                    allowsPickup: true,
                    allowsReturn: true,
                    timeZone: 'Europe/Istanbul',
                },
            ]);
        });

        it('should isolate locations between tenants', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantB, 'locations'))
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(locationBId);

            expect(response.body[0].id)
                .not.toBe(locationAId);
        });

        it('should exclude inactive, deleted and unavailable locations', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'locations'))
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(locationAId);
        });

        it('should not expose internal location fields', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'locations'))
                .expect(200);

            expect(Object.keys(response.body[0]).sort())
                .toEqual([
                    'id',
                    'name',
                    'type',
                    'address',
                    'allowsPickup',
                    'allowsReturn',
                    'timeZone',
                ].sort());
        });

        it('should return an empty array for a tenant without locations', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(emptyTenant, 'locations'))
                .expect(200);

            expect(response.body).toEqual([]);
        });

        it('should not allow a query parameter to change tenant context', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'locations'))
                .query({
                    tenantId: tenantB.id,
                })
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(locationAId);
        });
    });

    describe('Public extra services endpoint', () => {

        it('should return the exact public extra service contract', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'extra-services'))
                .expect(200);

            expect(response.body).toEqual([
                {
                    id: extraServiceAId,
                    name: 'Baby Seat',
                    description: 'Child safety seat.',
                    pricingType: 'PER_DAY',
                    price: '150.00',
                    currency: 'TRY',
                    maxQuantity: 2,
                },
            ]);
        });

        it('should isolate extra services between tenants', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantB, 'extra-services'))
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(extraServiceBId);

            expect(response.body[0].id)
                .not.toBe(extraServiceAId);
        });

        it('should exclude inactive and deleted extra services', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'extra-services'))
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(extraServiceAId);
        });

        it('should serialize prices as decimal strings', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'extra-services'))
                .expect(200);

            expect(response.body[0].price)
                .toBe('150.00');

            expect(typeof response.body[0].price)
                .toBe('string');
        });

        it('should not expose internal extra service fields', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'extra-services'))
                .expect(200);

            expect(Object.keys(response.body[0]).sort())
                .toEqual([
                    'id',
                    'name',
                    'description',
                    'pricingType',
                    'price',
                    'currency',
                    'maxQuantity',
                ].sort());
        });

        it('should return an empty array for a tenant without extra services', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(emptyTenant, 'extra-services'))
                .expect(200);

            expect(response.body).toEqual([]);
        });

        it('should not allow a query parameter to change tenant context', async () => {

            const response = await request(app.getHttpServer())
                .get(publicPath(tenantA, 'extra-services'))
                .query({
                    tenantId: tenantB.id,
                })
                .expect(200);

            expect(response.body).toHaveLength(1);

            expect(response.body[0].id)
                .toBe(extraServiceAId);
        });
    });

    describe('Existing admin authentication regression', () => {

        it.each([
            '/tenant/locations',
            '/tenant/extra-services',
        ])('should protect admin endpoint %s', async (
            path,
        ) => {

            const response = await request(app.getHttpServer())
                .get(path)
                .expect(401);

            expect(response.body.error)
                .not.toEqual({
                    code: 'UNAUTHORIZED',
                    message: 'Authentication is required.',
                });
        });

        it.each([
            '/tenant/locations',
            '/tenant/extra-services',
        ])('should reject invalid tokens for %s', async (
            path,
        ) => {

            await request(app.getHttpServer())
                .get(path)
                .set(
                    'Authorization',
                    'Bearer invalid.jwt.signature',
                )
                .expect(401);
        });

        it.each([
            '/tenant/locations',
            '/tenant/extra-services',
        ])('should reject platform tokens for %s', async (
            path,
        ) => {

            await request(app.getHttpServer())
                .get(path)
                .set(
                    'Authorization',
                    `Bearer ${platformToken}`,
                )
                .expect(401);
        });

        it('should allow authenticated tenant location access', async () => {

            const response = await request(app.getHttpServer())
                .get('/tenant/locations')
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(
                response.body.items,
            ).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        id: locationAId,
                    }),
                ]),
            );

            expect(
                response.body.items,
            ).not.toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        id: locationBId,
                    }),
                ]),
            );
        });

        it('should allow authenticated tenant extra service access', async () => {

            const response = await request(app.getHttpServer())
                .get('/tenant/extra-services')
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(
                response.body.items,
            ).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        id: extraServiceAId,
                    }),
                ]),
            );

            expect(
                response.body.items,
            ).not.toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        id: extraServiceBId,
                    }),
                ]),
            );
        });

        it('should preserve the health endpoint', async () => {

            const response = await request(app.getHttpServer())
                .get('/health')
                .expect(200);

            expect(response.body).toEqual({
                status: 'ok',
                service: 'RentACar API',
            });
        });
    });

    describe('Public rate limit with real application', () => {

        it('should rate limit public requests without affecting protected admin endpoints', async () => {

            const limitedApp = await createTestApp(3);

            try {

                await assertTestDatabase(
                    limitedApp.get(PrismaService),
                );

                const server =
                    limitedApp.getHttpServer();

                await request(server)
                    .get(publicPath(tenantA, 'tenant'))
                    .expect(200);

                await request(server)
                    .get(publicPath(tenantA, 'locations'))
                    .expect(200);

                await request(server)
                    .get(publicPath(tenantB, 'extra-services'))
                    .expect(200);

                const blocked = await request(server)
                    .get(publicPath(tenantA, 'tenant'))
                    .set(
                        'X-Forwarded-For',
                        '203.0.113.10',
                    )
                    .expect(429);

                expect(blocked.body)
                    .toEqual(rateLimitedResponse);

                const retryAfter = Number(
                    blocked.headers['retry-after'],
                );

                expect(Number.isInteger(retryAfter))
                    .toBe(true);

                expect(retryAfter)
                    .toBeGreaterThan(0);

                expect(retryAfter)
                    .toBeLessThanOrEqual(60);

                await request(server)
                    .get('/tenant/locations')
                    .expect(401);

                await request(server)
                    .get('/tenant/locations')
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

                await request(server)
                    .get('/tenant/extra-services')
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

                await request(server)
                    .get('/health')
                    .expect(200);

            } finally {

                await limitedApp.close();
            }

        }, 15_000);
    });
});