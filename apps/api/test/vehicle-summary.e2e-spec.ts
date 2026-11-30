
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Test } from "@nestjs/testing";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { FleetStatus } from "../generated/prisma/client.js";

describe("Vehicle Summary E2E", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const tenantIds: string[] = [];
  const adminIds: string[] = [];

  let tenantA: { id: string; token: string };
  let tenantB: { id: string; token: string };
  let tenantC: { id: string; token: string };

  let platformToken: string;
  let vehicleAId: string;

  const suffix = randomUUID();
  const summaryPath = "/tenant/vehicles/summary";

  async function assertTestDatabase() {
    const result = await prisma.$queryRaw<
      Array<{ name: string }>
    >`SELECT current_database() AS name`;

    if (result[0]?.name !== "rentacar_test") {
      throw new Error(
        "Güvenlik: yalnızca rentacar_test kullanılabilir.",
      );
    }
  }

  async function createTestTenant(label: string) {
    const tenant = await prisma.tenant.create({
      data: {
        name: `G7 Test Tenant ${label}`,
        slug: `g7-e2e-${label}-${suffix}`,
        status: "APPROVED",
      },
    });

    tenantIds.push(tenant.id);

    const now = new Date();

    const admin = await prisma.tenantAdmin.create({
      data: {
        tenantId: tenant.id,
        email: `g7-${label}-${suffix}@example.test`,
        passwordHash: "e2e-test-password-hash",
        activatedAt: now,
        emailVerifiedAt: now,
      },
    });

    adminIds.push(admin.id);

    const session = await prisma.tenantAdminSession.create({
      data: {
        tenantAdminId: admin.id,
        refreshTokenHash: randomBytes(32).toString("hex"),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const token = await jwtService.signAsync({
      sub: admin.id,
      type: "tenant_admin",
      tenantId: tenant.id,
      sessionId: session.id,
    });

    return {
      id: tenant.id,
      token,
    };
  }

  async function createTestVehicle(
    tenantId: string,
    fleetStatus: FleetStatus,
  ) {
    return prisma.vehicle.create({
      data: {
        tenantId,
        plate: `G7-${randomUUID().slice(0, 8).toUpperCase()}`,
        make: "Toyota",
        model: "Corolla",
        modelYear: 2024,
        category: "SEDAN",
        transmission: "AUTOMATIC",
        fuelType: "HYBRID",
        seatCount: 5,
        odometerKm: 45000,
        dailyPrice: "1500.00",
        currency: "TRY",
        fleetStatus,
        deactivatedAt:
          fleetStatus === FleetStatus.INACTIVE
            ? new Date()
            : null,
      },
    });
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    await assertTestDatabase();

    tenantA = await createTestTenant("a");
    tenantB = await createTestTenant("b");
    tenantC = await createTestTenant("c");

    platformToken = await jwtService.signAsync({
      sub: `g7-platform-${suffix}`,
      type: "platform_admin",
    });

    // Tenant A: 2 aktif, 1 pasif.
    const vehicleA = await createTestVehicle(
      tenantA.id,
      FleetStatus.ACTIVE,
    );

    vehicleAId = vehicleA.id;

    await createTestVehicle(tenantA.id, FleetStatus.ACTIVE);
    await createTestVehicle(tenantA.id, FleetStatus.INACTIVE);

    // Tenant B: 1 aktif, 3 pasif.
    await createTestVehicle(tenantB.id, FleetStatus.ACTIVE);
    await createTestVehicle(tenantB.id, FleetStatus.INACTIVE);
    await createTestVehicle(tenantB.id, FleetStatus.INACTIVE);
    await createTestVehicle(tenantB.id, FleetStatus.INACTIVE);

    // Tenant C: Boş filo.
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await assertTestDatabase();

        if (tenantIds.length > 0) {
          await prisma.vehicle.deleteMany({
            where: {
              tenantId: { in: tenantIds },
            },
          });
        }

        if (adminIds.length > 0) {
          await prisma.tenantAdminSession.deleteMany({
            where: {
              tenantAdminId: { in: adminIds },
            },
          });

          await prisma.tenantAdmin.deleteMany({
            where: {
              id: { in: adminIds },
            },
          });
        }

        if (tenantIds.length > 0) {
          await prisma.tenant.deleteMany({
            where: {
              id: { in: tenantIds },
            },
          });
        }
      }
    } finally {
      await app?.close();
    }
  });

  it("Tenant A yalnızca kendi filo sayılarını görür", async () => {
    const response = await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", `Bearer ${tenantA.token}`)
      .expect(200);

    expect(response.body).toEqual({
      totalVehicles: 3,
      activeVehicles: 2,
      inactiveVehicles: 1,
    });
  });

  it("Tenant B yalnızca kendi filo sayılarını görür", async () => {
    const response = await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", `Bearer ${tenantB.token}`)
      .expect(200);

    expect(response.body).toEqual({
      totalVehicles: 4,
      activeVehicles: 1,
      inactiveVehicles: 3,
    });
  });

  it("boş filoda bütün sayıları sıfır döndürür", async () => {
    const response = await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", `Bearer ${tenantC.token}`)
      .expect(200);

    expect(response.body).toEqual({
      totalVehicles: 0,
      activeVehicles: 0,
      inactiveVehicles: 0,
    });
  });

  it("query parametresi ile başka Tenant'ın sayılarına erişilemez", async () => {
    const response = await request(app.getHttpServer())
      .get(summaryPath)
      .query({ tenantId: tenantB.id })
      .set("Authorization", `Bearer ${tenantA.token}`)
      .expect(200);

    expect(response.body).toEqual({
      totalVehicles: 3,
      activeVehicles: 2,
      inactiveVehicles: 1,
    });
  });

  it("JWT olmadan summary endpoint'ine erişilemez", async () => {
    await request(app.getHttpServer())
      .get(summaryPath)
      .expect(401);
  });

  it("geçersiz JWT ile summary endpoint'ine erişilemez", async () => {
    await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", "Bearer invalid.jwt.signature")
      .expect(401);
  });

  it("Platform Admin JWT ile filo özetine erişilemez", async () => {
    await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", `Bearer ${platformToken}`)
      .expect(401);
  });

  it("summary rotası ile araç detay rotası çakışmaz", async () => {
    const summary = await request(app.getHttpServer())
      .get(summaryPath)
      .set("Authorization", `Bearer ${tenantA.token}`)
      .expect(200);

    expect(summary.body).toEqual({
      totalVehicles: 3,
      activeVehicles: 2,
      inactiveVehicles: 1,
    });

    const detail = await request(app.getHttpServer())
      .get(`/tenant/vehicles/${vehicleAId}`)
      .set("Authorization", `Bearer ${tenantA.token}`)
      .expect(200);

    expect(detail.body.id).toBe(vehicleAId);
    expect(detail.body).not.toHaveProperty("totalVehicles");
  });

  it("filo durumu değiştiğinde güncel araç sayılarını döndürür", async () => {
    // Testin başlangıç durumunu açıkça belirle.
    await assertTestDatabase();

    await prisma.vehicle.update({
      where: { id: vehicleAId },
      data: {
        fleetStatus: FleetStatus.ACTIVE,
        deactivatedAt: null,
      },
    });

    try {
      await request(app.getHttpServer())
        .patch(`/tenant/vehicles/${vehicleAId}/status`)
        .set("Authorization", `Bearer ${tenantA.token}`)
        .send({
          fleetStatus: "INACTIVE",
        })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get(summaryPath)
        .set("Authorization", `Bearer ${tenantA.token}`)
        .expect(200);

      expect(response.body).toEqual({
        totalVehicles: 3,
        activeVehicles: 1,
        inactiveVehicles: 2,
      });

      const otherTenant = await request(app.getHttpServer())
        .get(summaryPath)
        .set("Authorization", `Bearer ${tenantB.token}`)
        .expect(200);

      expect(otherTenant.body).toEqual({
        totalVehicles: 4,
        activeVehicles: 1,
        inactiveVehicles: 3,
      });
    } finally {
      // Diğer testlerin etkilenmemesi için başlangıç durumunu geri yükle.
      await prisma.vehicle.update({
        where: { id: vehicleAId },
        data: {
          fleetStatus: FleetStatus.ACTIVE,
          deactivatedAt: null,
        },
      });
    }
  });
});
