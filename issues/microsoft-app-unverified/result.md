# Microsoft verifies the organisation behind an app registration

**Recommendation (1 January 2027):** keep verification optional for self-hosters. A site that registers its own app can verify it under its own eligible organisation. It cannot inherit a badge from the open-source project. If a provider offers shared multitenant apps, make verification a condition of that offer: first settle which organisation owns and supports the registrations, then have that organisation verify each one. The customer approving an enterprise application is not thereby its publisher.

## What the administrator sees

[Microsoft’s publisher-domain rules](https://learn.microsoft.com/en-us/entra/identity-platform/howto-configure-publisher-domain) say that for multitenant apps registered after 30 November 2020, consent shows *Unverified* without publisher verification, even with a verified domain. Verification shows the publisher with a blue badge. Older registrations have different display rules. A domain alone is not the fix.

The [verification overview](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview) explains why this matters most across tenants. Risk-based step-up consent can block ordinary users of new, unverified external apps asking for more than sign-in and basic profile. The badge identifies the organisation; it neither certifies the software nor grants permission. Tenant policy and permissions can still require administrator approval. An internal-only registration avoids that particular cross-tenant restriction; identical badge presentation in every single-tenant flow is **not confirmed**.

## What it takes

- [Partner Center](https://learn.microsoft.com/en-us/partner-center/enroll/understand-the-verification-process) checks the business, its address and the applicant’s connection to it. Be prepared to supply business email and registration evidence. A login alone is insufficient.
- [Microsoft’s prerequisites and FAQ](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview#requirements) specify a verified Microsoft AI Cloud Partner Program **global** account and its Partner One ID, not a location ID. Associate the registration’s Entra tenant with that account. Register with a work or school identity, not a personal Microsoft account; B2C tenants are unsupported. Set a publisher domain other than `*.onmicrosoft.com`. The partner verification email domain must match it or be a DNS-verified custom domain in that tenant. Microsoft charges no verification fee and requires no paid licence. Domain ownership and staff time are separate costs.
- The same person needs Entra Application Administrator or Cloud Application Administrator and Partner Center CPP Partner Admin or Account Admin, MFA and acceptance of the developer terms. [In Entra](https://learn.microsoft.com/en-us/entra/identity-platform/mark-app-as-publisher-verified), select the registration → Branding & properties → Add Partner ID to verify publisher → enter the global ID → Verify and save.

`internal/integrationapps/consent.go` builds approval links for a tenant, client ID and level’s permissions. `web/src/app/microsoftOrganisations.ts` builds the browser links. Verify each distinct level’s registration, not each link or customer. Treat a separate sign-in registration separately. This does not resolve the request-for-admin-approval workflow.

## Setup guide and evidence

> Microsoft may show “Unverified” if the publisher hasn’t verified its identity with Microsoft for this app. Before approving, compare the link’s `client_id` with the Application (client) ID in Entra or confirm it separately with the site operator. If the ID or requested permissions don’t match the chosen access level, stop.

Added this to the operator guide and the setup and handoff text shared through `microsoftLevels.tsx` in Finnish, both English variants, Japanese and both Chinese scripts. The Microsoft Levels, Organisations and catalogue tests passed (287 tests), as did Biome on the four catalogues and the generated UI reference check. No app, partner account or tenant was created or changed. The actual consent screens and policy outcomes were not tested live.
