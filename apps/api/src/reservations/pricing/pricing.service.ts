import { BadRequestException, Injectable } from '@nestjs/common';

import {
  FleetStatus,
  VehicleCurrency,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

import type {
  Prisma,
} from '../../../generated/prisma/client.js';

import { calculateRentalDays } from './calculate-rental-days.js';

import { calculateVehicleTotal } from './calculate-vehicle-total.js';

import { calculateExtraTotal } from './calculate-extra-total.js';
import { calculateRentalTotal } from './calculate-rental-total.js';

import { AvailabilityService } from '../availability/availability.service.js';

import { parseReservationDateRange } from '../utils/parse-reservation-date-range.js';

import { createQuoteToken } from './quote-token.js';

import { validateMoney } from './validate-money.js';

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
  ) { }

  //İlgili şirkete ait aktif araçcın fiyatlandırma bilgisini getirir
  async findValidVehicle(
    tenantId: string,
    vehicleId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {

    const vehicle = await db.vehicle.findFirst({
      where: {
        id: vehicleId,
        tenantId,
        fleetStatus: FleetStatus.ACTIVE,
      },
      select: {
        id: true,
        dailyPrice: true,
        currency: true,
        depositAmount: true,
      },
    });

    if (!vehicle) {
      throw new BadRequestException(
        'Invalid or unavailable vehicle.',
      );
    }

    return vehicle;
  }

  //Müşterinin seçtiği ek hizmetin fiyatlandırma bilgisini getirir
  async findValidExtraServices(
    tenantId: string,
    extraServiceIds: string[],
    db: Prisma.TransactionClient = this.prisma,
  ) {

    if (extraServiceIds.length > 20) {
      throw new BadRequestException(
        'Too many extra services',
      );
    }

    const uniqueIds = new Set(extraServiceIds);

    if (
      uniqueIds.size !== extraServiceIds.length
    ) {
      throw new BadRequestException(
        'Duplicate extra services',
      );
    }

    const services = await db.extraService.findMany({
      where: {
        id: {
          in: extraServiceIds,
        },
        tenantId,
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        pricingType: true,
        price: true,
        currency: true,
        maxQuantity: true,
      },
    });

    if (
      services.length !== extraServiceIds.length
    ) {
      throw new BadRequestException(
        'Invalid or unavailable extra service',
      );
    }

    return services;
  }

  validateExtraSelections(
    selections: Array<{
      extraServiceId: string;
      quantity: number;
    }>,
    services: Array<{
      id: string;
      maxQuantity: number;
      currency: VehicleCurrency;
    }>,
    vehicleCurrency: VehicleCurrency,
  ): void {
    const serviceMap = new Map(
      services.map((service) => [service.id, service]),
    );

    for (const selection of selections) {
      const service = serviceMap.get(selection.extraServiceId);

      if (!service) {
        throw new BadRequestException('Invalid extra service selection');
      }

      if (
        !Number.isSafeInteger(selection.quantity) ||
        selection.quantity < 1 ||
        selection.quantity > service.maxQuantity
      ) {
        throw new BadRequestException('Invalid extra service quantity');
      }

      if (service.currency !== vehicleCurrency) {
        throw new BadRequestException('Extra service currency mismatch');
      }
    }
  }

  async loadPricingCatalog(
    tenantId: string,
    vehicleId: string,
    selections: Array<{
      extraServiceId: string;
      quantity: number;
    }>,
    db: Prisma.TransactionClient = this.prisma,
  ) {

    //Aracın fiyatlandırma bilgisini getirir
    const vehicle =
      await this.findValidVehicle(
        tenantId,
        vehicleId,
        db,
      );

    //Seçilen ek hizmetlerin idsini çıkarır
    const extraServiceIds = selections.map(
      (selection) => selection.extraServiceId,
    );

    //Ek hizmetlerin fiyatlandırma bilgisini getirir
    const services =
      await this.findValidExtraServices(
        tenantId,
        extraServiceIds,
        db,
      );

    //Ek hizmetlerin para birimlerini ve adtlerini doğrular
    this.validateExtraSelections(
      selections,
      services,
      vehicle.currency,
    );

    //Araç ve hizmet bilgierini döndürme
    return {
      vehicle,
      services,
    };
  }

  calculateQuoteDays(pickupAt: Date, returnAt: Date): number {
    return calculateRentalDays(pickupAt, returnAt);
  }

  //Asıl hesaplama işlemini calculateQuoteDetails yapar , elde edilen sonuçtan sadece quote alanını alır
  async calculateQuote(
    tenantId: string,
    vehicleId: string,
    pickupAt: Date,
    returnAt: Date,
    selections: Array<{
        extraServiceId: string;
        quantity: number;
    }>,
    db?: Prisma.TransactionClient,
) {

    const { quote } =
        await this.calculateQuoteDetails(
            tenantId,
            vehicleId,
            pickupAt,
            returnAt,
            selections,
            db,
        );

    return quote;
}


async calculateQuoteDetails(
    tenantId: string,
    vehicleId: string,
    pickupAt: Date,
    returnAt: Date,
    selections: Array<{
        extraServiceId: string;
        quantity: number;
    }>,
    db?: Prisma.TransactionClient,
) {

    const rentalDays = this.calculateQuoteDays(
        pickupAt,
        returnAt,
    );

    //Transaction gönderildi mi gönderidiyse müsait mi
    if (db !== undefined) {

        await this.availability.assertVehicleAvailable(
            tenantId,
            vehicleId,
            pickupAt,
            returnAt,
            db,
        );

    } else {

        await this.availability.assertVehicleAvailable(
            tenantId,
            vehicleId,
            pickupAt,
            returnAt,
        );
    }

    const { vehicle, services } =
        await this.loadPricingCatalog(
            tenantId,
            vehicleId,
            selections,
            db,
        );

    const vehicleTotal = calculateVehicleTotal(
        vehicle.dailyPrice,
        rentalDays,
    );

    //Ek hizmetleri id leri üzerinden bulabileceğimiz veri yapısına dönüştürüyoruz
    const serviceMap = new Map(
        services.map(
            (service) => [service.id, service],
        ),
    );

    //Müşterinin seçtiği her ek hizmet için rezervasyon anındaki hizmet bilgilerini ve toplam fiyatını içeren yeni bir nesne oluşturuyoruz
    const extraLines = selections.map((selection) => {

        const extraService = serviceMap.get(
            selection.extraServiceId,
        );

        if (!extraService) {
            throw new BadRequestException(
                'Invalid extra service',
            );
        }

        const totalPrice = calculateExtraTotal(
            extraService.price,
            extraService.pricingType,
            selection.quantity,
            rentalDays,
        );

        return {
            extraServiceId: extraService.id,

            nameSnapshot: extraService.name,

            pricingTypeSnapshot:
                extraService.pricingType,

            unitPriceSnapshot:
                extraService.price,

            currencySnapshot:
                extraService.currency,

            quantity:
                selection.quantity,

            totalPrice,
        };
    });

    const totals = calculateRentalTotal(
        vehicleTotal,
        extraLines.map(
            (extra) => extra.totalPrice,
        ),
    );

    if (vehicle.depositAmount !== null) {
        validateMoney(vehicle.depositAmount);
    }

    const quote = {
        rentalDays,

        dailyPrice:
            vehicle.dailyPrice.toFixed(2),

        vehicleTotal:
            totals.vehicleTotal.toFixed(2),

        extrasTotal:
            totals.extrasTotal.toFixed(2),

        rentalTotal:
            totals.rentalTotal.toFixed(2),

        currency:
            vehicle.currency,

        depositAmount:
            vehicle.depositAmount?.toFixed(2) ?? null,
    };

    return {
        quote,  //Toplam fiyat, günlük fiyat, depozito, para birimi ve kiralama süresi
        extraLines,  //Her ek hizmetin snapshot alanları ve ayrı toplam fiyatı
    };
}

  async calculateQuoteFromInputs(
    tenantId: string,
    vehicleId: string,
    pickupLocationId: string,
    returnLocationId: string,
    pickupAtInput: string,
    returnAtInput: string,
    tenantTimeZone: string,
    selections: Array<{
      extraServiceId: string;
      quantity: number;
    }>,
  ) {
    const { pickupLocation, returnLocation } =
      await this.availability.validateLocations(
        tenantId,
        pickupLocationId,
        returnLocationId,
      );

    const pickupTimeZone = pickupLocation.timeZone ?? tenantTimeZone;

    const returnTimeZone = returnLocation.timeZone ?? tenantTimeZone;

    let pickupAt: Date;
    let returnAt: Date;

    try {
      const range = parseReservationDateRange(
        pickupAtInput,
        returnAtInput,
        pickupTimeZone,
        returnTimeZone,
      );

      pickupAt = range.pickupAt;
      returnAt = range.returnAt;
    } catch {
      throw new BadRequestException('Invalid reservation date or time zone');
    }

    // Tarih aralığını ve 90 günlük sınırı doğrula.
    calculateRentalDays(pickupAt, returnAt);

    const quote = await this.calculateQuote(
      tenantId,
      vehicleId,
      pickupAt,
      returnAt,
      selections,
    );

    const quoteToken = createQuoteToken({
      tenantId,
      vehicleId,
      pickupLocationId,
      returnLocationId,

      pickupAt: pickupAt.toISOString(),
      returnAt: returnAt.toISOString(),

      extras: selections
        .map((selection) => ({
          extraServiceId: selection.extraServiceId,
          quantity: selection.quantity,
        }))
        .sort((a, b) => a.extraServiceId.localeCompare(b.extraServiceId)),

      rentalDays: quote.rentalDays,
      dailyPrice: quote.dailyPrice,
      vehicleTotal: quote.vehicleTotal,
      extrasTotal: quote.extrasTotal,
      rentalTotal: quote.rentalTotal,
      depositAmount: quote.depositAmount,
      currency: quote.currency,
    });

    return {
      ...quote,
      quoteToken,
    };
  }
}
