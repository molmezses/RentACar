const ISO_INSTANT_WITH_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/;

// Artık yıl kontrolü
function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

// Bir ayın kaç gün çektiğini hesaplar
function daysInMonth(year: number, month: number): number {
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (month === 2 && isLeapYear(year)) {
    return 29;
  }

  return days[month - 1] ?? 0;
}

// ISO 8601 tarihini doğrular ve Date nesnesine dönüştürür
export function parseIsoInstant(value: string): Date {
  const match = ISO_INSTANT_WITH_OFFSET.exec(value);

  // 1. Format kontrolü
  if (!match) {
    throw new Error('Invalid ISO 8601 date format.');
  }

  // 2. Tarih ve saat parçalarını al
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  // 3. Takvim kontrolü
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error('Invalid calendar date.');
  }

  // 4. Saat kontrolü
  if (hour > 23 || minute > 59 || second > 59) {
    throw new Error('Invalid time.');
  }

  // 5. UTC offset kontrolü
  if (match[8] !== 'Z') {
    const offsetHours = Number(match[10]);
    const offsetMinutes = Number(match[11]);

    if (offsetHours > 23 || offsetMinutes > 59) {
      throw new Error('Invalid UTC offset.');
    }
  }

  // 6. UTC zaman noktasına dönüştür
  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error('Invalid date.');
  }

  return parsedDate;
}
