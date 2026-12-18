# Tenant Extra Service Management (I5)

## Overview

I5 introduces tenant-scoped extra service management
screens in the RentACar web application.

Related issue: #100

Tenant administrators can create, list, update,
activate, deactivate and delete extra services.

## Application Routes

| Route | Purpose |
| --- | --- |
| `/tenant/extra-services` | Extra service listing |
| `/tenant/extra-services/new` | Create an extra service |
| `/tenant/extra-services/[id]/edit` | Edit an extra service |

The tenant sidebar and header support the new routes,
including active navigation states and mobile navigation.

## BFF Routes

| Method | Endpoint | Success Status |
| --- | --- | --- |
| GET | `/api/tenant/extra-services` | 200 |
| POST | `/api/tenant/extra-services` | 201 |
| GET | `/api/tenant/extra-services/[id]` | 200 |
| PATCH | `/api/tenant/extra-services/[id]` | 200 |
| DELETE | `/api/tenant/extra-services/[id]` | 204 |

The BFF communicates with the existing tenant extra
service backend API.

## Supported Fields

- Name
- Optional description
- Pricing type
- Price
- Currency
- Maximum quantity
- Active status

### Pricing Types

- PER_DAY: Daily pricing.
- FIXED: Fixed pricing.

Supported currencies:

- TRY
- USD
- EUR

Prices are represented as decimal strings to preserve
decimal precision.

Zero-priced extra services are supported.

Maximum quantity represents the maximum selectable
quantity per reservation. It does not represent inventory
or stock availability.

## Listing and Filtering

The listing screen supports:

- Debounced search with a 300 millisecond delay.
- Pricing type filtering.
- Currency filtering.
- Active and inactive status filtering.
- Name sorting.
- Price sorting.
- Creation date sorting.
- Server-side pagination.
- Filter reset.
- Loading, empty and error states.

The default page size is 20.

Price sorting compares numeric price values without
currency conversion.

## Create and Update Flows

Forms validate user input before sending API requests.

Create requests normalize:

- Extra service names.
- Optional descriptions.
- Decimal prices.
- Maximum quantities.

Update requests contain only modified fields.

Equivalent normalized values are not treated as changes.

Successful create and update operations redirect the
administrator to the listing screen.

## Status Management

Administrators can activate or deactivate services
directly from the listing screen.

Status updates contain only the isActive field.

The listing is refreshed after successful mutations.

## Deletion

Deletion requires explicit user confirmation.

The confirmation dialog supports:

- Keyboard interaction.
- Escape cancellation.
- Accessible dialog labeling.
- Initial focus on the cancellation button.
- Focus restoration.
- Loading and error states.

Deletion uses the existing backend deletion rules.
Historical reservation information is preserved according
to the backend implementation.

## Security

The BFF applies:

- Tenant access-token authentication.
- Server-side token forwarding.
- Same-origin checks for mutation requests.
- JSON content-type validation.
- Request body size limits.
- Request body reading timeouts.
- Request field allowlisting.
- Query parameter allowlisting.
- Duplicate query parameter rejection.
- Resource ID validation.
- Backend response validation.
- Explicit response mapping.
- Safe error messages.
- No-store caching policies.
- Backend request timeouts.
- Backend redirect restrictions.

Tenant ownership and authorization remain enforced by
the backend.

Client-side filtering and validation are not authorization
boundaries.

## Request Lifecycle

AbortController is used to cancel obsolete requests
and requests interrupted by navigation.

Stale responses cannot overwrite newer results.

Mutation locks prevent duplicate submissions.

When a mutation outcome is uncertain, the administrator
must review or reload the current data before retrying.

Create forms are reset when appropriate after navigation.

## Next.js Rendering

The tenant overview server components explicitly wait
for an incoming request using connection().

This prevents the observed unstable current-time
prerender warning in the tenant overview while retaining
the existing Suspense boundaries.

## Verification

### Automated Tests

I5 introduces 1,483 automated tests.

| Category | Tests |
| --- | ---: |
| Utilities and API client | 799 |
| BFF routes | 266 |
| Shared React components | 161 |
| Listing screen | 87 |
| Create screen | 65 |
| Edit screen | 79 |
| New navigation scenarios | 26 |
| Total | 1483 |

Full frontend regression results:

- 62 test files passed.
- 3,450 tests passed.
- TypeScript check passed.
- ESLint check passed.
- Git diff whitespace check passed.
- Clean production build completed successfully.

### Manual Verification

Manual development-environment verification included
CRUD workflows, price validation, status management,
filtering, sorting, pagination, responsive layouts,
keyboard accessibility, session handling and tenant
read-access isolation.

Cross-tenant direct PATCH and DELETE requests were not
individually verified during manual browser testing.

The clean production build generated all required
extra service routes.

## Dependencies and Database

No new database migrations are introduced by I5.

No new package dependencies are required.

The existing backend extra service API is reused.

No new environment variables are required.

## Scope

I5 covers tenant extra service administration.

Public reservation integration, reservation pricing
calculation and inventory management are outside
the scope of this task.