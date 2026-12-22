# RentACar

**Multi-tenant car rental management SaaS**

A white-label platform under active development for independent car rental businesses. RentACar brings company onboarding, fleet management and the planned accountless reservation workflow into a shared technical foundation with isolated business data.

**Project status:** Active development · Private repository · Not production-ready

## Product vision

The intended commercial product provides each rental company with its own branded customer-facing website on an independent custom domain (for example, `firma-a.example` and `firma-b.example`). These sites share a Next.js frontend codebase, NestJS API and PostgreSQL infrastructure, with tenant-isolated business data. RentACar is not a customer-facing rental marketplace.

Public API slugs and temporary development routes are internal routing contracts, not a requirement for production browser URLs. Verified custom domain mapping, DNS, HTTPS and branding remain planned, not implemented. See [white-label tenancy](docs/architecture/white-label-tenancy.md).

RentACar is designed for three audiences:

| Audience | Responsibilities |
| --- | --- |
| Platform Admin | Review company applications and onboard rental businesses |
| Tenant Admin | Manage the company's own fleet and, in the planned reservation phase, locations, extra services and bookings |
| Customer (planned) | Find available vehicles, request a reservation without an account and track its status using a secure code |

The permanent accountless reservation model does not require customer registration, passwords or customer authentication sessions. A reservation request will initially be pending until the company confirms or rejects it. Online payments are outside the initial release scope.

## Implementation status

| Capability | Status |
| --- | --- |
| Platform Admin authentication and protected dashboard | Implemented |
| Company application review, approval, rejection and eligible deletion | Implemented |
| Tenant Admin provisioning, activation and access/refresh token sessions | Implemented |
| Transactional invitation outbox with email delivery and retries | Implemented |
| Protected Tenant Admin dashboard and tenant-scoped vehicle CRUD/status APIs | Implemented |
| Vehicle listing, detail and create/edit UI with real API integration | Implemented |
| Vehicle CRUD tenant isolation and backend security regression tests | Implemented |
| Vehicle status UI, fleet summary and frontend regression | In progress / remaining G-series work |
| Customer and reservation domain design (F8) | Architecture complete |
| Reservation lifecycle, secure tracking and API contracts (F9) | Architecture complete |
| Reservation persistence, availability, pricing, notifications and public booking | Planned — H/I series |
| Branding, custom domains, rental operations, reporting and production deployment | Planned |

