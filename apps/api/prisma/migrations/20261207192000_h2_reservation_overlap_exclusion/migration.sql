
-- H2: Reservation availability concurrency protection

CREATE EXTENSION IF NOT EXISTS btree_gist;


ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_confirmed_no_overlap"
EXCLUDE USING gist (
  "tenantId" WITH =,
  "vehicleId" WITH =,
  tstzrange("pickupAt", "returnAt", '[)') WITH &&
)
WHERE ("status" = 'CONFIRMED');
