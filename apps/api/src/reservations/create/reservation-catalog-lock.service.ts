//Rezervasyon oluşturma transaction'ı içerisinde ilgili kayıtları kilitleyip bilgilerini yeniden doğrulayacağız
import { Injectable } from '@nestjs/common';

import {
    Prisma,
} from '../../../generated/prisma/client.js';

import {
    PublicApiException,
} from '../../public-tenant/errors/public-api.exception.js';

import {
    PublicErrorCode,
} from '../../public-tenant/errors/public-error-code.js';

import type {
    CreateReservationDto,
} from './dto/create-reservation.dto.js';

//Şirket doğrulanıp kilitlendikten sonra hangi bilgiler üst servise döndürülecek
export type LockedReservationTenant = {
    tenantId: string;
    name: string;
    slug: string;
    timeZone: string;
    adminEmail: string;
};


@Injectable()
export class ReservationCatalogLockService {

    //Şirketi ve yöneticisini kilitleyerek rezervasyon almaya uygunluklarını doğrular
    //Şirket rezervasyon almaya uygun mu uygunsa transaction süresince ilgili kayıtları kilitle
    async lockTenant(
        tx: Prisma.TransactionClient,
        tenantId: string,
    ): Promise<LockedReservationTenant> {

        //Tenant sorgusu
        const tenants = await tx.$queryRaw<
            Array<{
                id: string;
                name: string;
                slug: string;
                timeZone: string;
            }>
        >`
            SELECT
                "id",
                "name",
                "slug",
                "timeZone"
            FROM "Tenant"
            WHERE "id" = ${tenantId}
                AND "status" = 'APPROVED'
            FOR SHARE
        `;
        //FOR SHARE:farklı müşterilerin aynı şirketten farklı araçlar için eşzamanlı rezervasyon oluşturabilsin

        const tenant = tenants[0];

        if (!tenant) {
            throw new PublicApiException(
                PublicErrorCode.RESOURCE_NOT_FOUND,
            );
        }

        //Tenant Admin sorgusu
        const admins = await tx.$queryRaw<
            Array<{ email: string }>
        >`
            SELECT "email"
            FROM "TenantAdmin"
            WHERE "tenantId" = ${tenantId}
                AND "passwordHash" IS NOT NULL
                AND "activatedAt" IS NOT NULL
                AND "emailVerifiedAt" IS NOT NULL
                AND "disabledAt" IS NULL
            FOR SHARE
        `;

        const admin = admins[0];

        if (!admin) {
            throw new PublicApiException(
                PublicErrorCode.RESOURCE_NOT_FOUND,
            );
        }

        return {
            tenantId: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
            timeZone: tenant.timeZone,
            adminEmail: admin.email,
        };
    }

    //Rezervasyonda kullanılacak araç, lokasyon ve ek hizmet kayıtlarını kilitler
    async lockCatalog(
        tx: Prisma.TransactionClient,
        tenantId: string,
        dto: CreateReservationDto,
    ): Promise<void> {

        //Lokasyon  idlerini hazırlama
        const locationIds = [
            ...new Set([
                dto.pickupLocationId,
                dto.returnLocationId,
            ]),
        ].sort();

        //Ek hizmet idlerini hazırlama
        const extraServiceIds = (
            dto.extras ?? []
        ).map(
            (extra) => extra.extraServiceId,
        ).sort();

        //Tekrarlı ek hizmet kontrolü
        if (
            new Set(extraServiceIds).size !==
            extraServiceIds.length
        ) {
            throw new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            );
        }

        //Araç kilitleme
        const vehicles = await tx.$queryRaw<
            Array<{ id: string }>
        >`
            SELECT "id"
            FROM "Vehicle"
            WHERE "id" = ${dto.vehicleId}
                AND "tenantId" = ${tenantId}
                AND "fleetStatus" = 'ACTIVE'
            FOR UPDATE
        `;
        //FOR UPDATE:araç üzerinde çakışan rezervasyon, durum ve fiyat işlemlerini transaction boyunca bekletir

        if (vehicles.length !== 1) {
            throw new PublicApiException(
                PublicErrorCode.RESERVATION_CONFLICT,
            );
        }

        const locations = await tx.$queryRaw<
            Array<{ id: string }>
        >`
            SELECT "id"
            FROM "Location"
            WHERE "tenantId" = ${tenantId}
                AND "id" IN (${Prisma.join(locationIds)})
                AND "isActive" = true
                AND "deletedAt" IS NULL
            ORDER BY "id" ASC
            FOR SHARE
        `;

        if (
            locations.length !== locationIds.length
        ) {
            throw new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            );
        }

        if (extraServiceIds.length === 0) {
            return;
        }

        const extraServices = await tx.$queryRaw<
            Array<{ id: string }>
        >`
            SELECT "id"
            FROM "ExtraService"
            WHERE "tenantId" = ${tenantId}
                AND "id" IN (${Prisma.join(extraServiceIds)})
                AND "isActive" = true
                AND "deletedAt" IS NULL
            ORDER BY "id" ASC
            FOR SHARE
        `;
        //Prisma.join:Bir dizideki değerleri SQL sorgusuna parametreli bir liste olarak eklememizi sağlar

        if (
            extraServices.length !==
            extraServiceIds.length
        ) {
            throw new PublicApiException(
                PublicErrorCode.VALIDATION_ERROR,
            );
        }
    }
}