
export function isAdultAtPickup(
  dateOfBirth: Date,
  pickupAt: Date,
  pickupTimeZone: string,
): boolean {
  if (
    !Number.isFinite(dateOfBirth.getTime()) ||
    !Number.isFinite(pickupAt.getTime())
  ) {
    throw new Error("Invalid date.");
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: pickupTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(pickupAt);

  const getPart = (type: string): number => {
    const value = parts.find(
      (part) => part.type === type,
    )?.value;

    if (!value) {
      throw new Error("Invalid local date.");
    }

    return Number(value);
  };

  const pickupYear = getPart("year");
  const pickupMonth = getPart("month");
  const pickupDay = getPart("day");

  // PostgreSQL @db.Date değerini UTC takvim tarihi
  // olarak ele alıyoruz; saat dilimine çevirmiyoruz.
  const birthYear = dateOfBirth.getUTCFullYear();
  const birthMonth = dateOfBirth.getUTCMonth() + 1;
  const birthDay = dateOfBirth.getUTCDate();

  let age = pickupYear - birthYear;

  const birthdayNotReached =
    pickupMonth < birthMonth ||
    (
      pickupMonth === birthMonth &&
      pickupDay < birthDay
    );

  if (birthdayNotReached) {
    age--;
  }

  return age >= 18;
}
