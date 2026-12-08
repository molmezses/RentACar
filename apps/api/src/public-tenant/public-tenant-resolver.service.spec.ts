import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import { PublicTenantResolverService } from './public-tenant-resolver.service.js';

describe('PublicTenantResolverService', () => {
    let service: PublicTenantResolverService;

    const prisma = {
        tenant: {
            findUnique: vi.fn(),
        },
    };

    const tenant = {
        id: 'tenant-123',
        slug: 'atlas-rent-a-car',
        name: 'Atlas Rent A Car',
        timeZone: 'Europe/Istanbul',
    };

    beforeEach(() => {
        vi.resetAllMocks();

        service = new PublicTenantResolverService(
            prisma as unknown as PrismaService,
        );
    });

    describe('successful tenant resolution', () => {
        it('returns the public tenant context', async () => {
            prisma.tenant.findUnique.mockResolvedValue(tenant);

            const result = await service.resolveBySlug(
                'atlas-rent-a-car',
            );

            expect(result).toEqual({
                tenantId: 'tenant-123',
                slug: 'atlas-rent-a-car',
                name: 'Atlas Rent A Car',
                timeZone: 'Europe/Istanbul',
            });
        });

        it('maps tenant id to tenantId', async () => {
            prisma.tenant.findUnique.mockResolvedValue(tenant);

            const result = await service.resolveBySlug(tenant.slug);

            expect(result.tenantId).toBe(tenant.id);
            expect(result).not.toHaveProperty('id');
        });

        it('preserves the tenant time zone', async () => {
            prisma.tenant.findUnique.mockResolvedValue({
                ...tenant,
                timeZone: 'Europe/London',
            });

            const result = await service.resolveBySlug(tenant.slug);

            expect(result.timeZone).toBe('Europe/London');
        });

        it('returns only the four context fields', async () => {
            prisma.tenant.findUnique.mockResolvedValue({
                ...tenant,
                status: 'APPROVED',
                createdAt: new Date(),
                updatedAt: new Date(),
                admin: {
                    email: 'test@example.com',
                    passwordHash: 'test-password-hash',
                },
            });

            const result = await service.resolveBySlug(tenant.slug);

            expect(Object.keys(result).sort()).toEqual([
                'name',
                'slug',
                'tenantId',
                'timeZone',
            ]);
        });

        it('does not expose private tenant or admin fields', async () => {
            prisma.tenant.findUnique.mockResolvedValue({
                ...tenant,
                status: 'APPROVED',
                passwordHash: 'test-password-hash',
                email: 'test@example.com',
                admin: {},
            });

            const result = await service.resolveBySlug(tenant.slug);

            expect(result).not.toHaveProperty('status');
            expect(result).not.toHaveProperty('passwordHash');
            expect(result).not.toHaveProperty('email');
            expect(result).not.toHaveProperty('admin');
        });

        it('queries the database exactly once', async () => {
            prisma.tenant.findUnique.mockResolvedValue(tenant);

            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(1);
        });

        it('resolves different tenants independently', async () => {
            const secondTenant = {
                id: 'tenant-456',
                slug: 'yildiz-rent-a-car',
                name: 'Yildiz Rent A Car',
                timeZone: 'Europe/Istanbul',
            };

            prisma.tenant.findUnique
                .mockResolvedValueOnce(tenant)
                .mockResolvedValueOnce(secondTenant);

            const firstResult = await service.resolveBySlug(tenant.slug);

            const secondResult = await service.resolveBySlug(
                secondTenant.slug,
            );

            expect(firstResult.tenantId).toBe('tenant-123');
            expect(secondResult.tenantId).toBe('tenant-456');

            expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(2);
        });
    });

    describe('database query contract', () => {
        beforeEach(() => {
            prisma.tenant.findUnique.mockResolvedValue(tenant);
        });

        it('uses the requested slug', async () => {
            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        slug: tenant.slug,
                    }),
                }),
            );
        });

        it('requires an approved tenant', async () => {
            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: 'APPROVED',
                    }),
                }),
            );
        });

        it('requires an existing and eligible tenant administrator', async () => {
            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        admin: {
                            is: {
                                passwordHash: {
                                    not: null,
                                },
                                activatedAt: {
                                    not: null,
                                },
                                emailVerifiedAt: {
                                    not: null,
                                },
                                disabledAt: null,
                            },
                        },
                    }),
                }),
            );
        });

        it('selects only the required tenant fields', async () => {
            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    select: {
                        id: true,
                        slug: true,
                        name: true,
                        timeZone: true,
                    },
                }),
            );
        });

        it('uses the complete tenant eligibility query', async () => {
            await service.resolveBySlug(tenant.slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith({
                where: {
                    slug: tenant.slug,
                    status: 'APPROVED',
                    admin: {
                        is: {
                            passwordHash: {
                                not: null,
                            },
                            activatedAt: {
                                not: null,
                            },
                            emailVerifiedAt: {
                                not: null,
                            },
                            disabledAt: null,
                        },
                    },
                },
                select: {
                    id: true,
                    slug: true,
                    name: true,
                    timeZone: true,
                },
            });
        });
    });

    describe('valid slug formats', () => {
        it.each([
            'a',
            '1',
            'atlas',
            'atlas123',
            '123atlas',
            '12345',
            'atlas-car',
            'atlas-rent-a-car',
            'atlas-car-123',
            'a-1-b-2',
            '0-0',
            'ankara-airport-rental',
        ])('accepts valid slug "%s"', async (slug) => {
            prisma.tenant.findUnique.mockResolvedValue({
                ...tenant,
                slug,
            });

            const result = await service.resolveBySlug(slug);

            expect(result.slug).toBe(slug);

            expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(1);

            expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        slug,
                    }),
                }),
            );
        });
    });

    describe('invalid slug formats', () => {
        it.each([
            '',
            ' ',
            'ATLAS',
            'Atlas',
            'atlas-Car',
            'atlas rent a car',
            ' atlas',
            'atlas ',
            '-atlas',
            'atlas-',
            'atlas--car',
            'atlas---car',
            'atlas_car',
            'atlas.car',
            'atlas@car',
            'atlas/car',
            'atlas\\car',
            'atlas?car',
            'atlas#car',
            'atlas%20car',
            'atlas:car',
            'atlas+car',
            'atlas&car',
            'atlas=car',
            'çankaya',
            'ışık',
            'şirket',
            'atlas🚗',
            'atlas\tcar',
            'atlas\ncar',
            '../atlas',
            '<script>',
            "atlas' OR '1'='1",
        ])('rejects invalid slug "%s" without querying Prisma', async (slug) => {
            await expect(
                service.resolveBySlug(slug),
            ).rejects.toThrow(NotFoundException);

            expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
        });

        it('returns the generic not found message for invalid slugs', async () => {
            await expect(
                service.resolveBySlug('INVALID SLUG'),
            ).rejects.toThrow('Tenant not found.');

            expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
        });
    });

    describe('tenant not found', () => {
        beforeEach(() => {
            prisma.tenant.findUnique.mockResolvedValue(null);
        });

        it('rejects an unknown slug', async () => {
            await expect(
                service.resolveBySlug('unknown-tenant'),
            ).rejects.toThrow(NotFoundException);
        });

        it('returns a generic error message when no eligible tenant matches', async () => {
            await expect(
                service.resolveBySlug(tenant.slug),
            ).rejects.toThrow('Tenant not found.');
        });

        it('returns HTTP status 404', async () => {
            await expect(
                service.resolveBySlug(tenant.slug),
            ).rejects.toMatchObject({
                status: 404,
            });
        });

        it('queries Prisma exactly once for an unknown valid slug', async () => {
            await expect(
                service.resolveBySlug('unknown-tenant'),
            ).rejects.toThrow(NotFoundException);

            expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(1);
        });

        it('uses the same error message for invalid and unknown slugs', async () => {
            await expect(
                service.resolveBySlug('INVALID'),
            ).rejects.toThrow('Tenant not found.');

            await expect(
                service.resolveBySlug('unknown-tenant'),
            ).rejects.toThrow('Tenant not found.');
        });
    });

    describe('database errors', () => {
        it('propagates unexpected database errors', async () => {
            const databaseError = new Error(
                'Database connection failed',
            );

            prisma.tenant.findUnique.mockRejectedValue(databaseError);

            await expect(
                service.resolveBySlug(tenant.slug),
            ).rejects.toBe(databaseError);
        });

        it('does not retry a failed database query', async () => {
            prisma.tenant.findUnique.mockRejectedValue(
                new Error('Database unavailable'),
            );

            await expect(
                service.resolveBySlug(tenant.slug),
            ).rejects.toThrow('Database unavailable');

            expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(1);
        });
    });
});