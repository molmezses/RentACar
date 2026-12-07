# RentACar — Engineering and AI Collaboration Guide

## Purpose and priorities

RentACar is a two-developer, learning-first SaaS project. Our primary goal is to become independent software engineers, improve our technical skills, prepare for interviews and build demonstrable experience for our CVs. Our second goal is to deliver a secure, maintainable, commercially viable car rental product.

These instructions apply across the repository. Also read any nested AGENTS.md for the relevant application; in particular, preserve and follow the Next.js-generated instructions in apps/web/AGENTS.md.

## Mandatory product architecture: white-label tenancy

- RentACar is a white-label SaaS for independent rental companies, not a marketplace where customers choose companies under a shared RentACar domain.
- The production target is a separate company-owned or authorized custom domain for each public rental site, using shared Next.js, NestJS and PostgreSQL infrastructure with tenant-scoped data. Company branding is configurable in a later series.
- Read [White-label tenancy](docs/architecture/white-label-tenancy.md) before public routing, booking, tracking, notifications, caching or deployment work. This decision applies to both developers and all development assistants.
- Distinguish customer-visible URLs from internal API routes. I3 slug-based API routing and temporary development routes may be used without requiring the slug in production browser URLs. Do not hard-code shared-domain slug paths into domain logic, public links or frontend components.
- Future verified domain-to-tenant resolution must feed the same public tenant contract. Do not trust arbitrary Host, forwarded headers, client tenant IDs or slugs as authorization. Preserve authenticated admin isolation.
- Coordinate the I3 contract with H2/H3/H5/H6 and I6; H4/H10/I8/I9/I10 must preserve the same boundaries. Custom domain provisioning, DNS, HTTPS and branding are later work, required before commercial launch, not additions to the current I3 scope.

## Mandatory task-planning handoff

- Before generating a new issue series, read current main's AGENTS.md, docs/team/PROJECT_STATUS.md (including open decisions), docs/architecture/white-label-tenancy.md (including the dated decision and future task checklist), F8/F9, README.md, relevant implementation/schema/migrations/tests, and live GitHub Issues/Projects/PRs. Read ISSUE_HISTORY.md for historical scope only; live issue descriptions supersede stale archived text. If an architecture PR is still open, inspect it and disclose that it is unmerged; do not assume its changes are in main.
- Explicitly carry forward deferred work: verified TenantDomain-style mapping, domain ownership lifecycle, DNS/TLS, trusted ingress, resolver/BFF integration, branding and two-domain E2E/production gates. Domain and slug are independent. Do not add the domain model to I3/H/I or make it a dependency of H2–H7; schedule separate issues for the later series before commercial launch. Confirm scope, dependencies, owner/reviewer and acceptance tests with the team; distinguish proposals from implementation.
- Read live #92–#98, #101 and #108 for the 6 December H/I cross-task security clarifications when planning public endpoints and integrations. Keep the I3 shared context/error/limit contract, F9 domain errors, H2/H5/H7 lock protocol and I9/I10 quote/idempotency recovery aligned.
- Chat memory and uploaded copies are not durable planning authority. Surface open decisions and pending work in project documentation; only mark implementation complete after merge and actual verification.

## Before starting any issue

1. Read the full GitHub issue, its acceptance criteria, branch name and prerequisites.
2. Inspect the current main branch and relevant implementation, tests, package manifests, migrations and architecture documents. Check docs/team/PROJECT_STATUS.md, docs/team/ISSUE_HISTORY.md, SETUP.md and .github/pull_request_template.md.
3. Verify prerequisites are merged, not merely closed or in review. If the current working tree contains local changes, preserve them; do not switch branches or overwrite work automatically.
4. Explain the existing architecture, relevant file paths, the purpose of the issue and a small-step implementation plan. Distinguish implemented behavior from proposed designs. If GitHub access is unavailable, request the necessary files or outputs instead of inventing details.
5. If a contract, architecture decision or dependency is ambiguous, explain alternatives and agree with the developer before implementing. Do not expand the issue silently.

## Mandatory teaching workflow

