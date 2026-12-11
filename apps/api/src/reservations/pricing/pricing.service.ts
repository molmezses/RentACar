import { BadRequestException, Injectable } from '@nestjs/common';

import {
  FleetStatus,
  VehicleCurrency,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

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
  ) {}

  async findValidVehicle(tenantId: string, vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({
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
      throw new BadRequestException('Invalid or unavailable vehicle.');
    }

    return vehicle;
  }

  async findValidExtraServices(tenantId: string, extraServiceIds: string[]) {
    if (extraServiceIds.length > 20) {
      throw new BadRequestException('Too many extra services');
    }

    const uniqueIds = new Set(extraServiceIds);

    if (uniqueIds.size !== extraServiceIds.length) {
      throw new BadRequestException('Duplicate extra services');
    }

    const services = await this.prisma.extraService.findMany({
      where: {
        id: { in: extraServiceIds },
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

    if (services.length !== extraServiceIds.length) {
      throw new BadRequestException('Invalid or unavailable extra service');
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
  ) {
    const vehicle = await this.findValidVehicle(tenantId, vehicleId);

    const extraServiceIds = selections.map(
      (selection) => selection.extraServiceId,
    );

    const services = await this.findValidExtraServices(
      tenantId,
      extraServiceIds,
    );

    this.validateExtraSelections(selections, services, vehicle.currency);

    return {
      vehicle,
      services,
    };
  }

  calculateQuoteDays(pickupAt: Date, returnAt: Date): number {
    return calculateRentalDays(pickupAt, returnAt);
  }

  async calculateQuote(
    tenantId: string,
    vehicleId: string,
    pickupAt: Date,
    returnAt: Date,
    selections: Array<{
      extraServiceId: string;
      quantity: number;
    }>,
  ) {
    const rentalDays = this.calculateQuoteDays(pickupAt, returnAt);

    await this.availability.assertVehicleAvailable(
      tenantId,
      vehicleId,
      pickupAt,
      returnAt,
    );

    const { vehicle, services } = await this.loadPricingCatalog(
      tenantId,
      vehicleId,
      selections,
    );

    const vehicleTotal = calculateVehicleTotal(vehicle.dailyPrice, rentalDays);

    const serviceMap = new Map(
      services.map((service) => [service.id, service]),
    );

    const extraTotals = selections.map((selection) => {
      const extraService = serviceMap.get(selection.extraServiceId);

      if (!extraService) {
        throw new BadRequestException('Invalid extra service');
      }

      return calculateExtraTotal(
        extraService.price,
        extraService.pricingType,
        selection.quantity,
        rentalDays,
      );
    });

    const totals = calculateRentalTotal(vehicleTotal, extraTotals);

    if (vehicle.depositAmount !== null) {
      validateMoney(vehicle.depositAmount);
    }

    return {
      rentalDays,
      dailyPrice: vehicle.dailyPrice.toFixed(2),
      vehicleTotal: totals.vehicleTotal.toFixed(2),
      extrasTotal: totals.extrasTotal.toFixed(2),
      rentalTotal: totals.rentalTotal.toFixed(2),
      currency: vehicle.currency,
      depositAmount: vehicle.depositAmount?.toFixed(2) ?? null,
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
