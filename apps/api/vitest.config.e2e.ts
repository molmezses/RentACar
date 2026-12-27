import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';

const envPath = resolve(process.cwd(), '../../.env.test');
const testEnv = dotenv.parse(readFileSync(envPath));

const databaseUrl = testEnv['DATABASE_URL'];

if (!databaseUrl) {
  throw new Error('Test DATABASE_URL bulunamadı.');
}

const url = new URL(databaseUrl);

if (
  url.pathname !== '/rentacar_test' ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.port !== '5432'
) {
  throw new Error(
    'E2E testleri yalnızca yerel rentacar_test veritabanında çalışabilir.',
  );
}

// Test uygulaması oluşturulmadan önce bağlantıyı ayarla.
process.env.DATABASE_URL = databaseUrl;

// E2E testleri için geliştirme ortamından bağımsız JWT anahtarı.
process.env.JWT_SECRET =
  'rentacar-e2e-only-local-jwt-secret-not-for-production';

  // Isolated AES-256-GCM encryption key for E2E tests.
process.env.TENANT_INVITATION_ENCRYPTION_KEY =
  randomBytes(32).toString('hex');

// H5 isolated test security keys.
process.env.RESERVATION_TRACKING_HMAC_KEY_V1 =
    randomBytes(32).toString('hex');

process.env.RESERVATION_IDEMPOTENCY_FINGERPRINT_KEY_V1 =
    randomBytes(32).toString('hex');

process.env.RESERVATION_IDEMPOTENCY_RESPONSE_ENCRYPTION_KEY_V1 =
    randomBytes(32).toString('hex');

process.env.RESERVATION_EMAIL_RATE_LIMIT_HMAC_KEY_V1 =
    randomBytes(32).toString('hex');


// Independent quote and reservation outbox test keys.
process.env.QUOTE_TOKEN_SECRET =
    randomBytes(32).toString('hex');

process.env.RESERVATION_OUTBOX_ENCRYPTION_KEY_V1 =
    randomBytes(32).toString('hex');

// Never send real reservation emails during E2E tests.
process.env.RESERVATION_OUTBOX_WORKER_ENABLED = 'false';

process.env.RESERVATION_PUBLIC_BASE_URL =
    'http://localhost:3000';

process.env.RESERVATION_ADMIN_BASE_URL =
    'http://localhost:3000';

process.env.SMTP_LOCAL_TEST_MODE = 'true';
process.env.SMTP_HOST = 'localhost';
process.env.SMTP_PORT = '1025';
process.env.SMTP_FROM = 'rentacar@example.test';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
  },
});