Implementation status reflects merged work through the F8/F9 and G5 milestones. For live issue progress, use [project status](docs/team/PROJECT_STATUS.md) and [GitHub Issues](https://github.com/molmezses/RentACar/issues). A documented design is not a working feature.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | NestJS 12, TypeScript, REST, Swagger/OpenAPI |
| Persistence | PostgreSQL, Prisma 7 |
| Authentication | JWT, Argon2, HttpOnly cookies |
| Invitation delivery | PostgreSQL transactional outbox, Nodemailer |
| Testing | Vitest, Supertest, React Testing Library |
| Developer tooling | Node.js, npm, Docker Compose, Git/GitHub, ESLint, Oxlint |

Exact dependency requirements and resolved versions are maintained in each application's manifests and lockfiles.

## System architecture

The current application uses a modular monolith with a Next.js web/BFF layer and a NestJS REST API.

```mermaid
flowchart TD
    PA[Platform Admin] --> WEB[Next.js web application / BFF]
    TA[Tenant Admin] --> WEB
    WEB --> API[NestJS REST API]
    API --> AUTH[Authentication and authorization]
    API --> TENANT[Tenant applications and provisioning]
    API --> VEH[Vehicle management]
    AUTH --> DB[(PostgreSQL via Prisma)]
    TENANT --> DB
    VEH --> DB
    DB --> OUTBOX[Invitation delivery worker]
    OUTBOX --> MAIL[Email transport]
```

### Existing engineering patterns

- Separate Platform Admin and Tenant Admin authentication boundaries.
- Server-side tenant context and tenant-scoped database queries.
- Transactional company onboarding and durable invitation delivery with retry and claim handling.
- DTO validation, explicit API response mapping and Swagger contracts.
- Decimal persistence and string serialization for monetary values.
- Server-side session handling, responsive admin interfaces and separate test databases.

### Planned reservation architecture

```mermaid
flowchart LR
    C[Customer — no account] --> P[Public tenant booking site]
    P --> Q[Availability and price quote]
    Q --> R[Reservation creation — PENDING]
    R --> D[(Reservation and snapshots)]
    R --> O[Notification outbox]
    T[Tenant Admin] --> S[Confirm / reject / cancel]
    S --> D
    S --> O
    C --> K[Secure code tracking]
    K --> D
```

This second diagram describes the approved target architecture, not implemented runtime behavior. The planned system will enforce tenant-safe relationships, server-side pricing, atomic reservation creation, concurrent approval protection, secure tracking and reliable customer/tenant notifications. Active fleet membership does not imply availability for a requested time range.

## Repository structure

```text
RentACar/
├── apps/
│   ├── api/                # NestJS modules, Prisma schema, migrations, tests
│   └── web/                # Next.js routes, BFF, components, frontend tests
├── docs/
│   ├── architecture/       # Technical decisions and API contracts
│   └── team/               # Project status and issue history
├── .github/                # Pull request template
├── AGENTS.md               # Engineering and AI collaboration guide
├── CONTRIBUTING.md
├── SETUP.md
├── compose.yaml
└── README.md
```

The applications have independent npm manifests. There is no root npm workspace.

## Local development

Requirements: Git, Node.js 24 (recommended), npm, Docker Desktop with Compose, and repository access.

Follow [SETUP.md](SETUP.md) for the environment configuration, dependency installation, database initialization, migrations and application startup. Check the current configuration and obtain local environment values securely from the team; never commit credentials or production secrets.

| Service | Local address |
| --- | --- |
| Web | http://localhost:3000 |
| REST API | http://localhost:3001 |
| Swagger UI | http://localhost:3001/api |

Use an isolated PostgreSQL test database for database integration and end-to-end checks. Verify the target connection before applying migrations or running test cleanup.

## Testing and quality

Run the following checks from the relevant application directory after installing dependencies and configuring the environment.

**Backend — `apps/api`**

```bash
npx tsc --noEmit
npm run lint
npm run build
npm test
npm run test:e2e
```

The E2E command requires the correctly configured separate test database.

**Frontend — `apps/web`**

```bash
npx tsc --noEmit
npm run lint
npm run build
npx vitest run
```

Use the current Vitest configuration. Test results are recorded in pull requests rather than maintained as static pass counts here. Automated CI and production deployment are future improvements; the commands above do not imply that a CI pipeline exists.

## Architecture and team documentation

| Document | Purpose |
| --- | --- |
| [Tenant authentication](docs/architecture/tenant-authentication.md) | Authentication, invitation and isolation design |
| [Vehicle management](docs/architecture/vehicle-management.md) | Fleet requirements and domain design |
| [Vehicle API contract](docs/architecture/vehicle-api-contract.md) | Vehicle request/response contracts |
| [Location management (I4)](docs/architecture/location-management.md) | Tenant location UI, BFF integration, security and verification |
| [Extra service management (I5)](docs/architecture/extra-service-management.md) | Tenant extra service UI, BFF integration, security and verification |
| [Public booking site shell (I6)](docs/architecture/public-booking-shell.md) | Public tenant routing, booking state, BFF integration, security and verification |
| [Customer and reservation domain (F8)](docs/architecture/customer-reservation-domain.md) | Accountless booking, entities, pricing and historical snapshots |
| [Reservation lifecycle and API contracts (F9)](docs/architecture/reservation-lifecycle-and-api.md) | State transitions, tracking, availability and notifications |
| [White-label tenancy](docs/architecture/white-label-tenancy.md) | Independent company domains, shared infrastructure and public tenant routing boundaries |
| [Project status](docs/team/PROJECT_STATUS.md) | Active work and team coordination |
| [Issue archive](docs/team/ISSUE_HISTORY.md) | Full historical issue descriptions |
| [Engineering and AI collaboration guide](AGENTS.md) | Learning-first development and repository safety |
| [Development setup](SETUP.md) | Local setup and verification |
| [Pull request template](.github/pull_request_template.md) | Review, verification and local setup requirements |

Some architecture documents contain historical proposals. Verify actual behavior against current source code, migrations and tests.

## Roadmap

1. Finish vehicle frontend integration, fleet summary and regression checks (G series).
2. Implement the approved customer/reservation data model, location and extra service management, availability, pricing, notification outbox and secure accountless booking (H/I series).
3. Expand customer data management, rental contracts, pickup/return operations, reporting and branding; implement verified custom domain routing, DNS and HTTPS before commercial launch.
4. Strengthen CI, deployment, operational monitoring, backup, security and personal-data lifecycle controls before production launch.

## Engineering collaboration

RentACar is developed by two computer engineers using issue-based planning, focused branches, reciprocal code review and incremental testing. Learning and independent engineering skills are the primary objectives, alongside building a maintainable commercial product.

See [AGENTS.md](AGENTS.md) for the shared teaching workflow and repository safety rules. For every contribution, read the current issue and its dependencies, preserve existing architectural decisions, and record real verification results. No feature is considered done merely because a PR has been opened.

## Security and production readiness

Tenant isolation, validated inputs, protected credentials, safe response contracts and security regression tests are core requirements. Production hardening, abuse protection, privacy and retention policies, CI/CD, backups and monitoring must be verified before accepting real customers.

Do not publish real customer data, credentials or private business information in screenshots, logs or portfolio materials.

## License

No license has been selected. This is a private repository; access does not imply permission to redistribute or reuse its contents.
