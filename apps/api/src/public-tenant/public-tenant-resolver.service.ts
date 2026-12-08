//Slug verisini alır- Veritabanında şirketi bulur ve uygunluğunu kontrol eder - Uygunsa contxt oluşturu uygun değilse mesaj döndürür
import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { PublicTenantContext } from "./public-tenant-context.js";

const PUBLIC_TENANT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

@Injectable()
export class PublicTenantResolverService {
    constructor(private readonly prisma: PrismaService,) { }

    async resolveBySlug(slug: string): Promise<PublicTenantContext> {

        if (!PUBLIC_TENANT_SLUG_PATTERN.test(slug)) {
            throw new NotFoundException('Tenant not found.');
        }

        const tenant = await this.prisma.tenant.findUnique({
            //filtreleme yapar
            where: {
                slug,
                status: 'APPROVED',
                admin: {
                    is: { //is: ilişkili kayıt belirtilen koşulları filtreler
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
            },//alanları getirir
            select: {
                id: true,
                slug: true,
                name: true,
                timeZone: true,
            }
        });

        if (!tenant) {
            throw new NotFoundException('Tenant not found.');
        }

        return {
            tenantId: tenant.id,
            slug: tenant.slug,
            name: tenant.name,
            timeZone: tenant.timeZone
        };
    }
}