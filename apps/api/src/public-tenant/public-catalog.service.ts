import type { PublicTenantResponseDto } from "./dto/public-tenant-response.dto.js";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { PublicTenantContext } from "./public-tenant-context.js";
import { toPublicTenantResponse } from "./public-tenant-response.mapper.js";
import type { PublicLocationResponseDto } from "./dto/public-location-response.dto.js";
import { toPublicLocationResponse } from "./public-location-response.mapper.js";
import type { PublicExtraServiceResponseDto } from "./dto/public-extra-service-response.dto.js";
import { toPublicExtraServiceResponse } from "./public-extra-service-response.mapper.js";

@Injectable()
export class PublicCatalogService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    //resolver'dan gelen şirket bilgilerini müşteriye gösterilebilecek formata dönüştürür
    getTenant(context: PublicTenantContext): PublicTenantResponseDto {
        return toPublicTenantResponse(context);
    }

    //Müşteri araç kiralamak için siteye dirdiğinde araç teslim alma ve iade noktalarını görebilmeli
    async findLocations(context: PublicTenantContext): Promise<PublicLocationResponseDto[]> {
        const locations = await this.prisma.location.findMany({
            //filtreleem yapar
            where: {
                tenantId: context.tenantId,  //sadece ilgili şirketin lokasyonları
                isActive: true, //aktif lokasyonlar
                deletedAt: null, //silinmemiş lokasyonlar
                OR: [
                    { allowsPickup: true },
                    { allowsReturn: true },
                ]
            },
            select: {
                id: true,
                name: true,
                type: true,
                address: true,
                allowsPickup: true,
                allowsReturn: true,
                timeZone: true,
            },
            orderBy: [
                { name: 'asc' },
                { id: 'asc' },
            ],
        });

        return locations.map(toPublicLocationResponse);
    }


    //Müşterilerin araç kiralarken seçebileceği ek hizmetleri getirme
    async findExtraServices(context: PublicTenantContext): Promise<PublicExtraServiceResponseDto[]> {
        const extraServices = await this.prisma.extraService.findMany({
            //filtrelem koşulları
            where: {
                tenantId: context.tenantId,
                isActive: true,
                deletedAt: null,
            },
            select: {
                id: true,
                name: true,
                description: true,
                pricingType: true,
                price: true,
                currency: true,
                maxQuantity: true,
            },
            orderBy: [
                { name: 'asc' },
                { id: 'asc' },
            ],
        });

        return extraServices.map(toPublicExtraServiceResponse);
    }

}