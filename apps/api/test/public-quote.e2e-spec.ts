
import {
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
  ValidationPipe,
  type INestApplication,
} from "@nestjs/common";

import { Test } from "@nestjs/testing";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { PublicQuoteController } from "../src/reservations/pricing/public-quote.controller.js";
import { PricingService } from "../src/reservations/pricing/pricing.service.js";

import { PublicTenantResolverService } from "../src/public-tenant/public-tenant-resolver.service.js";
import { PublicTenantRateLimitService } from "../src/public-tenant/rate-limit/public-tenant-rate-limit.service.js";
import { PublicRateLimitGuard } from "../src/public-tenant/rate-limit/public-rate-limit.guard.js";

describe("Public Quote HTTP", () => {
  let app: INestApplication;

  const resolveBySlug = vi.fn();
  const checkLimit = vi.fn();
  const calculateQuoteFromInputs = vi.fn();

  const endpoint = "/public/mustafa-rent/reservations/quote";

  const validBody = {
    vehicleId: "vehicle-1",
    pickupLocationId: "pickup-1",
    returnLocationId: "return-1",
    pickupAt: "2027-01-10T13:00:00+03:00",
    returnAt: "2027-01-13T13:00:00+03:00",
    extras: [
      {
        extraServiceId: "extra-1",
        quantity: 2,
      },
    ],
  };

  const quoteResponse = {
    rentalDays: 3,
    dailyPrice: "1500.00",
    vehicleTotal: "4500.00",
    extrasTotal: "900.00",
    rentalTotal: "5400.00",
    currency: "TRY",
    depositAmount: "3000.00",
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicQuoteController],
      providers: [
        {
          provide: PublicTenantResolverService,
          useValue: { resolveBySlug },
        },
        {
          provide: PublicTenantRateLimitService,
          useValue: { checkLimit },
        },
        {
          provide: PricingService,
          useValue: { calculateQuoteFromInputs },
        },
      ],
    })
      .overrideGuard(PublicRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

    resolveBySlug.mockResolvedValue({
      tenantId: "tenant-a",
      slug: "mustafa-rent",
      name: "Mustafa Rent",
      timeZone: "Europe/Istanbul",
    });

    checkLimit.mockResolvedValue(undefined);
    calculateQuoteFromInputs.mockResolvedValue(quoteResponse);
  });

  afterAll(async () => {
    await app?.close();
  });

  it("returns a calculated quote via HTTP", async () => {
    const response = await request(app.getHttpServer())
      .post(endpoint)
      .send(validBody)
      .expect(200);

    expect(response.body).toEqual(quoteResponse);

    expect(resolveBySlug).toHaveBeenCalledWith(
      "mustafa-rent",
    );

    expect(checkLimit).toHaveBeenCalledWith("tenant-a");

    expect(calculateQuoteFromInputs).toHaveBeenCalledWith(
      "tenant-a",
      "vehicle-1",
      "pickup-1",
      "return-1",
      validBody.pickupAt,
      validBody.returnAt,
      "Europe/Istanbul",
      validBody.extras,
    );
  });

  it("rejects client-provided prices and tenantId", async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...validBody,
        tenantId: "tenant-b",
        rentalTotal: "1.00",
      })
      .expect(400);

    expect(calculateQuoteFromInputs).not.toHaveBeenCalled();
  });

  it("rejects invalid nested extra quantities", async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...validBody,
        extras: [
          {
            extraServiceId: "extra-1",
            quantity: -1,
          },
        ],
      })
      .expect(400);

    expect(calculateQuoteFromInputs).not.toHaveBeenCalled();
  });

  it("accepts a request without extras", async () => {
    const { extras: _extras, ...body } = validBody;
    void _extras;

    await request(app.getHttpServer())
      .post(endpoint)
      .send(body)
      .expect(200);

    expect(calculateQuoteFromInputs).toHaveBeenCalledWith(
      "tenant-a",
      "vehicle-1",
      "pickup-1",
      "return-1",
      validBody.pickupAt,
      validBody.returnAt,
      "Europe/Istanbul",
      [],
    );
  });

  it("rejects an unknown tenant", async () => {
    resolveBySlug.mockRejectedValue(
      new NotFoundException("Tenant not found"),
    );

    await request(app.getHttpServer())
      .post("/public/unknown-rent/reservations/quote")
      .send(validBody)
      .expect(404);

    expect(checkLimit).not.toHaveBeenCalled();
    expect(calculateQuoteFromInputs).not.toHaveBeenCalled();
  });

  it("returns HTTP 409 for an unavailable vehicle", async () => {
    calculateQuoteFromInputs.mockRejectedValue(
      new ConflictException("Vehicle unavailable"),
    );

    await request(app.getHttpServer())
      .post(endpoint)
      .send(validBody)
      .expect(409);
  });

  it("returns HTTP 429 when tenant rate limit is exceeded", async () => {
    checkLimit.mockRejectedValue(
  new HttpException(
    "Rate limit exceeded",
    HttpStatus.TOO_MANY_REQUESTS,
  ),
);

    await request(app.getHttpServer())
      .post(endpoint)
      .send(validBody)
      .expect(429);

    expect(calculateQuoteFromInputs).not.toHaveBeenCalled();
  });

  it("rejects more than 20 extra selections", async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .send({
        ...validBody,
        extras: Array.from({ length: 21 }, (_, index) => ({
          extraServiceId: `extra-${index}`,
          quantity: 1,
        })),
      })
      .expect(400);

    expect(calculateQuoteFromInputs).not.toHaveBeenCalled();
  });
});
