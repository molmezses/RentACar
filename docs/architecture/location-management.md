# Tenant Location Management — I4

## 1. Overview

Issue: [#99 — Tenant location management screens](https://github.com/molmezses/RentACar/issues/99)

I4 implements the Tenant Admin location management interface using the existing tenant-scoped Location CRUD API introduced in I1 (#90).

Tenant administrators can:

- List their company's locations.
- Create and update locations.
- Activate and deactivate locations.
- Configure vehicle pickup and return permissions.
- Search, filter, sort and paginate locations.
- Delete locations through a confirmation dialog.

The implementation uses the existing Next.js frontend, BFF architecture, NestJS API and PostgreSQL persistence layer.

No backend domain model, Prisma schema or migration changes are introduced by I4.

## 2. Frontend routes

| Route | Purpose |
| --- | --- |
| `/tenant/locations` | Location management and listing |
| `/tenant/locations/new` | Create a location |
| `/tenant/locations/[id]/edit` | Edit an existing location |

All location management pages are located within the protected Tenant Admin dashboard.

The tenant sidebar includes a location management navigation item. The dashboard header displays the appropriate title for listing, creation and editing routes.

## 3. Implementation structure

| Path | Responsibility |
| --- | --- |
| `apps/web/types/location.ts` | Location types and API contracts |
| `apps/web/lib/locations/` | API client, constants, validation, mapping and request security |
| `apps/web/components/locations/` | Reusable location management UI components |
| `apps/web/app/api/tenant/locations/` | Tenant location BFF route handlers |
| `apps/web/app/tenant/(dashboard)/locations/` | Location management pages and client components |

The implementation separates presentation, API communication, validation and request security.

Server Components provide route entry points and metadata. Client Components handle interactive forms, filtering, pagination and mutation workflows.

## 4. BFF and backend integration

The browser communicates with same-origin Next.js BFF endpoints.

| Method | BFF endpoint | Backend endpoint | Success status |
| --- | --- | --- | --- |
| GET | `/api/tenant/locations` | `/tenant/locations` | 200 |
| POST | `/api/tenant/locations` | `/tenant/locations` | 201 |
| GET | `/api/tenant/locations/[id]` | `/tenant/locations/:id` | 200 |
| PATCH | `/api/tenant/locations/[id]` | `/tenant/locations/:id` | 200 |
| DELETE | `/api/tenant/locations/[id]` | `/tenant/locations/:id` | 204 |

The BFF reads the existing Tenant Admin access token from the HttpOnly session cookie and forwards it to the backend using Bearer authentication.

The frontend does not provide a tenant identifier. The backend determines tenant ownership from the authenticated tenant context.

Location status changes use the existing PATCH endpoint rather than introducing a separate status endpoint.

## 5. Location contract

### Location types

| API value | Turkish UI label |
| --- | --- |
| `BRANCH` | Şube |
| `AIRPORT` | Havalimanı |
| `HOTEL` | Otel |
| `OTHER` | Diğer |

### Response fields

| Field | Type |
| --- | --- |
| `id` | string |
| `name` | string |
| `type` | LocationType |
| `address` | string or null |
| `isActive` | boolean |
| `allowsPickup` | boolean |
| `allowsReturn` | boolean |
| `createdAt` | string |
| `updatedAt` | string |

Internal tenant identifiers and deletion metadata are not exposed through the frontend location response contract.

### Validation rules

- Location name is required and must contain at most 120 characters after trimming.
- Location type must be a supported enum value.
- Address is optional and must contain at most 500 characters after trimming.
- Empty addresses are normalized to null by the form mapping.
- Boolean fields must contain valid boolean values.
- New locations default to active, pickup-enabled and return-enabled.
- Update requests contain only changed fields.
- Empty update requests are rejected.
- Inactive locations and locations with both operational permissions disabled are supported.

The interface displays appropriate warnings for locations that are inactive or do not support pickup or return operations.

## 6. Listing, filtering and pagination

The location list supports the following query parameters:

| Parameter | Supported values |
| --- | --- |
| `page` | Integer from 1 to 100000 |
| `limit` | Integer from 1 to 100 |
| `search` | Location name or address, maximum 100 characters |
| `type` | Supported location type |
| `isActive` | true or false |
| `sortBy` | name or createdAt |
| `sortOrder` | asc or desc |

Default listing configuration:

- Page: 1
- Limit: 20
- Sort field: createdAt
- Sort order: desc

Search and filter changes reset pagination to the first page.

Previous list requests are cancelled when necessary to prevent outdated responses from replacing current results.

The interface provides loading, error, empty and filtered-empty states.

Following a successful deletion, the list is refreshed and pagination is adjusted when the current page is no longer available.

## 7. Create and update workflows

The reusable LocationForm component is shared by the create and edit screens.

Form mapping and validation are performed before submitting requests.

The create screen redirects to the location list following a successful response. Reopening the create screen after a successful submission displays a fresh form with default values.

The edit screen loads current location information before displaying the form. Only modified fields are included in PATCH requests.

Repeated submissions are prevented while a mutation is in progress.

Request cancellation and lifecycle version checks prevent outdated responses from modifying the active screen.

When a mutation outcome cannot be determined because of a connection failure or server error, the interface prevents unsafe automatic retries and requires the user to verify the current state before continuing.

## 8. Activation and deletion

Location activation and deactivation are implemented using partial updates:

```json
{
  "isActive": false
}
```

```json
{
  "isActive": true
}
```

The location list is refreshed after a successful mutation.

Deletion requires explicit confirmation through a native dialog.

The backend remains responsible for selecting the appropriate deletion strategy:

- Locations without reservation references may be physically deleted.
- Locations referenced by reservations are soft-deleted to preserve historical records.

The frontend treats HTTP 204 as a successful deletion and does not attempt to parse a response body.

Cancellation does not send a DELETE request.

Deletion conflicts and uncertain mutation outcomes are handled without automatically repeating the operation.

## 9. Security

The location management implementation includes:

- Existing Tenant Admin authentication and backend tenant isolation.
- Same-origin validation for POST, PATCH and DELETE requests.
- JSON content-type validation for request bodies.
- A 16 KiB request body limit.
- A five-second request body reading timeout.
- UTF-8 decoding validation.
- Allowlisted request fields and query parameters.
- Rejection of duplicate listing query parameters.
- Location identifier validation.
- A ten-second upstream request timeout.
- Rejection of unexpected upstream redirects.
- Explicit upstream response validation and field mapping.
- Safe error messages without exposing internal backend details.
- No-store caching for tenant location API communication.
- Prevention of duplicate mutation submissions.
- Cancellation and lifecycle protection against outdated responses.

Frontend and BFF validation complement, but do not replace, backend authorization and validation.

The existing backend is the authoritative tenant isolation boundary.

## 10. Responsive design and accessibility

The location management interface uses responsive layouts and reusable Tailwind CSS components.

Accessibility features include:

- Associated form labels.
- Keyboard-operable controls and switches.
- Accessible loading and error states.
- Visible focus indicators.
- Native modal dialog behavior.
- Escape-key cancellation when deletion is not in progress.
- Focus restoration following dialog dismissal.
- Prevention of background interaction while the deletion dialog is open.

Manual checks were performed at mobile, tablet and desktop viewport sizes.

## 11. Dashboard rendering compatibility

During local development testing, hydration and request-time prerender errors were observed in the existing Tenant dashboard layout.

The shared dashboard frame was updated to call `connection()` before loading the authenticated Tenant Admin context.

The development cache was also cleared.

The reported errors disappeared following these changes. The individual contribution of each change was not isolated.

Cache Components and Partial Prefetching remain enabled.

The production build and local production runtime checks passed, including regression checks for the existing vehicle management screen.

## 12. Verification

Verification performed on 10 December 2026.

### Automated frontend verification

| Check | Result |
| --- | --- |
| Vitest test files | 42/42 passed |
| Vitest tests | 1967/1967 passed |
| TypeScript | Passed |
| ESLint | Passed |
| Production build | Passed |
| Tracked-file whitespace check | Passed |

The frontend test count increased from 484 to 1967 during I4 development, a net increase of 1483 tests.

Test coverage includes BFF handlers, request security, validation, response mapping, API communication, reusable components, navigation and page-level workflows.

### Manual verification

The following scenarios passed in the local development environment:

- Dashboard navigation and location listing.
- Location creation and repeated creation with a reset form.
- Location editing and changed-field PATCH requests.
- Activation and deactivation.
- Search, filtering and sorting.
- Pagination.
- Deletion and deletion cancellation.
- Responsive layout and keyboard accessibility.
- Unauthenticated access protection.
- Tenant isolation using separate authenticated browser contexts.
- Temporary pagination test data cleanup.

A local production runtime smoke test also passed, including the existing vehicle management screen.

### Backend verification

Before I4 implementation, backend regression checks passed:

- 1594 unit and integration tests.
- 382 end-to-end tests, including 95 location end-to-end tests.

These results represent the backend baseline. I4 does not modify the backend implementation.

## 13. Known limitations and follow-up

- Reservation-linked soft deletion remains a backend responsibility. This scenario was not separately exercised through the browser during I4 manual testing.
- Local production runtime verification does not establish deployment readiness.
- Same-origin validation must be verified against the actual production reverse proxy and ingress configuration.
- The existing cross-tab tenant session synchronization issue remains outside I4 scope.
- Existing dependency audit findings are not resolved by this feature.
- Custom tenant domains, branding and public reservation UI remain outside I4 scope.

## 14. Integration requirements

I4 introduces no:

- Prisma schema changes.
- Database migrations.
- New npm dependencies.
- Environment variable changes.
- Backend API contract changes.

Developers integrating I4 should use the existing project setup and verify the frontend with:

```bash
npx vitest run
npx tsc --noEmit
npm run lint
npm run build
```

The next related frontend task is I5 (#100), Tenant ExtraService management screens. It should follow the established tenant navigation, BFF integration, validation and reusable UI patterns where appropriate.