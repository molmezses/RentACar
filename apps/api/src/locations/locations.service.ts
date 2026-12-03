import { Injectable, NotFoundException, ConflictException, } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateLocationDto } from './dto/create-location.dto.js';
import { toTenantLocationResponse } from './location-response.mapper.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ListLocationsQueryDto } from './dto/list-locations-query.dto.js';
import type { TenantLocationListResponseDto } from './dto/location-list-response.dto.js';
import type { TenantLocationResponseDto } from './dto/location-response.dto.js';
import {
    assertNonEmptyLocationUpdate,
    type UpdateLocationDto,
} from './dto/update-location.dto.js';

@Injectable()
export class LocationsService {
    constructor(private readonly prisma: PrismaService) { }

    //Giriş yapan şirketin kendi şirketine lokasyon eklmesini sağalr
    async createForTenant(
        tenantId: string,
        dto: CreateLocationDto,) {
        //this.prisma.location.create Lokasyon tablosuna yeni lokasyon ekler
        const location = await this.prisma.location.create({
            //data: veritabanına kaydedilecek alanları içerir
            data: {
                tenantId,
                name: dto.name,
                type: dto.type,
                address: dto.address?.trim() || null,
                isActive: dto.isActive ?? true,
                allowsPickup: dto.allowsPickup ?? true,
                allowsReturn: dto.allowsReturn ?? true,
            },
        });
        //Oluşturulan kaydı response yapısına dönüştürür
        return toTenantLocationResponse(location);
    }

