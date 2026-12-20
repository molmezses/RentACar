# Public Booking Site Shell (I6)

## Overview

I6 introduces a tenant-scoped public booking site shell
in the RentACar web application.

Related issue: #101

The implementation provides a shared foundation for
future public reservation and tracking screens.

The public site is independent of tenant and platform
administration interfaces and does not require a
customer account or admin session.

## Scope

- Public tenant routing
- Public tenant resolution
- Responsive header and footer
- Reservation and tracking navigation
- Public catalog BFF integration
- Shared typed booking state
- Tenant-scoped state isolation
- Safe error handling
- Automated regression tests

## Application Routes

| Route | Purpose |
| --- | --- |
| `/book/[slug]` | Public booking home |
| `/book/[slug]/track` | Reservation tracking placeholder |

The public route group is located under:

`apps/web/app/(public)/`

Route groups organize the application without becoming
part of the public URL.

The tracking page is a placeholder for H10 and does not
perform real reservation lookups.

## Public BFF Routes

| Method | Endpoint | Success Status |
| --- | --- | --- |
| GET | `/api/public/[slug]/tenant` | 200 |
| GET | `/api/public/[slug]/locations` | 200 |
| GET | `/api/public/[slug]/extra-services` | 200 |

The BFF communicates with the existing I3 public
catalog API.

The backend origin is obtained from `API_INTERNAL_URL`
with the existing local development fallback.

No arbitrary backend URL is accepted from the client.

## Architecture

```text
Public browser
    |
    +-- Next.js public booking routes
    |       |
    |       +-- Proxy
    |       +-- Public site layout
    |       +-- BookingProvider
    |
    +-- Public BFF route handlers
            |
            +-- Public API utilities
                    |
                    +-- NestJS public catalog API
```

The implementation separates tenant resolution,
response validation, response mapping, route
construction and presentation responsibilities.

## Tenant Resolution

`tenant-resolver.ts` resolves the public site context
using the verified tenant slug.

The context contains public tenant information and a
tenant-specific state key.

Unknown tenants do not fall back to another company.

The MVP uses slug-based routing. Tenant resolution is
separated from presentation components to support
future verified custom domain mappings.

Custom domain ownership, DNS and TLS configuration
are outside the scope of I6.

## Shared UI

The public site includes:

- PublicHeader
- PublicFooter
- Shared public site layout
- Reservation navigation
- Tracking navigation

Company names are obtained from the backend.

Public navigation does not depend on the admin sidebar
or admin authentication.

## Booking State

The booking state contains:

- Pickup location ID
- Return location ID
- Pickup date and time
- Return date and time
- Selected vehicle ID
- Selected extra services and quantities

The initial state is created through a factory function.

A pure reducer defines state transition rules.

Supported actions:

- SET_RENTAL_DETAILS
- SET_VEHICLE
- SET_EXTRAS
- RESET

Rental detail changes clear dependent vehicle and
extra service selections.

Vehicle changes clear extra service selections.

Unchanged rental details and vehicle selections
preserve the existing state.

## React Context

BookingProvider uses React Context and useReducer
to share booking information between client components.

The useBooking custom hook provides access to the
current tenant, booking state and dispatch function.

Booking state is scoped to the tenant-specific key.

Changing the tenant key remounts the state provider
and creates an independent initial booking state.

Booking state is kept in memory.

Personal information, tracking codes and quote tokens
are not stored in this shared state.

No booking information is persisted to localStorage,
cookies or URL parameters.

## Security

The implementation includes:

- Tenant slug validation
- Fixed backend origin
- Backend response shape validation
- Allowlisted response mapping
- Tenant slug consistency checks
- Cache-Control: no-store
- Safe public error responses
- Request timeout handling
- Redirect rejection
- Retry-After validation and propagation
- Tenant-specific booking state keys

Public BFF requests do not forward admin cookies,
authorization tokens or untrusted forwarded headers.

Tenant ownership and business rule validation remain
the responsibility of the backend.

Client-side booking state is not an authorization
or pricing authority.

## HTTP 404 and Streaming

Next.js streaming may send HTTP 200 before a Server
Component finishes resolving its tenant context.

A subsequent notFound() call can display the not-found
screen without changing the transmitted HTTP status.

I6 introduces a route-scoped Proxy for `/book/*` paths
to validate the tenant before page streaming begins.

An unknown tenant returns an actual HTTP 404 response.

The initial implementation returns a plain-text 404
response from the Proxy.

The layout retains its independent tenant validation.

## Architecture Decisions and Known Limitations

The following architecture decisions were agreed
during the review of PR #127 on December 20, 2026.

### Proxy Request Overhead

Decision: Accepted for the MVP.

The route-scoped Proxy is retained to ensure that
unknown tenants return an actual HTTP 404 response
before page streaming begins.

The public layout retains its independent tenant
validation.

This approach performs two backend tenant lookups
during a successful full public page request.

Local verification confirmed the following rate
limit consumption:

