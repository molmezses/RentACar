import { Injectable, NotFoundException, ConflictException, } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { CreateExtraServiceDto } from './dto/create-extra-service.dto.js';
import { toTenantExtraServiceResponse } from './extra-service-response.mapper.js';
import { TenantExtraServiceResponseDto } from './dto/extra-service-response.dto.js';
import { TenantExtraServiceListResponseDto } from './dto/extra-service-list-response.dto.js';
import { ListExtraServicesQueryDto } from './dto/list-extra-services-query.dto.js';
import {
    assertNonEmptyExtraServiceUpdate,
    type UpdateExtraServiceDto,
} from './dto/update-extra-service.dto.js';

@Injectable()
export class ExtraServicesService {
    constructor(private readonly prisma: PrismaService) { }

    //Giriş yapan şirket kendi kataloğuna yeni ek hizmet eklemesi
    async createForTenant(
        tenantId: string,
        dto: CreateExtraServiceDto,
    ): Promise<TenantExtraServiceResponseDto> {
        //this.prisma.extraService.create Extra Service tablosuna yeni ek servis ekler.
        const extraService = await this.prisma.extraService.create({
            //veritabanına kaydedilecek alanlar
            data: {
                tenantId,
                name: dto.name,
                description: dto.description?.trim() || null,
                isActive: dto.isActive ?? true,
                currency: dto.currency,
                price: new Prisma.Decimal(dto.price),
                pricingType: dto.pricingType,
                maxQuantity: dto.maxQuantity ?? 1,
            }
        });
        //oluşturulan kaydı response yapısına dönüştürür
        return toTenantExtraServiceResponse(extraService);
    }

    //Ek Hizmetleri listeleme
    async findAllForTenant(
        tenantId: string,
        query: ListExtraServicesQueryDto,
    ): Promise<TenantExtraServiceListResponseDto> {

        //Destructuring işlemi. query nesnesini içindeki değerleri ayrı değişkene aldık
        const {
            page,
            limit,
            search,
            pricingType,
            currency,
            isActive,
            sortBy,
            sortOrder,
        } = query;

        //Kaç kayıt atlanacak
        const skip = (page - 1) * limit;

        //Zorunlu filtreler
        const where: Prisma.ExtraServiceWhereInput = {
            tenantId,
            deletedAt: null,
        };

        //DYNAMIC FİLTRELEME
        if (pricingType !== undefined) {
            where.pricingType = pricingType;
        }

        if (currency !== undefined) {
            where.currency = currency;
        }

        if (isActive !== undefined) {
            where.isActive = isActive;
        }

        //ARAMA FİLTRESİ
        if (search) {
            where.OR = [
                {
                    name: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
                {

                    description: {
                        contains: search,
                        mode: 'insensitive',
                    }
                },
            ]
        }

        //Promise.all iki sorguyunun tamamlanmasını bekler, aynı anda çalışırlar
        const [extraServices, total] = await Promise.all([
            this.prisma.extraService.findMany({
                where,
                skip,
                take: limit,
                orderBy: [
                    { [sortBy]: sortOrder },  //hangi alana göre hangi yönde sıralama yapcak
                    { id: 'asc' },   //yukardaki değerler eşitse bu devreye girer
                ],
            }),
            this.prisma.extraService.count({
                where,
            }),
        ]);

        //ek hizmetler dizi olarak gelir
        const items = extraServices.map(toTenantExtraServiceResponse);
        const totalPages = Math.ceil(total / limit);

        return {
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages,
            }
        }
    }

    //Şirketin bir ek hizmetin detaylarını getirir
    async findOneForTenant(tenantId: string, id: string
    ): Promise<TenantExtraServiceResponseDto> {
        const extraService = await this.prisma.extraService.findFirst({
            where: {
                id,
                tenantId,
                deletedAt: null,
            }
        });

        if (!extraService) {
            throw new NotFoundException('Extra service not found.');
        }
        //Kayıt bulunursa mapper ile dönüştür ve return et
        return toTenantExtraServiceResponse(extraService);
    }

