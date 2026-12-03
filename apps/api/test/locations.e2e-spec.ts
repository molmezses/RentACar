import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { Test } from '@nestjs/testing';
import {
    ValidationPipe,
    type INestApplication,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('I1 - Tenant Locations E2E', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwtService: JwtService;

    let databaseVerified = false;

    const tenantIds: string[] = [];
    const adminIds: string[] = [];

    let tenantA: { id: string; token: string };
    let tenantB: { id: string; token: string };

    let platformToken: string;

    const suffix = randomUUID();
    const basePath = '/tenant/locations';

    const validDto = {
        name: 'Merkez Ofis',
        type: 'BRANCH',
    };

    async function assertTestDatabase() {
        const result = await prisma.$queryRaw<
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

    async function createTestTenant(label: string) {
        const tenant = await prisma.tenant.create({
            data: {
                name: `I1 Test Tenant ${label}`,
                slug: `i1-e2e-${label}-${suffix}`,
                status: 'APPROVED',
            },
        });

        tenantIds.push(tenant.id);

        const now = new Date();

        const admin = await prisma.tenantAdmin.create({
            data: {
                tenantId: tenant.id,
                email: `i1-${label}-${suffix}@example.test`,
                passwordHash: 'e2e-test-password-hash',
                activatedAt: now,
                emailVerifiedAt: now,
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

        const token = await jwtService.signAsync({
            sub: admin.id,
            type: 'tenant_admin',
            tenantId: tenant.id,
            sessionId: session.id,
        });

        return {
            id: tenant.id,
            token,
        };
    }

    async function clearTestData() {
        if (!databaseVerified || tenantIds.length === 0) {
            return;
        }

        await assertTestDatabase();

        const where = {
            tenantId: {
                in: tenantIds,
            },
        };

        await prisma.$transaction([
            prisma.reservationExtra.deleteMany({ where }),
            prisma.reservation.deleteMany({ where }),
            prisma.customer.deleteMany({ where }),
            prisma.vehicle.deleteMany({ where }),
            prisma.location.deleteMany({ where }),
        ]);
    }

    async function createLocation(
        tenant: { id: string; token: string },
        data: Record<string, unknown> = validDto,
    ) {
        const response = await request(app.getHttpServer())
            .post(basePath)
            .set('Authorization', `Bearer ${tenant.token}`)
            .send(data)
            .expect(201);

        return response.body as {
            id: string;
            name: string;
            type: string;
            address: string | null;
            isActive: boolean;
            allowsPickup: boolean;
            allowsReturn: boolean;
            createdAt: string;
            updatedAt: string;
        };
    }

    async function createReservationFixture(
        locationId: string,
    ) {
        const customerId = randomUUID();
        const vehicleId = randomUUID();
        const reservationId = randomUUID();

        const location =
            await prisma.location.findUniqueOrThrow({
                where: {
                    id: locationId,
                },
            });

        await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`
                INSERT INTO "Customer" (
                    "id", "tenantId", "firstName", "lastName",
                    "phone", "email", "dateOfBirth", "updatedAt"
                )
                VALUES (
                    ${customerId}, ${tenantA.id},
                    'Test', 'Customer',
                    '+905000000000', 'customer@example.test',
                    '2000-01-01', NOW()
                )
            `;

            await tx.$executeRaw`
                INSERT INTO "Vehicle" (
                    "id", "tenantId", "plate", "make", "model",
                    "modelYear", "category", "transmission",
                    "fuelType", "seatCount", "odometerKm",
                    "dailyPrice", "currency", "updatedAt"
                )
                VALUES (
                    ${vehicleId}, ${tenantA.id},
                    ${`I1-${randomUUID()}`},
                    'Toyota', 'Corolla',
                    2025, 'SEDAN', 'AUTOMATIC',
                    'HYBRID', 5, 1000,
                    1800, 'TRY', NOW()
                )
            `;

            await tx.$executeRaw`
                INSERT INTO "Reservation" (
                    "id", "tenantId", "customerId", "vehicleId",
                    "pickupLocationId", "returnLocationId",
                    "pickupAt", "returnAt",
                    "trackingCodeHash", "trackingKeyVersion",
                    "customerFirstNameSnapshot",
                    "customerLastNameSnapshot",
                    "customerPhoneSnapshot",
                    "customerEmailSnapshot",
                    "vehicleMakeSnapshot",
                    "vehicleModelSnapshot",
                    "vehiclePlateSnapshot",
                    "vehicleCategorySnapshot",
                    "pickupLocationNameSnapshot",
                    "returnLocationNameSnapshot",
                    "rentalDays", "dailyPriceSnapshot",
                    "vehicleTotal", "extrasTotal", "rentalTotal",
                    "currency", "updatedAt"
                )
                VALUES (
                    ${reservationId}, ${tenantA.id},
                    ${customerId}, ${vehicleId},
                    ${locationId}, ${locationId},
                    '2027-01-10T09:00:00Z',
                    '2027-01-12T09:00:00Z',
                    ${randomUUID()}, 1,
                    'Test', 'Customer',
                    '+905000000000', 'customer@example.test',
                    'Toyota', 'Corolla', 'TEST-PLATE', 'SEDAN',
                    ${location.name}, ${location.name},
                    2, 1800, 3600, 0, 3600,
                    'TRY', NOW()
                )
            `;
        });

        return reservationId;
    }

    beforeAll(async () => {
        const moduleFixture =
            await Test.createTestingModule({
                imports: [AppModule],
            }).compile();

        app = moduleFixture.createNestApplication();

        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        );

        await app.init();

        prisma = app.get(PrismaService);
        jwtService = app.get(JwtService);

        await assertTestDatabase();

        databaseVerified = true;

        tenantA = await createTestTenant('a');
        tenantB = await createTestTenant('b');

        platformToken = await jwtService.signAsync({
            sub: `i1-platform-${suffix}`,
            type: 'platform_admin',
        });
    });

    beforeEach(async () => {
        await clearTestData();
    });

    afterAll(async () => {
        try {
            if (databaseVerified) {
                await clearTestData();

                await prisma.$transaction([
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

    // AUTHENTICATION

    describe('Authentication', () => {
        const routes = [
            ['post', '/tenant/locations'],
            ['get', '/tenant/locations'],
            ['get', '/tenant/locations/unknown'],
            ['patch', '/tenant/locations/unknown'],
            ['delete', '/tenant/locations/unknown'],
        ] as const;

        it.each(routes)(
            'rejects unauthenticated %s %s requests',
            async (method, path) => {
                await request(app.getHttpServer())
                    [method](path)
                    .expect(401);
            },
        );

        it.each(routes)(
            'rejects invalid tokens for %s %s',
            async (method, path) => {
                await request(app.getHttpServer())
                    [method](path)
                    .set(
                        'Authorization',
                        'Bearer invalid.jwt.signature',
                    )
                    .expect(401);
            },
        );

        it.each(routes)(
            'rejects platform admin tokens for %s %s',
            async (method, path) => {
                await request(app.getHttpServer())
                    [method](path)
                    .set(
                        'Authorization',
                        `Bearer ${platformToken}`,
                    )
                    .expect(401);
            },
        );
    });

    // POST

    describe('POST /tenant/locations', () => {
        it('creates a location with the expected response contract', async () => {
            const result = await createLocation(tenantA);

            expect(result).toEqual({
                id: expect.any(String),
                name: 'Merkez Ofis',
                type: 'BRANCH',
                address: null,
                isActive: true,
                allowsPickup: true,
                allowsReturn: true,
                createdAt: expect.any(String),
                updatedAt: expect.any(String),
            });

            expect(
                new Date(result.createdAt).toISOString(),
            ).toBe(result.createdAt);

            expect(
                new Date(result.updatedAt).toISOString(),
            ).toBe(result.updatedAt);

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: { id: result.id },
                });

            expect(saved.tenantId).toBe(tenantA.id);
            expect(saved.deletedAt).toBeNull();
        });

        it('trims the name and address', async () => {
            const result = await createLocation(tenantA, {
                name: '  Ankara Office  ',
                type: 'BRANCH',
                address: '  Ankara  ',
            });

            expect(result.name).toBe('Ankara Office');
            expect(result.address).toBe('Ankara');
        });

        it('normalizes an empty address to null', async () => {
            const result = await createLocation(tenantA, {
                ...validDto,
                address: '   ',
            });

            expect(result.address).toBeNull();
        });

        it('allows both capabilities to be disabled', async () => {
            const result = await createLocation(tenantA, {
                ...validDto,
                allowsPickup: false,
                allowsReturn: false,
            });

            expect(result.allowsPickup).toBe(false);
            expect(result.allowsReturn).toBe(false);
            expect(result.isActive).toBe(true);
        });

        it('allows creating a passive location', async () => {
            const result = await createLocation(tenantA, {
                ...validDto,
                isActive: false,
            });

            expect(result.isActive).toBe(false);
        });

        it('rejects a forged tenant ID', async () => {
            await request(app.getHttpServer())
                .post(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    ...validDto,
                    tenantId: tenantB.id,
                })
                .expect(400);

            expect(
                await prisma.location.count({
                    where: {
                        tenantId: {
                            in: tenantIds,
                        },
                    },
                }),
            ).toBe(0);
        });

        it.each([
            {},
            { name: 'Office' },
            { type: 'BRANCH' },
            { name: '', type: 'BRANCH' },
            { name: '   ', type: 'BRANCH' },
            { name: 123, type: 'BRANCH' },
            { name: 'Office', type: 'INVALID' },
            { name: 'Office', type: null },
            { ...validDto, isActive: 'false' },
            { ...validDto, isActive: null },
            { ...validDto, allowsPickup: 1 },
            { ...validDto, allowsReturn: null },
            { ...validDto, address: 123 },
            { ...validDto, name: 'x'.repeat(121) },
            { ...validDto, address: 'x'.repeat(501) },
        ])('rejects invalid create payload %j', async (body) => {
            await request(app.getHttpServer())
                .post(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send(body)
                .expect(400);
        });

        it.each([
            'id',
            'deletedAt',
            'createdAt',
            'updatedAt',
            'timeZone',
        ])('rejects unsupported create field %s', async (field) => {
            await request(app.getHttpServer())
                .post(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    ...validDto,
                    [field]: 'forged-value',
                })
                .expect(400);
        });
    });

    // GET LIST

    describe('GET /tenant/locations', () => {
        it('returns an empty list with default pagination', async () => {
            const response = await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(response.body).toEqual({
                items: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                },
            });
        });

        it('returns only locations owned by the authenticated tenant', async () => {
            const locationA =
                await createLocation(tenantA);

            const locationB =
                await createLocation(tenantB);

            for (const [tenant, expectedId] of [
                [tenantA, locationA.id],
                [tenantB, locationB.id],
            ] as const) {
                const response =
                    await request(app.getHttpServer())
                        .get(basePath)
                        .set(
                            'Authorization',
                            `Bearer ${tenant.token}`,
                        )
                        .expect(200);

                expect(response.body.items).toHaveLength(1);

                expect(response.body.items[0].id).toBe(
                    expectedId,
                );

                expect(response.body.pagination.total).toBe(1);
            }
        });

        it('includes passive locations and excludes deleted locations', async () => {
            const passive = await createLocation(tenantA, {
                ...validDto,
                isActive: false,
            });

            const deleted = await createLocation(tenantA);

            await prisma.location.update({
                where: { id: deleted.id },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
                },
            });

            const response = await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(response.body.items).toHaveLength(1);

            expect(response.body.items[0].id).toBe(
                passive.id,
            );
        });

        it('applies type, active status and search filters', async () => {
            const expected = await createLocation(tenantA, {
                name: 'Airport Terminal',
                address: 'Ankara',
                type: 'AIRPORT',
                isActive: false,
            });

            await createLocation(tenantA, {
                name: 'Active Airport',
                address: 'Ankara',
                type: 'AIRPORT',
            });

            await createLocation(tenantA, {
                name: 'Ankara Branch',
                type: 'BRANCH',
                isActive: false,
            });

            const response = await request(app.getHttpServer())
                .get(basePath)
                .query({
                    type: 'AIRPORT',
                    isActive: 'false',
                    search: 'ankara',
                })
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(response.body.items).toHaveLength(1);

            expect(response.body.items[0].id).toBe(
                expected.id,
            );

            expect(response.body.pagination.total).toBe(1);
        });

        it('supports stable sorting and pagination', async () => {
            await createLocation(tenantA, {
                name: 'Charlie',
                type: 'BRANCH',
            });

            await createLocation(tenantA, {
                name: 'Alpha',
                type: 'BRANCH',
            });

            await createLocation(tenantA, {
                name: 'Bravo',
                type: 'BRANCH',
            });

            const firstPage =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        page: 1,
                        limit: 2,
                        sortBy: 'name',
                        sortOrder: 'asc',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            expect(firstPage.body.items).toMatchObject([
                { name: 'Alpha' },
                { name: 'Bravo' },
            ]);

            expect(firstPage.body.pagination).toEqual({
                page: 1,
                limit: 2,
                total: 3,
                totalPages: 2,
            });

            const secondPage =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        page: 2,
                        limit: 2,
                        sortBy: 'name',
                        sortOrder: 'asc',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            expect(secondPage.body.items).toMatchObject([
                { name: 'Charlie' },
            ]);
        });

        it('rejects a forged tenant query parameter', async () => {
            await request(app.getHttpServer())
                .get(basePath)
                .query({
                    tenantId: tenantB.id,
                })
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(400);
        });

        it.each([
            { page: 0 },
            { page: -1 },
            { page: 1.5 },
            { page: 'abc' },
            { page: 100001 },
            { limit: 0 },
            { limit: 101 },
            { limit: 1.5 },
            { isActive: 'yes' },
            { isActive: '1' },
            { type: 'INVALID' },
            { sortBy: 'tenantId' },
            { sortOrder: 'INVALID' },
            { search: 'x'.repeat(101) },
        ])('rejects invalid query %j', async (query) => {
            await request(app.getHttpServer())
                .get(basePath)
                .query(query)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(400);
        });
    });

    // GET DETAIL

    describe('GET /tenant/locations/:id', () => {
        it('returns an owned location', async () => {
            const location = await createLocation(tenantA);

            const response = await request(app.getHttpServer())
                .get(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(response.body).toEqual(location);
        });

        it('returns a passive location', async () => {
            const location = await createLocation(tenantA, {
                ...validDto,
                isActive: false,
            });

            const response = await request(app.getHttpServer())
                .get(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(response.body.isActive).toBe(false);
        });

        it('rejects cross-tenant detail access', async () => {
            const location = await createLocation(tenantB);

            await request(app.getHttpServer())
                .get(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for a missing location', async () => {
            await request(app.getHttpServer())
                .get(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for a soft-deleted location', async () => {
            const location = await createLocation(tenantA);

            await prisma.location.update({
                where: { id: location.id },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
                },
            });

            await request(app.getHttpServer())
                .get(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });
    });

    // PATCH

    describe('PATCH /tenant/locations/:id', () => {
        it('updates only the supplied fields', async () => {
            const location = await createLocation(tenantA, {
                ...validDto,
                address: 'Original Address',
            });

            const response = await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Updated Office',
                    allowsPickup: false,
                })
                .expect(200);

            expect(response.body).toMatchObject({
                id: location.id,
                name: 'Updated Office',
                type: 'BRANCH',
                address: 'Original Address',
                isActive: true,
                allowsPickup: false,
                allowsReturn: true,
                createdAt: location.createdAt,
            });

            expect(response.body).not.toHaveProperty('tenantId');
            expect(response.body).not.toHaveProperty('deletedAt');
        });

        it('allows clearing the address', async () => {
            const location = await createLocation(tenantA, {
                ...validDto,
                address: 'Old Address',
            });

            const response = await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({ address: null })
                .expect(200);

            expect(response.body.address).toBeNull();
        });

        it('allows disabling both capabilities', async () => {
            const location = await createLocation(tenantA);

            const response = await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    allowsPickup: false,
                    allowsReturn: false,
                })
                .expect(200);

            expect(response.body.allowsPickup).toBe(false);
            expect(response.body.allowsReturn).toBe(false);
        });

        it('allows deactivation and reactivation', async () => {
            const location = await createLocation(tenantA);

            for (const isActive of [false, true]) {
                const response =
                    await request(app.getHttpServer())
                        .patch(`${basePath}/${location.id}`)
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        )
                        .send({ isActive })
                        .expect(200);

                expect(response.body.isActive).toBe(isActive);
            }
        });

        it('rejects cross-tenant updates', async () => {
            const location = await createLocation(tenantB);

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Unauthorized Update',
                })
                .expect(404);

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: { id: location.id },
                });

            expect(saved.name).toBe(location.name);
            expect(saved.tenantId).toBe(tenantB.id);
        });

        it('rejects updates to a missing location', async () => {
            await request(app.getHttpServer())
                .patch(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({ name: 'Updated' })
                .expect(404);
        });

        it('rejects updates to a soft-deleted location', async () => {
            const location = await createLocation(tenantA);

            await prisma.location.update({
                where: { id: location.id },
                data: {
                    isActive: false,
                    deletedAt: new Date(),
                },
            });

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({ isActive: true })
                .expect(404);
        });

        it.each([
            {},
            { name: null },
            { name: '   ' },
            { name: 123 },
            { type: null },
            { type: 'INVALID' },
            { address: 123 },
            { isActive: null },
            { isActive: 'false' },
            { allowsPickup: null },
            { allowsReturn: 1 },
        ])('rejects invalid update payload %j', async (body) => {
            const location = await createLocation(tenantA);

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send(body)
                .expect(400);
        });

        it.each([
            'id',
            'tenantId',
            'deletedAt',
            'createdAt',
            'updatedAt',
            'timeZone',
        ])('rejects unsupported update field %s', async (field) => {
            const location = await createLocation(tenantA);

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Updated',
                    [field]: tenantB.id,
                })
                .expect(400);

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: { id: location.id },
                });

            expect(saved.name).toBe(location.name);
            expect(saved.tenantId).toBe(tenantA.id);
        });
    });

    // DELETE

    describe('DELETE /tenant/locations/:id', () => {
        it('hard deletes an unreferenced location and returns 204', async () => {
            const location = await createLocation(tenantA);

            const response = await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            expect(response.text).toBe('');

            expect(
                await prisma.location.findUnique({
                    where: { id: location.id },
                }),
            ).toBeNull();
        });

        it('rejects cross-tenant deletion', async () => {
            const location = await createLocation(tenantB);

            await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: { id: location.id },
                });

            expect(saved.tenantId).toBe(tenantB.id);
            expect(saved.deletedAt).toBeNull();
        });

        it('returns 404 for a missing location', async () => {
            await request(app.getHttpServer())
                .delete(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 when a hard-deleted location is deleted again', async () => {
            const location = await createLocation(tenantA);

            await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('soft deletes a referenced location and preserves reservation snapshots', async () => {
            const location = await createLocation(tenantA);

            const reservationId =
                await createReservationFixture(location.id);

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Renamed Office',
                })
                .expect(200);

            const response = await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            expect(response.text).toBe('');

            const saved =
                await prisma.location.findUniqueOrThrow({
                    where: { id: location.id },
                });

            expect(saved.name).toBe('Renamed Office');
            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: { id: reservationId },
                });

            expect(reservation.pickupLocationId).toBe(
                location.id,
            );

            expect(reservation.returnLocationId).toBe(
                location.id,
            );

            expect(
                reservation.pickupLocationNameSnapshot,
            ).toBe(location.name);

            expect(
                reservation.returnLocationNameSnapshot,
            ).toBe(location.name);

            const list = await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);

            expect(list.body.items).toHaveLength(0);
            expect(list.body.pagination.total).toBe(0);

            await request(app.getHttpServer())
                .get(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);

            await request(app.getHttpServer())
                .patch(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    isActive: true,
                })
                .expect(404);

            await request(app.getHttpServer())
                .delete(`${basePath}/${location.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });
    });
});