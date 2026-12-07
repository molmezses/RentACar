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

## 6. Decision record — domain and slug separation (6–7 December 2026)

**Agreed direction:** Eda's I3 discussion confirmed that a tenant's slug and customer-facing domain are independent. Do not derive the slug by splitting a hostname. Example (illustrative, not live): tenant `eda-elif-rent-a-car` may use `kirsehirkirala.com`, `www.kirsehirkirala.com` or an authorized platform subdomain; none must contain the slug. Multiple domains may resolve to one tenant, but one normalized hostname must never resolve to multiple tenants.

**Current scope:** Do not add a TenantDomain model, migration, DNS/TLS or domain administration in I3 or the existing H/I series. H2/H3/H5/H6 depend on I3's validated PublicTenantContext, not on domain storage; H4 uses trusted configured origins in the MVP. I6 uses a replaceable server-side site-context adapter. Slug-based API routing remains valid after custom domains are introduced. A slug selects public data, not private authority. Existing admin auth, tenant-scoped persistence and resource ownership checks remain mandatory.

**Compatibility contract:** Resolve tenant identity and eligibility centrally, then pass the server-derived context (including tenant ID) to catalog, availability, pricing, create and track services. Do not repeat hostname/slug parsing in those services. When domain support arrives, resolve a verified hostname to the same tenant context, reuse eligibility policy and preserve existing API/DTO/mapper semantics wherever possible. Domain resolution, schema, frontend/BFF routing, cache keys, link generation and tests may need changes; no guarantee of zero refactor. Verify current code and module exports before task creation. The local I3 branch was not accessible during the earlier review, so this is a target contract, not a verified claim about every I3 file.

### Future task creation checklist (mandatory planning handoff)

When preparing the next task series after H/I, explicitly schedule the following work before commercial custom-domain launch; do not silently drop it or treat this design as implementation. Review the actual merged dependencies and assign issue numbers, owners, reviewer, branch and acceptance criteria at planning time.

1. **Domain data model and lifecycle:** evaluate a TenantDomain relation with stable tenantId FK, globally unique normalized hostname, verification status and timestamps, primary-domain selection (at most one per tenant, if supported), revocation and audit metadata. Exact Prisma schema, constraints and migration/backfill strategy must be agreed against current main; no model is approved for implementation by this example alone. Normalize case, trailing dot, IDNA and ports consistently; prohibit ambiguous/invalid/reserved hosts; handle concurrent claims and safe reassignment.
2. **Ownership verification and onboarding:** prove domain control (e.g. DNS challenge), prevent domain takeover, use expiring verification challenges, require re-verification/revocation policy, prevent an unverified domain from serving a tenant. Define authorized admin/platform actions and safe support workflow.
3. **Ingress, DNS and TLS:** choose hosting/provider and trusted proxy topology, configure DNS for platform subdomains and independent customer domains, certificate provisioning/renewal, direct-origin protection, verified host allowlist and unknown-host fail-closed behavior. Define canonical redirects without trusting arbitrary request Host or forwarded headers.
4. **Resolver and shared API:** extend or adapt the I3 resolver so verified domain and existing slug route produce the same validated context; preserve eligibility and tenant isolation. Keep one source of truth for tenant selection; define mismatch behavior if site context and route slug differ. Do not introduce domain requirements into pricing/availability/reservation business services.
5. **Frontend and branding:** integrate the I6 site-context boundary with verified host resolution, tenant-specific cache/navigation/state and branding; reset state on tenant changes. Keep public/admin cookies separate, fixed upstream API origin, safe notification links (H4) and no sensitive cache or URL data.
6. **Operational readiness and regression:** test two independent domains whose slugs differ from hostnames, multiple domains per tenant, unauthorized claims, unknown/revoked hosts, forged forwarded headers, TLS renewal/failure, cross-tenant resources/cache/state, safe links and public/admin isolation. Verify distributed rate limiting or equivalent ingress controls, monitoring, rollback and domain removal. Document setup, provider dependencies, migrations, environment changes and production gates.

Suggested dependency order: model/lifecycle → verification and ingress contract → resolver and frontend integration → operational/security E2E. Parallel work only with explicit stable contracts; do not assign new series IDs here. Custom domain is a commercial launch prerequisite, not a prerequisite for H2–H7 or I6 development.

### Related H/I security follow-up

On 6 December, issue descriptions #92, #93, #94, #95, #96, #97, #98, #101 and #108 were updated with cross-task security clarifications. Read their live descriptions, not just the historical archive. In particular I3 must preserve F9 domain-specific 400/409 codes and valid HTTP statuses rather than silently map unsupported 4xx to 500; verify 413/parser errors, early IP limiting, trusted BFF/proxy IP handling and shared-storage requirements for multi-instance deployments. H2/H5/H7 coordinate lock order with I1/I2; H3/H5/I9/I10 coordinate quote reconfirmation and idempotency. These requirements are not evidence that the features are implemented.

## 7. Source of truth

Read this decision together with [F8](customer-reservation-domain.md), [F9](reservation-lifecycle-and-api.md), [AGENTS.md](../../AGENTS.md) and current issue contracts. Current source code and merged tests establish what actually works. Future assistants must distinguish approved product direction from planned implementation and coordinate any conflicting contract before coding. Uploaded chat copies may be stale; use current main when accessible.
