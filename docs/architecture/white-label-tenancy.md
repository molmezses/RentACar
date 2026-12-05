# White-label tenancy — Product architecture decision

**Status:** Product direction approved; implementation details subject to team review.
**Scope:** Architecture and development guidance only. No runtime, schema, migration or deployment changes.

## 1. Product direction

RentACar serves independent car rental companies as a white-label multi-tenant SaaS. Each company has its own customer-facing site on an independent custom domain, with its own brand and tenant-scoped fleet, locations, extras, customers and reservations. Customers do not have to visit a shared RentACar marketplace or choose a company there. The existing accountless booking model remains unchanged.

The target uses a shared Next.js codebase, NestJS API and PostgreSQL/Prisma infrastructure; onboarding a new company does not require a separate application codebase or database per tenant. Deployment topology and scaling details remain open.

## 2. Customer URL versus backend contract

Illustrative domains only (not deployed):

| Customer-visible URL | Tenant slug | Illustrative internal API request |
| --- | --- | --- |
| https://firma-a.example/ | firma-a | GET /public/firma-a/locations |
| https://firma-b.example/ | firma-b | GET /public/firma-b/locations |

These API paths are proposals until I3 finalizes the shared contract. Slugs are stable routing identifiers, not secrets or authentication credentials. A development/demo route can contain a slug; production browser URLs need not contain one.

Target flow (not implemented):

```mermaid
flowchart TD
    A[Company A custom domain] --> E[Trusted ingress and verified domain mapping]
    B[Company B custom domain] --> E
    E --> W[Shared Next.js site and BFF]
    W --> R[Shared NestJS public tenant resolver]
    R --> S[Tenant-scoped catalog and reservation services]
    S --> D[(Shared PostgreSQL)]
```

The future domain resolution layer maps an authorized domain to a tenant identifier/slug and feeds the common public tenant context. It must not duplicate reservation or pricing rules. The mapping's storage model, provider, verification protocol, ingress and exact deployment layout are future design decisions.

## 3. Security boundaries

- Verify ownership/authorization before activating a domain; require unique normalized hostname mappings, safe lifecycle and revocation, TLS, and fail-closed behavior for unknown/unverified domains.
- Only trust forwarded host/IP headers from explicitly configured trusted proxies; strip or replace untrusted forwarded headers at the edge. Do not construct links or arbitrary upstream URLs from request headers.
- Public tenant resolution verifies company eligibility and scopes all catalog/resource lookups to that tenant. A public slug is not proof of identity or permission to access private data. Use generic safe errors and explicit public response allowlists.
- Keep Platform Admin and Tenant Admin authentication and authorization separate. Never derive administrative authority from a public hostname, slug or client-supplied tenantId. Do not weaken existing JWT/session rules.
- Bind public BFF calls to the server-resolved site context and fixed API origin. Prevent client overrides from causing cross-tenant access or mismatched branding. Revalidate resource ownership and current prices on the backend.
- Isolate cache keys, rendering, navigation and booking state by tenant; avoid shared caching of sensitive booking/tracking responses. Keep private information and tracking codes out of URLs, logs and persistent browser storage. Do not share admin cookies across independent customer domains.
- Generate notification links from trusted configured tenant origins, not arbitrary Host headers. Test two companies, forged host/forwarded headers, unknown domains, cache isolation and cross-tenant resource IDs before production.

## 4. Current H/I scope and task reminders

I3 establishes the shared public tenant context and catalog contract. Slug-based backend routing is compatible with the final product. I6 establishes the public frontend shell without making a common-domain slug path permanent. Neither task provisions real custom domains. No new migration or dependency is implied by this decision.

| Issue | Required reminder |
| --- | --- |
| I3 #92 | Finalize the shared public resolver, eligibility policy, routes and error/limit contract; keep domain mapping separable. |
| H2 #93 | Availability uses I3 context and tenant-scoped resource checks. |
| H3 #94 | Pricing uses verified tenant context and authoritative database prices, independent of site URL. |
| H4 #95 | Notification links use trusted tenant site origins; no arbitrary host or hard-coded final shared-domain paths. |
| H5 #96 | Creation uses I3 context, tenant-scoped IDs and server-side revalidation; never accept client tenantId as authority. |
| H6 #97 | Tracking remains tenant-scoped, generic 404 and abuse-protected. |
| I6 #101 | **Critical:** read this decision before routing/BFF design. Use a replaceable server-side site-context adapter, tenant-aware cache/navigation/state, and temporary slug routes only as needed for development. |
| H10 #105 | Tracking UI uses I6 context and same-site navigation, without assuming a permanent slug path. |
| I8 #106 | Location/vehicle selection uses I6 context; clear stale tenant selections and results. |
| I9 #107 | Extras and quote use the same site context; no client-authoritative pricing. |
| I10 #108 | Verify two-tenant booking and tracking isolation; record custom domains as pending if not implemented. |

Existing admin tasks and domain models remain in scope as originally defined. Do not close or expand existing issues merely because this architecture decision is recorded.

## 5. Later production prerequisites (not yet implemented)

Separate future tasks must cover domain registration/mapping, ownership verification and revocation, trusted ingress/domain resolver, DNS/TLS provisioning and renewal, tenant branding, domain-aware public frontend routing, security and two-domain end-to-end testing, operational monitoring and deployment. Commercial launch on independent domains requires these capabilities and the other existing production gates to be verified.

## 6. Source of truth

Read this decision together with [F8](customer-reservation-domain.md), [F9](reservation-lifecycle-and-api.md), [AGENTS.md](../../AGENTS.md) and current issue contracts. Current source code and merged tests establish what actually works. Future assistants must distinguish approved product direction from planned implementation and coordinate any conflicting contract before coding. Uploaded chat copies may be stale; use current main when accessible.