| Operation | Remaining Requests |
| --- | ---: |
| Initial direct backend request | 99 |
| Frontend Proxy tenant lookup | 98 |
| Public layout tenant lookup | 97 |
| Final direct backend request | 96 |

The duplicate lookup is an accepted MVP performance
cost.

With a limit of 100 public requests per 60 seconds,
approximately 50 successful full page requests could
consume the available quota if no other requests
share the same rate limit bucket.

No additional tenant cache or header-based tenant
validation mechanism will be introduced in I6.

Rate limiting remains enabled.

### Trusted Client IP Forwarding

Decision: Deferred to a separate pre-production
security work item.

The planned production architecture will use a
trusted reverse proxy or ingress and a private
NestJS API.

The deployment topology and trusted forwarding
boundaries have not yet been finalized.

The existing backend configuration remains
`trust proxy: false`.

Public frontend requests must not blindly forward
client-controlled `X-Forwarded-For` headers.

Multiple users behind the Next.js application may
share the same backend IP rate limit.

Trusted client IP propagation and distributed rate
limiting must be addressed in a separate security
work item before production release.

### Rate Limit Observations

Repeated HTTP 429 responses were observed during
earlier development-mode browser testing.

Subsequent production-mode navigation tests returned
HTTP 200.

Controlled local testing confirmed that the first
100 requests succeeded and request 101 returned
HTTP 429.

Both the public BFF and the public booking Proxy
preserved HTTP 429 and the Retry-After header.

The duplicate tenant lookup contributes to rate
limit consumption.

However, the exact trigger of the earlier unexpected
development-mode HTTP 429 responses was not
established.

This observation must not be interpreted as a
complete resolution of production client IP
forwarding or distributed rate limiting.

### Future Booking Integration

Real booking submission, vehicle availability screens,
pricing requests and reservation tracking are outside
the scope of I6.

Future client-side catalog requests must be cancelled
or ignored when their tenant context becomes stale.

This behavior must be verified when real asynchronous
booking consumers are implemented.

## Automated Verification

I6 adds 283 tests across 14 test files.

Coverage includes:

- Slug validation
- Public response validation
- Response mapping
- Error handling
- Public API requests
- BFF response handling
- Tenant resolution
- Proxy behavior
- Public route construction
- Booking state initialization
- Booking reducer transitions
- React Context and tenant state isolation
- Public catalog BFF integration
- Header, footer and navigation

### Web Results

| Command | Result |
| --- | --- |
| `npx vitest run` | 76 files, 3733 tests passed |
| `npx tsc --noEmit` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |

## Manual Verification

Manual verification was completed on December 20,
2026, using the local backend and a production-mode
Next.js frontend.

### HTTP Status Verification

| Scenario | Expected | Actual |
| --- | ---: | ---: |
| Existing first tenant | 200 | 200 |
| Existing second tenant | 200 | 200 |
| Unknown tenant booking page | 404 | 404 |
| Unknown tenant tracking page | 404 | 404 |

### Rate Limit Verification

| Scenario | Result |
| --- | --- |
| First 100 backend public requests | HTTP 200 |
| Backend request 101 | HTTP 429 |
| Backend Retry-After | 56 seconds |
| Public BFF rate limit response | HTTP 429 |
| Public BFF Retry-After | 54 seconds |
| Public booking Proxy rate limit response | HTTP 429 |
| Public booking Proxy Retry-After | 58 seconds |
| Public rate limit error code | RATE_LIMITED |
| Public error message | Safe Turkish message |
| Public BFF and Proxy error cache policy | no-store |

Retry-After values were observed during separate
requests and reflect the remaining rate limit
waiting period.

### Tenant Isolation

Two existing tenants were tested through the same
frontend application.

| Resource | First Tenant | Second Tenant |
| --- | --- | --- |
| Tenant profile | Correct | Correct |
| Locations | 2 records | 0 records |
| Extra services | 5 records | 0 records |
| HTTP status | 200 | 200 |
| Cache-Control | no-store | no-store |

The second tenant did not receive the first tenant's
catalog records.

One of the tested tenants had an empty catalog.

Isolation between two populated live catalogs was
not manually verified.

### Responsive UI Verification

Manual responsive checks were completed at the
following viewport widths:

- 320 px
- 390 px
- 768 px

Verified scenarios:

- Company name visibility
- Header and footer layout
- Reservation and tracking navigation
- No horizontal overflow
- Navigation link accessibility
- Tenant-specific company information and links

No layout issues were reported during these checks.

### Remaining Production Verification

Trusted client IP propagation and distributed rate
limiting remain deferred production-readiness work.

The earlier unexpected development-mode HTTP 429
responses were not conclusively attributed to a
specific request pattern.

## Database and Local Setup

No Prisma schema modification or database migration
is required by I6.

The existing public catalog backend must be running
for real public site integration.

No custom domain configuration is required.

## References

- I6: Issue #101
- I3: Public tenant catalog
- F8: Customer and reservation domain
- F9: Reservation lifecycle and API contracts
- White-label tenancy architecture