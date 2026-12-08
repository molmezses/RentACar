# API Tests

## Requirements

- Node.js and project dependencies installed.
- Local PostgreSQL running on port `5432`.
- A separate `rentacar_test` database with the required Prisma tables.
- Root `.env.test` file containing `DATABASE_URL` pointing to the local `rentacar_test` database.

**Safety:** Never run database integration tests against the development or production database. Do not commit `.env.test` or credentials.

## Run tests

Run these commands from `apps/api`.

### Backend unit tests

```bash
npx vitest run src
```

### Tenant application E2E tests

```bash
npx vitest run --config ./vitest.config.e2e.ts test/tenant-applications.e2e-spec.ts
```

### All API E2E tests

```bash
npm run test:e2e
```

### TypeScript, lint and build

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## E2E test coverage

The tenant application E2E suite verifies:

- Creating a tenant application via HTTP.
- Listing and retrieving applications with Super Admin authentication.
- Approving an application and creating its Tenant.
- Rejecting an application without creating a Tenant.
- Blocking missing or invalid JWTs with `401`.
- Returning `404` for nonexistent applications.
- Returning `409` for invalid state transitions.

## Test data isolation

The E2E configuration loads the test database connection from `.env.test` and checks that it points to the local `rentacar_test` database.

Each workflow uses unique test identifiers. Temporary application, Tenant, and Super Admin records are cleaned up after execution.

The E2E suite also checks the actual database name before running the application workflow tests.

## I3 – Public Tenant Resolver & Catalog Tests

### Public endpoints

- `GET /public/:slug/tenant`
- `GET /public/:slug/locations`
- `GET /public/:slug/extra-services`

### Test coverage

- Public tenant resolution and eligibility checks.
- Tenant isolation and public response field restrictions.
- Active and non-deleted location and extra service filtering.
- Decimal price serialization.
- Public exception handling and safe error responses.
- IP-based and tenant-based rate limiting.
- Retry-After header and rate limit expiration.
- Trusted proxy configuration and forwarded header protection.
- Request body size limits, including gzip and chunked requests.
- Real PostgreSQL integration tests.
- Public API E2E tests and existing admin authentication regression.
- Generated Swagger/OpenAPI contract tests.

### Run I3 tests

Run from `apps/api`.

**Public tenant unit tests:**

```bash
npx vitest run src/public-tenant
```

**Public integration tests:**

```bash
npx vitest run test/integration/public-
```

**Public Catalog E2E tests:**

```bash
npx vitest run --config ./vitest.config.e2e.ts test/public-catalog.e2e-spec.ts
```

### Test results

- Public tenant unit tests: 310 passed.
- Public catalog PostgreSQL integration tests: 34 passed.
- Public catalog Swagger contract tests: 64 passed.
- Public catalog E2E tests: 40 passed.
- Full API E2E regression suite: 376 passed.

### Known limitations

- Rate limiting currently uses in-memory storage.
- Production traffic thresholds and trusted proxy topology require further validation.
- Request body limits currently cover JSON and URL-encoded parsers.
- Custom domain resolution is outside the I3 implementation scope.
- Remaining dependency security findings require separate remediation before production deployment.