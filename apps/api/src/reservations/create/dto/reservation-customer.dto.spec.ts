import { describe, expect, it } from 'vitest';

import { plainToInstance } from 'class-transformer';

import { validateSync } from 'class-validator';

import { ReservationCustomerDto } from './reservation-customer.dto.js';

describe('ReservationCustomerDto', () => {
  const validInput = {
    firstName: 'Ahmet',
    lastName: 'Yılmaz',
    phone: '+905551112233',
    email: 'ahmet@example.com',
    dateOfBirth: '1998-05-10',
  };

  function validateInput(input: Record<string, unknown>) {
    const dto = plainToInstance(
      ReservationCustomerDto,
      input,
    );

    return validateSync(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  it('accepts valid customer information', () => {
    expect(validateInput(validInput)).toHaveLength(0);
  });

  it('trims customer names', () => {
    const dto = plainToInstance(
      ReservationCustomerDto,
      {
        ...validInput,
        firstName: '  Ahmet  ',
        lastName: '  Yılmaz  ',
      },
    );

    expect(dto.firstName).toBe('Ahmet');
    expect(dto.lastName).toBe('Yılmaz');
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('normalizes email addresses', () => {
    const dto = plainToInstance(
      ReservationCustomerDto,
      {
        ...validInput,
        email: '  AHMET@EXAMPLE.COM  ',
      },
    );

    expect(dto.email).toBe('ahmet@example.com');
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('normalizes phone numbers', () => {
    const dto = plainToInstance(
      ReservationCustomerDto,
      {
        ...validInput,
        phone: '+90 (555) 111-22-33',
      },
    );

    expect(dto.phone).toBe('+905551112233');
    expect(validateSync(dto)).toHaveLength(0);
  });

  it.each([
    'firstName',
    'lastName',
    'phone',
    'email',
    'dateOfBirth',
  ])('rejects missing %s', (field) => {
    const input: Record<string, unknown> = {
      ...validInput,
    };

    delete input[field];

    const errors = validateInput(input);

    expect(
      errors.map((error) => error.property),
    ).toContain(field);
  });

  it.each([
    ['firstName', ''],
    ['firstName', '   '],
    ['firstName', 123],
    ['firstName', 'a'.repeat(101)],
    ['lastName', ''],
    ['lastName', '   '],
    ['lastName', null],
    ['lastName', 'a'.repeat(101)],
    ['phone', '05551112233'],
    ['phone', '+05551112233'],
    ['phone', '+90abc123'],
    ['phone', 5551112233],
    ['phone', '+1234567890123456'],
    ['email', 'invalid-email'],
    ['email', 'ahmet@'],
    ['email', ''],
    ['email', null],
    ['dateOfBirth', '10-05-1998'],
    ['dateOfBirth', '1998-05-10T10:00:00Z'],
    ['dateOfBirth', '2003-02-29'],
    ['dateOfBirth', '1998-13-01'],
    ['dateOfBirth', '1998-04-31'],
    ['dateOfBirth', null],
  ] as const)(
    'rejects invalid %s: %s',
    (field, value) => {
      const errors = validateInput({
        ...validInput,
        [field]: value,
      });

      expect(
        errors.map((error) => error.property),
      ).toContain(field);
    },
  );

  it('accepts a valid leap day', () => {
    const errors = validateInput({
      ...validInput,
      dateOfBirth: '2004-02-29',
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects unknown customer fields', () => {
    const errors = validateInput({
      ...validInput,
      tenantId: 'another-tenant',
      isAdmin: true,
    });

    expect(
      errors.map((error) => error.property),
    ).toEqual(
      expect.arrayContaining([
        'tenantId',
        'isAdmin',
      ]),
    );
  });
});