    //Extra Service Güncelleme
    async updateForTenant(
        tenantId: string,
        id: string,
        dto: UpdateExtraServiceDto,
    ): Promise<TenantExtraServiceResponseDto> {

        //Kullanıcının boş güncelleme isteğini göndermesini engeller
        assertNonEmptyExtraServiceUpdate(dto);

        const data: Prisma.ExtraServiceUpdateManyMutationInput = {};

        if (dto.name !== undefined) {
            data.name = dto.name;
        }

        if (dto.description !== undefined) {
            data.description = dto.description?.trim() || null;
        }

        if (dto.pricingType !== undefined) {
            data.pricingType = dto.pricingType;
        }

        if (dto.price !== undefined) {
            data.price = new Prisma.Decimal(dto.price);
        }

        if (dto.currency !== undefined) {
            data.currency = dto.currency;
        }

        if (dto.maxQuantity !== undefined) {
            data.maxQuantity = dto.maxQuantity;
        }

        if (dto.isActive !== undefined) {
            data.isActive = dto.isActive;
        }

        //updateManyAndReturn()	Koşullara uyan kayıtları günceller ve güncellenen kayıtların dizisini döndürür
        const updatedExtraServices = await this.prisma.extraService.updateManyAndReturn({
            where: {
                id,
                tenantId,
                deletedAt: null,
            },
            data,
        });

        if (updatedExtraServices.length === 0) {
            throw new NotFoundException('Extra service not found.');
        }

        return toTenantExtraServiceResponse(updatedExtraServices[0]);

    }

    //Extra Service silme
    //ReservationExtra tablosunda kayıt var mı varsa Soft delete yoksa Hard delete
    // Ek hizmeti güvenli şekilde silme
    // Extra Service silme
    // ReservationExtra tablosunda kayıt varsa Soft Delete, yoksa Hard Delete
    async deleteForTenant(
        tenantId: string,
        id: string,
    ): Promise<void> {
        try {
            // $transaction(): Birden fazla veritabanı işlemini tek bir transaction içerisinde gerçekleştirmemizi sağlar.
            await this.prisma.$transaction(async (tx) => {

                // Kaydı FOR UPDATE ile kilitler.
                // Transaction tamamlanana kadar çakışan işlemlerin kaydı değiştirmesini engeller.
                const lockedExtraServices = await tx.$queryRaw<{ id: string }[]>`
                SELECT "id"
                FROM "ExtraService"
                WHERE "id" = ${id}
                    AND "tenantId" = ${tenantId}
                    AND "deletedAt" IS NULL
                FOR UPDATE
            `;

                // Kayıt bulunamazsa, başka şirkete aitse veya silinmişse 404 hatası döndürür.
                if (lockedExtraServices.length === 0) {
                    throw new NotFoundException('Extra service not found.');
                }

                // Referans kontrolü. Daha önce herhangi bir rezervasyonda kullanıldı mı?
                const reservationExtra = await tx.reservationExtra.findFirst({
                    where: {
                        tenantId,
                        extraServiceId: id,
                    },
                    // Sadece bir referans olması yeterli, bu yüzden diğer alanlara bakmıyoruz.
                    select: {
                        id: true,
                    },
                });

                // Rezervasyon referansı varsa Soft Delete işlemi gerçekleştirir.
                if (reservationExtra) {

                    // id, tenantId ve deletedAt koşullarını sağlıyorsa
                    // ExtraService'i pasif hale getirir ve silinme tarihini kaydeder.
                    // updateMany: Veritabanında kayıt kalır, listede görünmez,
                    // rezervasyon ilişkileri korunur.
                    const result = await tx.extraService.updateMany({
                        where: {
                            id,
                            tenantId,
                            deletedAt: null,
                        },
                        data: {
                            deletedAt: new Date(),
                            isActive: false,
                        },
                    });

                    // Güncellenen kayıt sayısı 0 ise 404 hatası döndürür.
                    if (result.count === 0) {
                        throw new NotFoundException('Extra service not found.');
                    }

                } else {

                    // Herhangi bir rezervasyon referansı yoksa Hard Delete gerçekleştirir.
                    // deleteMany: Kayıt veritabanından tamamen silinir.
                    const result = await tx.extraService.deleteMany({
                        where: {
                            id,
                            tenantId,
                            deletedAt: null,
                        },
                    });

                    // Silinen kayıt sayısı 0 ise 404 hatası döndürür.
                    if (result.count === 0) {
                        throw new NotFoundException('Extra service not found.');
                    }
                }
            });

        } catch (error) {

            // P2003: Foreign Key Constraint ihlali.
            // Başka bir kayıt bu hizmete referans veriyorsa fiziksel silme engellenir.
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003'
            ) {
                throw new ConflictException(
                    'Extra service cannot be deleted because it is referenced by another record.',
                );
            }

            // P2003 dışındaki hataları tekrar fırlatır.
            // Hatanın yutulmasını ve başarısız işlemin başarılı görünmesini engeller.
            throw error;
        }
    }


}
