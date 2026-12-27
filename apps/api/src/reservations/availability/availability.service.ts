import { BadRequestException, Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  FleetStatus,
  ReservationStatus,
} from '../../../generated/prisma/client.js';

import { validateAvailabilityPagination } from './availability-pagination.js';

import { parseReservationDateRange } from '../utils/parse-reservation-date-range.js';

import type {
  Prisma,
} from '../../../generated/prisma/client.js';

const MAX_AVAILABILITY_DURATION_DAYS = 90;

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) { }

  private validateDateRange(pickupAt: Date, returnAt: Date): void {
    if (
      !(pickupAt instanceof Date) ||
      !(returnAt instanceof Date) ||
      !Number.isFinite(pickupAt.getTime()) ||
      !Number.isFinite(returnAt.getTime()) ||
      pickupAt >= returnAt
    ) {
      throw new BadRequestException('Invalid reservation date range');
    }

    const durationMs = returnAt.getTime() - pickupAt.getTime();

    const maxDurationMs = MAX_AVAILABILITY_DURATION_DAYS * 24 * 60 * 60 * 1000;

    if (durationMs > maxDurationMs) {
      throw new BadRequestException(
        'Reservation date range exceeds maximum duration',
      );
    }
  }

  async findAvailableVehicles(
    tenantId: string,
    pickupAt: Date,
    returnAt: Date,
    page = 1,
    limit = 20,
  ) {
    this.validateDateRange(pickupAt, returnAt);

    const pagination = validateAvailabilityPagination(page, limit);

    const vehicles = await this.prisma.vehicle.findMany({
      select: {
        id: true,
        make: true,
        model: true,
        modelYear: true,
        category: true,
        transmission: true,
        fuelType: true,
        seatCount: true,
        hasAirConditioning: true,
        dailyPrice: true,
        currency: true,
      },

      where: {
        tenantId,
        fleetStatus: FleetStatus.ACTIVE,
        reservations: {
          none: {
            status: ReservationStatus.CONFIRMED,
            pickupAt: { lt: returnAt },
            returnAt: { gt: pickupAt },
          },
        },
      },
      orderBy: {
        id: 'asc',
      },
      skip: pagination.skip,
      take: pagination.limit + 1,
    });

    const hasNextPage = vehicles.length > pagination.limit;

    return {
      items: vehicles
        .slice(0, pagination.limit)
        .map((vehicle) => ({
          id: vehicle.id,
          make: vehicle.make,
          model: vehicle.model,
          modelYear: vehicle.modelYear,
          category: vehicle.category,
          transmission: vehicle.transmission,
          fuelType: vehicle.fuelType,
          seatCount: vehicle.seatCount,
          hasAirConditioning: vehicle.hasAirConditioning,
          dailyPrice: vehicle.dailyPrice.toFixed(2),
          currency: vehicle.currency,
        })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        hasNextPage,
      },
    };
  }

  async findValidPickupLocation(
    tenantId: string,
    locationId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    return db.location.findFirst({
      where: {
        id: locationId,
        tenantId,
        isActive: true,
        deletedAt: null,
        allowsPickup: true,
      },
    });
  }


  async findValidReturnLocation(
    tenantId: string,
    locationId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    return db.location.findFirst({
      where: {
        id: locationId,
        tenantId,
        isActive: true,
        deletedAt: null,
        allowsReturn: true,
      },
    });
  }


  async validateLocations(
    tenantId: string,
    pickupLocationId: string,
    returnLocationId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {

    const [
      pickupLocation,
      returnLocation,
    ] = await Promise.all([

      this.findValidPickupLocation(
        tenantId,
        pickupLocationId,
        db,
      ),

      this.findValidReturnLocation(
        tenantId,
        returnLocationId,
        db,
      ),
    ]);

    if (!pickupLocation || !returnLocation) {
      throw new BadRequestException(
        'Invalid pickup or return location',
      );
    }

    return {
      pickupLocation,
      returnLocation,
    };
  }

  async findAvailableVehiclesForLocations(
    tenantId: string,
    pickupLocationId: string,
    returnLocationId: string,
    pickupAt: Date,
    returnAt: Date,
    page = 1,
    limit = 20,
  ) {
    this.validateDateRange(pickupAt, returnAt);

    validateAvailabilityPagination(page, limit);

    await this.validateLocations(tenantId, pickupLocationId, returnLocationId);

    return this.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
      page,
      limit,
    );
  }

  async findAvailableVehiclesFromInputs(
    tenantId: string,
    pickupLocationId: string,
    returnLocationId: string,
    pickupAtInput: string,
    returnAtInput: string,
    tenantTimeZone: string,
    page = 1,
    limit = 20,
  ) {
    validateAvailabilityPagination(page, limit);

    const { pickupLocation, returnLocation } = await this.validateLocations(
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
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      if (error instanceof Error) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }

    return this.findAvailableVehicles(
      tenantId,
      pickupAt,
      returnAt,
      page,
      limit,
    );
  }

  async assertVehicleAvailable(
    tenantId: string,
    vehicleId: string,
    pickupAt: Date,
    returnAt: Date,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {

    this.validateDateRange(
      pickupAt,
      returnAt,
    );

    const vehicle = await db.vehicle.findFirst({
      where: {
        id: vehicleId,
        tenantId,
        fleetStatus: FleetStatus.ACTIVE,
        //müşterinin seçtiği tarih aralığıyla çakışan, onaylanmış bir rezervasyon bulunmasın
        reservations: {
          none: {
            status: ReservationStatus.CONFIRMED,

            pickupAt: {
              lt: returnAt,
            },

            returnAt: {
              gt: pickupAt,
            },
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!vehicle) {
      throw new ConflictException(
        'Vehicle is not available for the selected dates.',
      );
    }
  }
}