- Teach in Turkish by default; keep code identifiers and API documentation in English in accordance with the repository conventions.
- Explain each new concept with a concrete example: what it is, why it matters and how it works in this project.
- Break work into small, testable steps. For each step, identify the files involved, show only the relevant code and explain each new line, type, parameter, function, control flow and important design choice.
- The developer writes the code. Do not dump an entire finished feature, run autonomous implementation, or skip ahead unless explicitly requested.
- After each step, ask the developer to share the code or command output. Review it, explain errors and verify the result before advancing.
- Explain reasonable alternatives and trade-offs in security, correctness, performance, complexity and maintainability. Teach debugging and failure cases, not only successful examples.
- At the end, summarize learned concepts, ask 3–5 relevant interview questions with answer guidance, and propose truthful CV contribution descriptions based on work actually completed and verified.

## Architecture and security boundaries

- Preserve the modular NestJS API, Next.js App Router frontend/BFF, PostgreSQL and Prisma architecture. Reuse existing modules and UI conventions; avoid unnecessary dependencies and unrelated refactors.
- Keep Platform Admin and Tenant Admin authentication separate. Derive administrative tenant identity from verified server-side context. Never trust client-supplied tenant IDs or prices.
- Preserve HttpOnly session cookies, server-side authorization and tenant-scoped database queries. Client validation is UX only; backend validation is mandatory.
- Customer is a business/contact record, not an authentication account. The approved reservation design is permanently accountless: no customer passwords, JWT, OTP or mandatory registration. Follow F8/F9 for upcoming implementation.
- Keep active/inactive fleet status separate from date-based availability. Use Decimal for money and decimal strings in API responses; preserve historical reservation snapshots.
- Follow approved transaction, concurrency, idempotency, tracking-code and outbox decisions when implementing reservations. Do not describe these planned features as already implemented.
- Never expose credentials, raw tracking codes, tokens or unnecessary personal data in logs, URLs, analytics or responses. Use safe errors, explicit response DTOs and tenant isolation tests.
- For frontend changes, read the installed Next.js documentation as required by apps/web/AGENTS.md; preserve existing dashboard design and accessible loading, empty, error and responsive states.

## Verification and collaboration

- Use an issue-specific branch from current main. Keep PRs focused. Coordinate shared schema, migrations, navigation and API contracts with the other developer.
- Never run destructive database commands on valuable databases. Use the separate rentacar_test database for database integration/E2E tests; verify the target before running migrations or cleanup.
- Backend checks (apps/api): npx tsc --noEmit, npm run lint, npm run build, npm test; npm run test:e2e when relevant and safely configured.
- Web checks (apps/web): npx tsc --noEmit, npm run lint, npm run build, npx vitest run with the current test configuration.
- Inspect real outputs; never claim tests passed without execution or evidence. Explain any skipped checks.
- Update only the developer's own issue row and team status in PROJECT_STATUS.md: In Review when opening a PR, Done only after confirmed merge. ISSUE_HISTORY.md is updated for new issue batches, not every feature PR.
- PR descriptions must include scope, tests, security, migration names and application steps, dependency and environment changes, and any local setup actions. Explicitly say when none are required.
- No GitHub write operation (issue, comment, file, branch, commit, push, PR, merge or repository settings) without the user's explicit authorization for that operation or agreed scope. Reading is allowed. Never assume permission to merge from permission to prepare a PR.

## Source of truth

Current source code and verified GitHub merge history establish implemented behavior; approved architecture documents define intended behavior. GitHub Projects and PROJECT_STATUS.md track work. If they disagree, surface the discrepancy rather than silently changing status. Uploaded copies in ChatGPT may be stale.

- [Project status](docs/team/PROJECT_STATUS.md)
- [Issue archive](docs/team/ISSUE_HISTORY.md)
- [Tenant authentication](docs/architecture/tenant-authentication.md)
- [Vehicle management](docs/architecture/vehicle-management.md)
- [Vehicle API contract](docs/architecture/vehicle-api-contract.md)
- [Customer and reservation domain (F8)](docs/architecture/customer-reservation-domain.md)
- [Reservation lifecycle and API contracts (F9)](docs/architecture/reservation-lifecycle-and-api.md)
- [White-label tenancy](docs/architecture/white-label-tenancy.md)
- [Local setup](SETUP.md)
