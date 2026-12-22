-- CreateEnum
CREATE TYPE "ReservationOutboxEventType" AS ENUM ('CREATED_CUSTOMER', 'CREATED_TENANT', 'CONFIRMED_CUSTOMER', 'REJECTED_CUSTOMER', 'CANCELLED_CUSTOMER');

-- CreateEnum
CREATE TYPE "ReservationOutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "ReservationOutbox" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "eventType" "ReservationOutboxEventType" NOT NULL,
    "status" "ReservationOutboxStatus" NOT NULL DEFAULT 'PENDING',
    "recipientEmail" TEXT NOT NULL,
    "encryptedPayload" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3),
    "lockedUntil" TIMESTAMP(3),
    "claimId" TEXT,
    "sentAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReservationOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReservationOutbox_claimId_key" ON "ReservationOutbox"("claimId");

-- CreateIndex
CREATE INDEX "ReservationOutbox_status_nextAttemptAt_idx" ON "ReservationOutbox"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "ReservationOutbox_status_lockedUntil_idx" ON "ReservationOutbox"("status", "lockedUntil");

-- CreateIndex
CREATE INDEX "ReservationOutbox_tenantId_createdAt_idx" ON "ReservationOutbox"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReservationOutbox_tenantId_reservationId_eventType_key" ON "ReservationOutbox"("tenantId", "reservationId", "eventType");

-- AddForeignKey
ALTER TABLE "ReservationOutbox" ADD CONSTRAINT "ReservationOutbox_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationOutbox" ADD CONSTRAINT "ReservationOutbox_reservationId_tenantId_fkey" FOREIGN KEY ("reservationId", "tenantId") REFERENCES "Reservation"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

