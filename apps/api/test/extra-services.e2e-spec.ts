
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
import { Prisma } from '../generated/prisma/client.js';

describe('I2 - Tenant Extra Services E2E', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwtService: JwtService;

    let databaseVerified = false;

    const tenantIds: string[] = [];
    const adminIds: string[] = [];

    type TestTenant = {
        id: string;
        token: string;
        adminId: string;
        sessionId: string;
    };

    type ExtraServiceResponse = {
        id: string;
        name: string;
        description: string | null;
        pricingType: string;
        price: string;
        currency: string;
        maxQuantity: number;
        isActive: boolean;
        createdAt: string;
        updatedAt: string;
    };

    type ListResponse = {
        items: ExtraServiceResponse[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    };

    let tenantA: TestTenant;
    let tenantB: TestTenant;

    let platformToken: string;

    const suffix = randomUUID();
    const basePath = '/tenant/extra-services';

    const validDto = {
        name: 'Baby Seat',
        description: 'Child safety seat',
        pricingType: 'PER_DAY',
        price: '150.00',
        currency: 'TRY',
    };

    // 1. Test veritabanı güvenlik kontrolü.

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

    // 2. Gerçek şirket, admin, session ve JWT oluşturma.

    async function createTestTenant(
        label: string,
    ): Promise<TestTenant> {
        const tenant = await prisma.tenant.create({
            data: {
                name: `I2 Test Tenant ${label}`,
                slug: `i2-e2e-${label}-${suffix}`,
                status: 'APPROVED',
            },
        });

        tenantIds.push(tenant.id);

        const now = new Date();

        const admin = await prisma.tenantAdmin.create({
            data: {
                tenantId: tenant.id,
                email: `i2-${label}-${suffix}@example.test`,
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
            adminId: admin.id,
            sessionId: session.id,
        };
    }

    // 3. Yalnızca bu testin oluşturduğu verileri temizleme.

    async function clearTestData() {
        if (
            !databaseVerified ||
            tenantIds.length === 0
        ) {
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
            prisma.extraService.deleteMany({ where }),
            prisma.customer.deleteMany({ where }),
            prisma.vehicle.deleteMany({ where }),
            prisma.location.deleteMany({ where }),
        ]);
    }

    // Gerçek HTTP POST isteğiyle ek hizmet oluşturur.

    async function createExtraService(
        tenant: TestTenant = tenantA,
        data: Record<string, unknown> = validDto,
    ): Promise<ExtraServiceResponse> {
        const response = await request(app.getHttpServer())
            .post(basePath)
            .set(
                'Authorization',
                `Bearer ${tenant.token}`,
            )
            .send(data)
            .expect(201);

        return response.body as ExtraServiceResponse;
    }

    // Rezervasyon API'si henüz tamamlanmadığı için
    // gerekli rezervasyon kayıtlarını fixture olarak oluşturur.

    async function createReservationFixture(
        extraServiceId: string,
    ) {
        const customerId = randomUUID();
        const vehicleId = randomUUID();
        const locationId = randomUUID();
        const reservationId = randomUUID();
        const reservationExtraId = randomUUID();

        const extraService =
            await prisma.extraService.findUniqueOrThrow({
                where: {
                    id: extraServiceId,
                },
            });

        const rentalDays = 2;
        const quantity = 1;

        const extrasTotal = extraService.price.mul(
            extraService.pricingType === 'PER_DAY'
                ? rentalDays * quantity
                : quantity,
        );

        const rentalTotal =
            new Prisma.Decimal('3600.00').plus(
                extrasTotal,
            );

        await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`
                INSERT INTO "Customer" (
                    "id", "tenantId",
                    "firstName", "lastName",
                    "phone", "email",
                    "dateOfBirth", "updatedAt"
                )
                VALUES (
                    ${customerId}, ${tenantA.id},
                    'Test', 'Customer',
                    '+905000000000',
                    'customer@example.test',
                    '2000-01-01', NOW()
                )
            `;

            await tx.$executeRaw`
                INSERT INTO "Vehicle" (
                    "id", "tenantId", "plate",
                    "make", "model", "modelYear",
                    "category", "transmission",
                    "fuelType", "seatCount",
                    "odometerKm", "dailyPrice",
                    "currency", "updatedAt"
                )
                VALUES (
                    ${vehicleId}, ${tenantA.id},
                    ${`I2-${randomUUID()}`},
                    'Toyota', 'Corolla', 2025,
                    'SEDAN', 'AUTOMATIC',
                    'HYBRID', 5, 1000,
                    1800, 'TRY', NOW()
                )
            `;

            await tx.$executeRaw`
                INSERT INTO "Location" (
                    "id", "tenantId", "name",
                    "type", "updatedAt"
                )
                VALUES (
                    ${locationId}, ${tenantA.id},
                    'Test Branch',
                    'BRANCH', NOW()
                )
            `;

            await tx.$executeRaw`
                INSERT INTO "Reservation" (
                    "id", "tenantId",
                    "customerId", "vehicleId",
                    "pickupLocationId",
                    "returnLocationId",
                    "pickupAt", "returnAt",
                    "trackingCodeHash",
                    "trackingKeyVersion",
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
                    "rentalDays",
                    "dailyPriceSnapshot",
                    "vehicleTotal",
                    "extrasTotal",
                    "rentalTotal",
                    "currency",
                    "updatedAt"
                )
                VALUES (
                    ${reservationId}, ${tenantA.id},
                    ${customerId}, ${vehicleId},
                    ${locationId}, ${locationId},
                    '2027-01-10T09:00:00Z',
                    '2027-01-12T09:00:00Z',
                    ${randomUUID()}, 1,
                    'Test', 'Customer',
                    '+905000000000',
                    'customer@example.test',
                    'Toyota', 'Corolla',
                    'TEST-PLATE', 'SEDAN',
                    'Test Branch', 'Test Branch',
                    ${rentalDays},
                    1800, 3600,
                    ${extrasTotal},
                    ${rentalTotal},
                    'TRY', NOW()
                )
            `;

            await tx.reservationExtra.create({
                data: {
                    id: reservationExtraId,
                    tenantId: tenantA.id,
                    reservationId,
                    extraServiceId,
                    nameSnapshot: extraService.name,
                    pricingTypeSnapshot:
                        extraService.pricingType,
                    unitPriceSnapshot:
                        extraService.price,
                    currencySnapshot:
                        extraService.currency,
                    quantity,
                    totalPrice: extrasTotal,
                },
            });
        });

        return {
            reservationId,
            reservationExtraId,
        };
    }

    // 4. Gerçek NestJS uygulamasını başlatma.

    beforeAll(async () => {
        const databaseUrl =
            process.env['DATABASE_URL'];

        if (!databaseUrl) {
            throw new Error(
                'DATABASE_URL is required.',
            );
        }

        const url = new URL(databaseUrl);

        if (
            !['postgres:', 'postgresql:'].includes(
                url.protocol,
            ) ||
            !['localhost', '127.0.0.1'].includes(
                url.hostname,
            ) ||
            url.port !== '5432' ||
            url.pathname !== '/rentacar_test'
        ) {
            throw new Error(
                'Only the local rentacar_test database is allowed.',
            );
        }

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
            sub: `i2-platform-${suffix}`,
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
            ['post', basePath],
            ['get', basePath],
            ['get', `${basePath}/unknown`],
            ['patch', `${basePath}/unknown`],
            ['delete', `${basePath}/unknown`],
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
                        'Bearer invalid-token',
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

        it('rejects expired access tokens', async () => {
            const token = await jwtService.signAsync(
                {
                    sub: tenantA.adminId,
                    type: 'tenant_admin',
                    tenantId: tenantA.id,
                    sessionId: tenantA.sessionId,
                },
                {
                    expiresIn: -60,
                },
            );

            await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${token}`,
                )
                .expect(401);
        });

        it('rejects tokens referencing a nonexistent session', async () => {
            const token = await jwtService.signAsync({
                sub: tenantA.adminId,
                type: 'tenant_admin',
                tenantId: tenantA.id,
                sessionId: randomUUID(),
            });

            await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${token}`,
                )
                .expect(401);
        });

        it('rejects tokens with a mismatched tenant claim', async () => {
            const token = await jwtService.signAsync({
                sub: tenantA.adminId,
                type: 'tenant_admin',
                tenantId: tenantB.id,
                sessionId: tenantA.sessionId,
            });

            await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${token}`,
                )
                .expect(401);
        });

        it('accepts a valid authenticated tenant session', async () => {
            await request(app.getHttpServer())
                .get(basePath)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(200);
        });
    });

    // CREATE

    describe('POST /tenant/extra-services', () => {
        it('creates an extra service and returns HTTP 201', async () => {
            const result = await createExtraService();

            expect(result).toMatchObject({
                ...validDto,
                maxQuantity: 1,
                isActive: true,
            });

            expect(typeof result.id).toBe('string');

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: result.id,
                    },
                });

            expect(saved.tenantId).toBe(tenantA.id);

            expect(saved.price.toFixed(2)).toBe(
                '150.00',
            );
        });

        it('returns only the public response fields', async () => {
            const result = await createExtraService();

            expect(Object.keys(result).sort()).toEqual([
                'id',
                'name',
                'description',
                'pricingType',
                'price',
                'currency',
                'maxQuantity',
                'isActive',
                'createdAt',
                'updatedAt',
            ].sort());

            expect(result).not.toHaveProperty('tenantId');
            expect(result).not.toHaveProperty('deletedAt');

            expect(
                new Date(result.createdAt).toISOString(),
            ).toBe(result.createdAt);

            expect(
                new Date(result.updatedAt).toISOString(),
            ).toBe(result.updatedAt);
        });

        it('persists explicitly inactive services', async () => {
            const result = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    isActive: false,
                    maxQuantity: 5,
                },
            );

            expect(result.isActive).toBe(false);
            expect(result.maxQuantity).toBe(5);
        });

        it('supports fixed pricing', async () => {
            const result = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    pricingType: 'FIXED',
                },
            );

            expect(result.pricingType).toBe('FIXED');
        });

        it.each([
            ['0', '0.00'],
            ['0.01', '0.01'],
            ['150', '150.00'],
            ['150.5', '150.50'],
            ['9999999999.99', '9999999999.99'],
        ])(
            'accepts price %s and returns %s',
            async (price, expectedPrice) => {
                const result = await createExtraService(
                    tenantA,
                    {
                        ...validDto,
                        price,
                    },
                );

                expect(result.price).toBe(expectedPrice);

                expect(typeof result.price).toBe(
                    'string',
                );
            },
        );

        it('trims the service name and description', async () => {
            const result = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    name: '  Navigation  ',
                    description: '  GPS device  ',
                },
            );

            expect(result.name).toBe('Navigation');

            expect(result.description).toBe(
                'GPS device',
            );
        });

        it.each([null, '', '   '])(
            'normalizes description %s to null',
            async (description) => {
                const result = await createExtraService(
                    tenantA,
                    {
                        ...validDto,
                        description,
                    },
                );

                expect(result.description).toBeNull();
            },
        );

        it('allows optional fields to be omitted', async () => {
            const result = await createExtraService(
                tenantA,
                {
                    name: 'Navigation',
                    pricingType: 'FIXED',
                    price: '250.00',
                    currency: 'TRY',
                },
            );

            expect(result.description).toBeNull();
            expect(result.isActive).toBe(true);
            expect(result.maxQuantity).toBe(1);
        });

        it.each([
            'name',
            'pricingType',
            'price',
            'currency',
        ] as const)(
            'rejects missing required field %s',
            async (field) => {
                const data: Record<string, unknown> = {
                    ...validDto,
                };

                delete data[field];

                await request(app.getHttpServer())
                    .post(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send(data)
                    .expect(400);
            },
        );

        it.each([
            { name: '' },
            { name: '   ' },
            { name: 123 },
            { name: null },
            { name: 'a'.repeat(121) },
            { description: 123 },
            { description: 'a'.repeat(501) },
            { pricingType: 'HOURLY' },
            { pricingType: null },
            { currency: 'INVALID' },
            { currency: null },
            { price: 150 },
            { price: null },
            { price: '-1.00' },
            { price: '1.001' },
            { price: '10000000000.00' },
            { price: 'NaN' },
            { price: '1e3' },
            { price: ' 150.00 ' },
            { maxQuantity: 0 },
            { maxQuantity: -1 },
            { maxQuantity: 1.5 },
            { maxQuantity: '5' },
            { maxQuantity: null },
            { maxQuantity: 2147483648 },
            { isActive: 'false' },
            { isActive: 1 },
            { isActive: null },
        ])(
            'rejects invalid create data %j',
            async (invalidData) => {
                await request(app.getHttpServer())
                    .post(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        ...validDto,
                        ...invalidData,
                    })
                    .expect(400);

                expect(
                    await prisma.extraService.count({
                        where: {
                            tenantId: tenantA.id,
                        },
                    }),
                ).toBe(0);
            },
        );

        it.each([
            { id: 'forged-id' },
            { tenantId: 'forged-tenant' },
            { deletedAt: null },
            { createdAt: '2026-12-01T00:00:00.000Z' },
            { updatedAt: '2026-12-01T00:00:00.000Z' },
            { stock: 10 },
            { unknownField: true },
        ])(
            'rejects forbidden create fields %j',
            async (forbiddenData) => {
                await request(app.getHttpServer())
                    .post(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        ...validDto,
                        ...forbiddenData,
                    })
                    .expect(400);
            },
        );

        it('rejects a forged tenant ID from the request body', async () => {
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
                await prisma.extraService.count({
                    where: {
                        tenantId: tenantB.id,
                    },
                }),
            ).toBe(0);
        });
    });

    // LIST

    describe('GET /tenant/extra-services', () => {
        it('returns only extra services owned by the authenticated tenant', async () => {
            const owned = await createExtraService(
                tenantA,
            );

            await createExtraService(tenantB);

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id),
            ).toEqual([owned.id]);

            expect(body.pagination).toEqual({
                page: 1,
                limit: 20,
                total: 1,
                totalPages: 1,
            });
        });

        it('returns an empty list and correct default pagination', async () => {
            const response =
                await request(app.getHttpServer())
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

        it('includes inactive but excludes soft-deleted services', async () => {
            const inactive = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    isActive: false,
                },
            );

            const deleted = await createExtraService();

            await prisma.extraService.update({
                where: {
                    id: deleted.id,
                },
                data: {
                    deletedAt: new Date(),
                    isActive: false,
                },
            });

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id),
            ).toEqual([inactive.id]);

            expect(body.pagination.total).toBe(1);
        });

        it.each([true, false])(
            'filters by isActive=%s',
            async (isActive) => {
                await createExtraService(
                    tenantA,
                    {
                        ...validDto,
                        isActive: true,
                    },
                );

                await createExtraService(
                    tenantA,
                    {
                        ...validDto,
                        isActive: false,
                    },
                );

                const response =
                    await request(app.getHttpServer())
                        .get(basePath)
                        .query({
                            isActive: String(isActive),
                        })
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        )
                        .expect(200);

                const body =
                    response.body as ListResponse;

                expect(body.items).toHaveLength(1);

                expect(body.items[0]?.isActive).toBe(
                    isActive,
                );
            },
        );

        it('filters by pricingType', async () => {
            const fixed = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    pricingType: 'FIXED',
                },
            );

            await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        pricingType: 'FIXED',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id),
            ).toEqual([fixed.id]);
        });

        it('filters by currency', async () => {
            const expected = await createExtraService();

            await createExtraService(
                tenantA,
                {
                    ...validDto,
                    currency: 'EUR',
                },
            );

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        currency: 'TRY',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id),
            ).toEqual([expected.id]);
        });

        it('searches name or description case-insensitively', async () => {
            const first = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    name: 'Baby Seat',
                    description: 'Safety equipment',
                },
            );

            const second = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    name: 'Child Seat',
                    description: 'BABY equipment',
                },
            );

            await createExtraService(
                tenantA,
                {
                    ...validDto,
                    name: 'Navigation',
                    description: 'GPS device',
                },
            );

            await createExtraService(tenantB);

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        search: '  baby  ',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id).sort(),
            ).toEqual(
                [first.id, second.id].sort(),
            );

            expect(body.pagination.total).toBe(2);
        });

        it('combines search, pricingType, currency and active status', async () => {
            const expected = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    pricingType: 'FIXED',
                    isActive: false,
                },
            );

            await createExtraService();

            await createExtraService(
                tenantA,
                {
                    ...validDto,
                    pricingType: 'FIXED',
                    currency: 'EUR',
                    isActive: false,
                },
            );

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        search: 'baby',
                        pricingType: 'FIXED',
                        currency: 'TRY',
                        isActive: 'false',
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = response.body as ListResponse;

            expect(
                body.items.map((item) => item.id),
            ).toEqual([expected.id]);

            expect(body.pagination.total).toBe(1);
        });

        it.each([
            {
                sortOrder: 'asc',
                expected: [
                    '9.00',
                    '20.00',
                    '100.00',
                ],
            },
            {
                sortOrder: 'desc',
                expected: [
                    '100.00',
                    '20.00',
                    '9.00',
                ],
            },
        ])(
            'sorts numeric prices in $sortOrder order',
            async ({ sortOrder, expected }) => {
                for (const price of [
                    '100.00',
                    '9.00',
                    '20.00',
                ]) {
                    await createExtraService(
                        tenantA,
                        {
                            ...validDto,
                            price,
                        },
                    );
                }

                const response =
                    await request(app.getHttpServer())
                        .get(basePath)
                        .query({
                            sortBy: 'price',
                            sortOrder,
                        })
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        )
                        .expect(200);

                const body =
                    response.body as ListResponse;

                expect(
                    body.items.map(
                        (item) => item.price,
                    ),
                ).toEqual(expected);
            },
        );

        it('provides deterministic pagination', async () => {
            const ids: string[] = [];

            for (let index = 0; index < 5; index++) {
                const result =
                    await createExtraService();

                ids.push(result.id);
            }

            ids.sort();

            const collectedIds: string[] = [];

            for (let page = 1; page <= 3; page++) {
                const response =
                    await request(app.getHttpServer())
                        .get(basePath)
                        .query({
                            page,
                            limit: 2,
                            sortBy: 'name',
                            sortOrder: 'asc',
                        })
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        )
                        .expect(200);

                const body =
                    response.body as ListResponse;

                expect(body.pagination).toEqual({
                    page,
                    limit: 2,
                    total: 5,
                    totalPages: 3,
                });

                collectedIds.push(
                    ...body.items.map(
                        (item) => item.id,
                    ),
                );
            }

            expect(collectedIds).toEqual(ids);
        });

        it('returns an empty page beyond the last page', async () => {
            await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .get(basePath)
                    .query({
                        page: 10,
                        limit: 20,
                    })
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            expect(response.body).toEqual({
                items: [],
                pagination: {
                    page: 10,
                    limit: 20,
                    total: 1,
                    totalPages: 1,
                },
            });
        });

        it.each([
            { page: '0' },
            { page: '-1' },
            { page: '1.5' },
            { page: 'abc' },
            { page: '100001' },
            { limit: '0' },
            { limit: '-1' },
            { limit: '1.5' },
            { limit: '101' },
            { limit: 'abc' },
            { isActive: 'yes' },
            { isActive: '1' },
            { isActive: 'FALSE' },
            { pricingType: 'HOURLY' },
            { currency: 'INVALID' },
            { sortBy: 'tenantId' },
            { sortBy: 'deletedAt' },
            { sortOrder: 'invalid' },
            { search: 'a'.repeat(101) },
            { tenantId: 'forged-tenant' },
            { unknownField: 'value' },
        ])(
            'rejects invalid query parameters %j',
            async (query) => {
                await request(app.getHttpServer())
                    .get(basePath)
                    .query(query)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(400);
            },
        );
    });

    // DETAIL

    describe('GET /tenant/extra-services/:id', () => {
        it('returns an owned extra service', async () => {
            const created = await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .get(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            expect(response.body).toEqual(created);
        });

        it('returns inactive non-deleted services', async () => {
            const created = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    isActive: false,
                },
            );

            const response =
                await request(app.getHttpServer())
                    .get(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            expect(response.body).toEqual(created);
        });

        it('returns 404 for another tenant service', async () => {
            const created =
                await createExtraService(tenantB);

            await request(app.getHttpServer())
                .get(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for an unknown service', async () => {
            await request(app.getHttpServer())
                .get(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for a soft-deleted service', async () => {
            const created = await createExtraService();

            await prisma.extraService.update({
                where: {
                    id: created.id,
                },
                data: {
                    deletedAt: new Date(),
                    isActive: false,
                },
            });

            await request(app.getHttpServer())
                .get(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });
    });

    // UPDATE

    describe('PATCH /tenant/extra-services/:id', () => {
        it('updates only supplied fields', async () => {
            const created = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    maxQuantity: 5,
                    isActive: false,
                },
            );

            const response =
                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        price: '250.00',
                    })
                    .expect(200);

            expect(response.body).toMatchObject({
                id: created.id,
                name: created.name,
                description: created.description,
                pricingType: created.pricingType,
                currency: created.currency,
                price: '250.00',
                maxQuantity: 5,
                isActive: false,
            });
        });

        it('updates all mutable fields', async () => {
            const created = await createExtraService();

            const dto = {
                name: 'Navigation',
                description: 'GPS device',
                pricingType: 'FIXED',
                price: '500.00',
                currency: 'EUR',
                maxQuantity: 3,
                isActive: false,
            };

            const response =
                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send(dto)
                    .expect(200);

            expect(response.body).toMatchObject({
                ...dto,
                id: created.id,
            });
        });

        it('allows setting isActive to false', async () => {
            const created = await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        isActive: false,
                    })
                    .expect(200);

            expect(response.body).toMatchObject({
                isActive: false,
            });
        });

        it('allows reactivating inactive services', async () => {
            const created = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    isActive: false,
                },
            );

            const response =
                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        isActive: true,
                    })
                    .expect(200);

            expect(response.body).toMatchObject({
                isActive: true,
            });
        });

        it.each([null, '', '   '])(
            'allows clearing description with %s',
            async (description) => {
                const created =
                    await createExtraService();

                const response =
                    await request(app.getHttpServer())
                        .patch(`${basePath}/${created.id}`)
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        )
                        .send({
                            description,
                        })
                        .expect(200);

                expect(response.body).toMatchObject({
                    description: null,
                });
            },
        );

        it('supports updating price to zero', async () => {
            const created = await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        price: '0',
                    })
                    .expect(200);

            expect(response.body).toMatchObject({
                price: '0.00',
            });
        });

        it('rejects empty PATCH requests', async () => {
            const created = await createExtraService();

            await request(app.getHttpServer())
                .patch(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({})
                .expect(400);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.name).toBe(created.name);

            expect(saved.price.toFixed(2)).toBe(
                created.price,
            );

            expect(saved.updatedAt.toISOString()).toBe(
                created.updatedAt,
            );
        });

        it.each([
            { name: null },
            { name: '' },
            { name: '   ' },
            { name: 123 },
            { name: 'a'.repeat(121) },
            { description: 123 },
            { description: 'a'.repeat(501) },
            { pricingType: null },
            { pricingType: 'HOURLY' },
            { price: null },
            { price: 250 },
            { price: '-1.00' },
            { price: '1.001' },
            { price: '10000000000.00' },
            { currency: null },
            { currency: 'INVALID' },
            { maxQuantity: null },
            { maxQuantity: 0 },
            { maxQuantity: -1 },
            { maxQuantity: 1.5 },
            { maxQuantity: '5' },
            { maxQuantity: 2147483648 },
            { isActive: null },
            { isActive: 'false' },
            { isActive: 1 },
        ])(
            'rejects invalid PATCH data %j',
            async (invalidData) => {
                const created =
                    await createExtraService();

                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send(invalidData)
                    .expect(400);

                const saved =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: created.id,
                        },
                    });

                expect(saved.updatedAt.toISOString()).toBe(
                    created.updatedAt,
                );
            },
        );

        it.each([
            { id: 'forged-id' },
            { tenantId: 'forged-tenant' },
            { deletedAt: null },
            { createdAt: '2026-12-01T00:00:00.000Z' },
            { updatedAt: '2026-12-01T00:00:00.000Z' },
            { stock: 5 },
            { unknownField: true },
        ])(
            'rejects immutable or unknown PATCH fields %j',
            async (forbiddenData) => {
                const created =
                    await createExtraService();

                await request(app.getHttpServer())
                    .patch(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .send({
                        name: 'Unauthorized Update',
                        ...forbiddenData,
                    })
                    .expect(400);

                const saved =
                    await prisma.extraService.findUniqueOrThrow({
                        where: {
                            id: created.id,
                        },
                    });

                expect(saved.name).toBe(created.name);
            },
        );

        it('rejects cross-tenant updates without modifying the service', async () => {
            const created =
                await createExtraService(tenantB);

            await request(app.getHttpServer())
                .patch(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Unauthorized Update',
                })
                .expect(404);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.tenantId).toBe(tenantB.id);
            expect(saved.name).toBe(created.name);
        });

        it('returns 404 for an unknown service', async () => {
            await request(app.getHttpServer())
                .patch(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    price: '300.00',
                })
                .expect(404);
        });

        it('rejects updates to soft-deleted services', async () => {
            const created = await createExtraService();

            await prisma.extraService.update({
                where: {
                    id: created.id,
                },
                data: {
                    deletedAt: new Date(),
                    isActive: false,
                },
            });

            await request(app.getHttpServer())
                .patch(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    isActive: true,
                })
                .expect(404);
        });

        it('preserves reservation snapshots after catalog updates', async () => {
            const created = await createExtraService();

            const fixture =
                await createReservationFixture(
                    created.id,
                );

            const before =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            await request(app.getHttpServer())
                .patch(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    name: 'Updated Service',
                    price: '500.00',
                    pricingType: 'FIXED',
                    currency: 'EUR',
                })
                .expect(200);

            const after =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            expect(after).toEqual(before);

            expect(after.nameSnapshot).toBe(
                'Baby Seat',
            );

            expect(
                after.unitPriceSnapshot.toFixed(2),
            ).toBe('150.00');

            expect(
                after.totalPrice.toFixed(2),
            ).toBe('300.00');
        });
    });

    // DELETE

    describe('DELETE /tenant/extra-services/:id', () => {
        it('hard deletes unreferenced services and returns HTTP 204', async () => {
            const created = await createExtraService();

            const response =
                await request(app.getHttpServer())
                    .delete(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(204);

            expect(response.text).toBe('');

            const saved =
                await prisma.extraService.findUnique({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved).toBeNull();
        });

        it('soft deletes referenced services and returns HTTP 204', async () => {
            const created = await createExtraService();

            const fixture =
                await createReservationFixture(
                    created.id,
                );

            const before =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            const response =
                await request(app.getHttpServer())
                    .delete(`${basePath}/${created.id}`)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(204);

            expect(response.text).toBe('');

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);

            const after =
                await prisma.reservationExtra.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationExtraId,
                    },
                });

            expect(after).toEqual(before);

            const reservation =
                await prisma.reservation.findUniqueOrThrow({
                    where: {
                        id: fixture.reservationId,
                    },
                });

            expect(
                reservation.extrasTotal.toFixed(2),
            ).toBe('300.00');

            expect(
                reservation.rentalTotal.toFixed(2),
            ).toBe('3900.00');
        });

        it('soft deletes referenced inactive services', async () => {
            const created = await createExtraService(
                tenantA,
                {
                    ...validDto,
                    isActive: false,
                },
            );

            await createReservationFixture(created.id);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.isActive).toBe(false);
            expect(saved.deletedAt).toBeInstanceOf(Date);
        });

        it('rejects deletion of another tenant service', async () => {
            const created =
                await createExtraService(tenantB);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);

            const saved =
                await prisma.extraService.findUniqueOrThrow({
                    where: {
                        id: created.id,
                    },
                });

            expect(saved.tenantId).toBe(tenantB.id);
            expect(saved.deletedAt).toBeNull();
        });

        it('returns 404 for an unknown service', async () => {
            await request(app.getHttpServer())
                .delete(`${basePath}/${randomUUID()}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for repeated hard deletion', async () => {
            const created = await createExtraService();

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('returns 404 for repeated soft deletion', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);
        });

        it('hides soft-deleted services from list, detail and update endpoints', async () => {
            const created = await createExtraService();

            await createReservationFixture(created.id);

            await request(app.getHttpServer())
                .delete(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(204);

            const list =
                await request(app.getHttpServer())
                    .get(basePath)
                    .set(
                        'Authorization',
                        `Bearer ${tenantA.token}`,
                    )
                    .expect(200);

            const body = list.body as ListResponse;

            expect(body.items).toEqual([]);
            expect(body.pagination.total).toBe(0);

            await request(app.getHttpServer())
                .get(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .expect(404);

            await request(app.getHttpServer())
                .patch(`${basePath}/${created.id}`)
                .set(
                    'Authorization',
                    `Bearer ${tenantA.token}`,
                )
                .send({
                    isActive: true,
                })
                .expect(404);
        });

        it.each([false, true])(
            'allows only one concurrent DELETE when referenced=%s',
            async (referenced) => {
                const created =
                    await createExtraService();

                if (referenced) {
                    await createReservationFixture(
                        created.id,
                    );
                }

                const responses = await Promise.all([
                    request(app.getHttpServer())
                        .delete(`${basePath}/${created.id}`)
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        ),

                    request(app.getHttpServer())
                        .delete(`${basePath}/${created.id}`)
                        .set(
                            'Authorization',
                            `Bearer ${tenantA.token}`,
                        ),
                ]);

                expect(
                    responses
                        .map((response) => response.status)
                        .sort((a, b) => a - b),
                ).toEqual([204, 404]);

                const saved =
                    await prisma.extraService.findUnique({
                        where: {
                            id: created.id,
                        },
                    });

                if (referenced) {
                    expect(saved?.isActive).toBe(false);

                    expect(
                        saved?.deletedAt,
                    ).toBeInstanceOf(Date);
                } else {
                    expect(saved).toBeNull();
                }
            },
        );
    });
});
