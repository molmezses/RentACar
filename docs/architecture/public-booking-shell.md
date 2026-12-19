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

## Open Decisions and Known Limitations

### Trusted Client IP Forwarding

The existing backend trusted proxy configuration does
not yet establish a trusted client IP forwarding chain
for production deployment.

Multiple public users behind the Next.js BFF may
therefore share the same backend IP rate limit.

Deployment topology and trusted ingress boundaries
must be agreed with the backend reviewer.

Untrusted forwarded headers must not be accepted
blindly.

### Proxy Request Overhead

The Proxy and public layout may perform separate
tenant lookups for the same page request.

Local verification observed two backend requests
during one successful frontend page request.

Rate limiting must remain enabled.

Repeated HTTP 429 responses were observed during
development-mode browser testing.

Subsequent production-mode navigation tests returned
HTTP 200, but the exact cause of the repeated
development-mode rate limiting was not established.

Proxy overhead and trusted IP forwarding remain open
review items and production-readiness risks.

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

Verified scenarios:

- Public page for an existing tenant
- HTTP 404 for an unknown tenant
- Public tenant BFF responses
- Public location BFF responses
- Public extra service BFF responses
- Different catalog responses for two real tenants
- No-store headers on public catalog responses
- Production-mode reservation and tracking navigation

One of the tested tenants had an empty catalog.

Two populated live catalogs, full mobile verification
and production trusted-proxy behavior require
additional verification.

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