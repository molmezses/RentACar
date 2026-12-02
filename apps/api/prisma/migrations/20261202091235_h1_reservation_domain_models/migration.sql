/*
  Warnings:

  - A unique constraint covering the columns `[id,tenantId]` on the table `TenantAdmin` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[id,tenantId]` on the table `Vehicle` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('BRANCH', 'AIRPORT', 'HOTEL', 'OTHER');

-- CreateEnum
CREATE TYPE "ExtraServicePricingType" AS ENUM ('PER_DAY', 'FIXED');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "timeZone" TEXT NOT NULL DEFAULT 'Europe/Istanbul';

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LocationType" NOT NULL,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "allowsPickup" BOOLEAN NOT NULL DEFAULT true,
    "allowsReturn" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "timeZone" TEXT,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExtraService" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "pricingType" "ExtraServicePricingType" NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "currency" "VehicleCurrency" NOT NULL,
    "maxQuantity" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExtraService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reservation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "pickupLocationId" TEXT NOT NULL,
    "returnLocationId" TEXT NOT NULL,
    "pickupAt" TIMESTAMPTZ(3) NOT NULL,
    "returnAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
    "decidedByTenantAdminId" TEXT,
    "trackingCodeHash" TEXT NOT NULL,
    "trackingKeyVersion" INTEGER NOT NULL,
    "flightNumber" TEXT,
    "customerFirstNameSnapshot" TEXT NOT NULL,
    "customerLastNameSnapshot" TEXT NOT NULL,
    "customerPhoneSnapshot" TEXT NOT NULL,
    "customerEmailSnapshot" TEXT NOT NULL,
    "vehicleMakeSnapshot" TEXT NOT NULL,
    "vehicleModelSnapshot" TEXT NOT NULL,
    "vehiclePlateSnapshot" TEXT NOT NULL,
    "vehicleCategorySnapshot" "VehicleCategory" NOT NULL,
    "pickupLocationNameSnapshot" TEXT NOT NULL,
    "pickupLocationAddressSnapshot" TEXT,
    "returnLocationNameSnapshot" TEXT NOT NULL,
    "returnLocationAddressSnapshot" TEXT,
    "rentalDays" INTEGER NOT NULL,
    "dailyPriceSnapshot" DECIMAL(12,2) NOT NULL,
    "vehicleTotal" DECIMAL(12,2) NOT NULL,
    "extrasTotal" DECIMAL(12,2) NOT NULL,
    "rentalTotal" DECIMAL(12,2) NOT NULL,
    "depositAmountSnapshot" DECIMAL(12,2),
    "currency" "VehicleCurrency" NOT NULL,
    "confirmedAt" TIMESTAMPTZ(3),
    "rejectedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReservationExtra" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "extraServiceId" TEXT,
    "nameSnapshot" TEXT NOT NULL,
    "pricingTypeSnapshot" "ExtraServicePricingType" NOT NULL,
    "unitPriceSnapshot" DECIMAL(12,2) NOT NULL,
    "currencySnapshot" "VehicleCurrency" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReservationExtra_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Customer_tenantId_createdAt_idx" ON "Customer"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_id_tenantId_key" ON "Customer"("id", "tenantId");

-- CreateIndex
CREATE INDEX "Location_tenantId_isActive_idx" ON "Location"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "Location_tenantId_deletedAt_idx" ON "Location"("tenantId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Location_id_tenantId_key" ON "Location"("id", "tenantId");

-- CreateIndex
CREATE INDEX "ExtraService_tenantId_isActive_idx" ON "ExtraService"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "ExtraService_tenantId_deletedAt_idx" ON "ExtraService"("tenantId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExtraService_id_tenantId_key" ON "ExtraService"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Reservation_trackingCodeHash_key" ON "Reservation"("trackingCodeHash");

-- CreateIndex
CREATE INDEX "Reservation_tenantId_status_idx" ON "Reservation"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Reservation_tenantId_pickupAt_idx" ON "Reservation"("tenantId", "pickupAt");

-- CreateIndex
CREATE INDEX "Reservation_tenantId_customerId_idx" ON "Reservation"("tenantId", "customerId");

-- CreateIndex
CREATE INDEX "Reservation_tenantId_vehicleId_pickupAt_idx" ON "Reservation"("tenantId", "vehicleId", "pickupAt");

-- CreateIndex
CREATE UNIQUE INDEX "Reservation_id_tenantId_key" ON "Reservation"("id", "tenantId");

-- CreateIndex
CREATE INDEX "ReservationExtra_tenantId_reservationId_idx" ON "ReservationExtra"("tenantId", "reservationId");

-- CreateIndex
CREATE INDEX "ReservationExtra_tenantId_extraServiceId_idx" ON "ReservationExtra"("tenantId", "extraServiceId");

-- CreateIndex
CREATE UNIQUE INDEX "ReservationExtra_tenantId_reservationId_extraServiceId_key" ON "ReservationExtra"("tenantId", "reservationId", "extraServiceId");

-- CreateIndex
CREATE UNIQUE INDEX "TenantAdmin_id_tenantId_key" ON "TenantAdmin"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_id_tenantId_key" ON "Vehicle"("id", "tenantId");

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExtraService" ADD CONSTRAINT "ExtraService_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_decidedByTenantAdminId_tenantId_fkey" FOREIGN KEY ("decidedByTenantAdminId", "tenantId") REFERENCES "TenantAdmin"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_customerId_tenantId_fkey" FOREIGN KEY ("customerId", "tenantId") REFERENCES "Customer"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_vehicleId_tenantId_fkey" FOREIGN KEY ("vehicleId", "tenantId") REFERENCES "Vehicle"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_pickupLocationId_tenantId_fkey" FOREIGN KEY ("pickupLocationId", "tenantId") REFERENCES "Location"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_returnLocationId_tenantId_fkey" FOREIGN KEY ("returnLocationId", "tenantId") REFERENCES "Location"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationExtra" ADD CONSTRAINT "ReservationExtra_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationExtra" ADD CONSTRAINT "ReservationExtra_reservationId_tenantId_fkey" FOREIGN KEY ("reservationId", "tenantId") REFERENCES "Reservation"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationExtra" ADD CONSTRAINT "ReservationExtra_extraServiceId_tenantId_fkey" FOREIGN KEY ("extraServiceId", "tenantId") REFERENCES "ExtraService"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Vehicle: prices cannot be negative
ALTER TABLE "Vehicle"
ADD CONSTRAINT "Vehicle_dailyPrice_nonnegative_check"
CHECK ("dailyPrice" >= 0);

ALTER TABLE "Vehicle"
ADD CONSTRAINT "Vehicle_depositAmount_nonnegative_check"
CHECK ("depositAmount" >= 0);

ALTER TABLE "Vehicle"
ADD CONSTRAINT "Vehicle_extraKmPrice_nonnegative_check"
CHECK ("extraKmPrice" >= 0);

-- ExtraService: price and quantity
ALTER TABLE "ExtraService"
ADD CONSTRAINT "ExtraService_price_nonnegative_check"
CHECK ("price" >= 0);

ALTER TABLE "ExtraService"
ADD CONSTRAINT "ExtraService_maxQuantity_positive_check"
CHECK ("maxQuantity" > 0);

-- Reservation: rental period and prices
ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_valid_period_check"
CHECK ("returnAt" > "pickupAt");

ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_rentalDays_positive_check"
CHECK ("rentalDays" > 0);

ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_prices_nonnegative_check"
CHECK (
  "dailyPriceSnapshot" >= 0
  AND "vehicleTotal" >= 0
  AND "extrasTotal" >= 0
  AND "rentalTotal" >= 0
  AND "depositAmountSnapshot" >= 0
);

-- ReservationExtra: quantity and prices
ALTER TABLE "ReservationExtra"
ADD CONSTRAINT "ReservationExtra_quantity_positive_check"
CHECK ("quantity" > 0);

ALTER TABLE "ReservationExtra"
ADD CONSTRAINT "ReservationExtra_prices_nonnegative_check"
CHECK (
  "unitPriceSnapshot" >= 0
  AND "totalPrice" >= 0
);

ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_total_consistency_check"
CHECK ("rentalTotal" = "vehicleTotal" + "extrasTotal");

-- Tracking key version must be positive
ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_trackingKeyVersion_positive_check"
CHECK ("trackingKeyVersion" > 0);

-- Rental duration must match the billed days
ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_rentalDays_consistency_check"
CHECK (
  "rentalDays" = CEIL(
    EXTRACT(EPOCH FROM ("returnAt" - "pickupAt")) / 86400.0
  )
);

-- Extra service quantities and totals must be valid
ALTER TABLE "ReservationExtra"
ADD CONSTRAINT "ReservationExtra_total_consistency_check"
CHECK (
  "totalPrice" >= 0
);