    //Şirketin kendi lokasyonlarını listelemesi için kullanılcak
    async findAllForTenant(
        tenantId: string,
        query: ListLocationsQueryDto,
    ): Promise<TenantLocationListResponseDto> {

        const {
            page,
            limit,
            search,
            type,
            isActive,
            sortBy,
            sortOrder,
        } = query;

        //Başlangıçtan itibaren kaç kayıt atlanacak
        const skip = (page - 1) * limit;

        //Zorunlu filtreler-Kullanıcı filtre göndermezse bile bunlar uygulancak
        const where: Prisma.LocationWhereInput = {
            tenantId,
            deletedAt: null,
        };

        //DYNAMIC FILTERING
        //Kullanıcı lokasyon tipine veya aktiflik durumuna göre filtreleme yapmak isteyebilir
        if (type !== undefined) {
            where.type = type;
        }
        //Filtre uygulansın mı undefined demek kullanıcı aktiflik filtresi göndermedi demek
        if (isActive !== undefined) {
            where.isActive = isActive;
        }

        //ARAMA FİLTRESİ
        if (search) {
            where.OR = [
                { //insensitive:büyük-küçük harf duyarlılığını kaldırır
                    name: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
                {
                    address: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
            ];
        }

        //Promise.all() iki sorgunun tamamlanmasını bekler
        const [locations, total] = await Promise.all([
            this.prisma.location.findMany({
                where,  //filtreleme koşullarını belirler
                skip,   //başlangıçtan itibran kaç kayıt atlancak
                take: limit, //en fazla kaç kayıt getirilcek
                orderBy: [ //sıralama koşullarını belirler
                    { [sortBy]: sortOrder },
                    { id: 'asc' },
                ],

            }),
            this.prisma.location.count({
                where,
            }),
        ]);
        //lokasyon dizisi geldiği için map kullanıyoruz
        const items = locations.map(toTenantLocationResponse);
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


    //Şirketin bir lokasyonunun detaylarını getirir
    async findOneForTenant(
        tenantId: string,
        id: string,
    ): Promise<TenantLocationResponseDto> {
        const location = await this.prisma.location.findFirst({
            where: {
                tenantId,
                id,
                deletedAt: null,
            }
        });

        if (!location) {
            throw new NotFoundException('Location not found.');
        }

        return toTenantLocationResponse(location);
    }

    //Lokasyon güncelleme
    async updateForTenant(
        tenantId: string,
        id: string,
        dto: UpdateLocationDto, //güncellenmesini istediğimiz alanalr
    ): Promise<TenantLocationResponseDto> {

        //Kullanıcının boş güncelleme isteğini göndermesini engeller
        assertNonEmptyLocationUpdate(dto);

        const data: Prisma.LocationUpdateManyMutationInput = {};

        if (dto.name !== undefined) {
            data.name = dto.name;
        }
        if (dto.type !== undefined) {
            data.type = dto.type;
        }

        //address=undefined demek adrese dokunma demek
        if (dto.address !== undefined) {
            data.address = dto.address?.trim() || null;
        }

        if (dto.isActive !== undefined) {
            data.isActive = dto.isActive;
        }

        if (dto.allowsPickup !== undefined) {
            data.allowsPickup = dto.allowsPickup;
        }

        if (dto.allowsReturn !== undefined) {
            data.allowsReturn = dto.allowsReturn;
        }
        //updateManyAndReturn()	Koşullara uyan kayıtları günceller ve güncellenen kayıtların dizisini döndürür
        const updatedLocations = await this.prisma.location.updateManyAndReturn({
            where: {
                id,
                tenantId,
                deletedAt: null,
            },
            data,
        })

        if (updatedLocations.length === 0) {
            throw new NotFoundException('Location not found.');
        }

        return toTenantLocationResponse(updatedLocations[0]);
    }


    //Lokasyon hiçbir rezervasyonda kullanılmamışsa Hard Delete.
    //Lokasyon bir rezervasyonda teslim alma veya teslim etme noktası olarak kullanılmışsa Soft Delete.
    async deleteForTenant(
        tenantId: string,
        id: string,
    ): Promise<void> {

        try {
                //tx, transaction içerisindeki veritabanı işlemlerini gerçekleştirmemizi sağlayan istemcidir
                await this.prisma.$transaction(async (tx) => {
                    const lockedLocations = await tx.$queryRaw<{ id: string }[]>`
                SELECT "id"
                FROM "Location"
                WHERE "id" = ${id}
                    AND "tenantId" = ${tenantId}
                    AND "deletedAt" IS NULL
                FOR UPDATE
            `;

                    if (lockedLocations.length === 0) {
                        throw new NotFoundException('Location not found.');
                    }

                    const reservation = await tx.reservation.findFirst({
                        where: {
                            tenantId,
                            OR: [
                                { pickupLocationId: id },
                                { returnLocationId: id },
                            ],
                        },
                        select: {
                            id: true,
                        },
                    });
                    //Rezervasyonu bulursa id,tenantId ve deletedAt koşullarını sağlıyorsa lokasyonu pasif hale getir ve silinme tarihini kaydet
                    if (reservation) {
                        //Soft delete işlemi - rezervasyon varsa
                        const updatedLocation = await tx.location.updateMany({
                            where: {
                                id,
                                tenantId,
                                deletedAt: null,
                            },
                            data: {
                                isActive: false,
                                deletedAt: new Date(),
                            },
                        });

                        if (updatedLocation.count === 0) {
                            throw new NotFoundException('Location not found.');
                        }

                        return;  //transaction içerisindeki fonksiyonun çalışmasını sonlandırmak için kullanılır
                    }
                    //deleteMany:kaç tane kayıt silindi
                    const deletedLocation = await tx.location.deleteMany({
                        where: {
                            id,
                            tenantId,
                            deletedAt: null,
                        },
                    });
                    //count 1 lokasyon silindi count 0 hiçbir lokasyon silinmedi
                    if (deletedLocation.count === 0) {
                        throw new NotFoundException('Location not found.');
                    }

                });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003' //foreign key hatası mı 
            ) {
                throw new ConflictException(
                    'Location cannot be deleted because it is referenced by another record.',
                );
            }

            throw error;
        }
    }

}
