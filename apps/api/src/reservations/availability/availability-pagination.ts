import { BadRequestException } from '@nestjs/common';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_OFFSET = 1000;

export function validateAvailabilityPagination(
  page: number = DEFAULT_PAGE,
  limit: number = DEFAULT_LIMIT,
): {
  page: number;
  limit: number;
  skip: number;
} {
  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > MAX_LIMIT
  ) {
    throw new BadRequestException('Invalid availability pagination');
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip) || skip > MAX_OFFSET) {
    throw new BadRequestException('Availability page is too large');
  }

  return {
    page,
    limit,
    skip,
  };
}
