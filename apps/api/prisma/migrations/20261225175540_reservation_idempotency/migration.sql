-- CreateTable
CREATE TABLE "ReservationIdempotency" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "keyHash" VARCHAR(64) NOT NULL,
    "requestFingerprint" VARCHAR(64) NOT NULL,
    "fingerprintKeyVersion" INTEGER NOT NULL,
    "reservationId" TEXT NOT NULL,
    "encryptedResponse" TEXT,
    "responseExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReservationIdempotency_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReservationIdempotency_responseExpiresAt_idx" ON "ReservationIdempotency"("responseExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReservationIdempotency_tenantId_keyHash_key" ON "ReservationIdempotency"("tenantId", "keyHash");

-- CreateIndex
CREATE UNIQUE INDEX "ReservationIdempotency_reservationId_tenantId_key" ON "ReservationIdempotency"("reservationId", "tenantId");

-- AddForeignKey
ALTER TABLE "ReservationIdempotency" ADD CONSTRAINT "ReservationIdempotency_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationIdempotency" ADD CONSTRAINT "ReservationIdempotency_reservationId_tenantId_fkey" FOREIGN KEY ("reservationId", "tenantId") REFERENCES "Reservation"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;
