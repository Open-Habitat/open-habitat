# Protected Microsoft library read: first synthetic result

## What is testable now

The new private Graph reader in `internal/secrets/microsoft_graph_linux.go` is not wired to a service, socket, agent or browser. It lists one bounded page of names and kinds from the root of a library that future trusted Settings will bind to the connection. Pagination and omitted entries are signalled separately; links, provider item identifiers, nested metadata and error bodies stay private. It does not follow redirects or page links and is not a Graph tunnel.

```sh
umask 077
timeout 180s scripts/test-focused.sh --area go --go-package ./internal/secrets
```

The race tests passed against an isolated TLS fixture. The fixture observes exactly one fixed GET with the expected host, path, query and synthetic authorization. With files read off, a withdrawn tenant, changed app, incomplete or different account pin, wrong audience, missing grant, expired or malformed token, invalid drive reference or cancelled operation, it observes no outbound dial. Redirect and malformed-response tests observe the original request but no follow-up. Astra and Fable reviewed this boundary independently; the assessment confirmed and fixed missing independent tests of refusal guards, unreported omissions and names with display controls. The review does not certify the trustworthiness of the inputs or the future control/use routes.

No product activation: the first usable result is **not complete**. There is no Settings connection, experimental card or relay to use yet. All four existing levels, personal-permissions UI and folder-pin work are unchanged. Retain Merkit for the future opt-in card and Nipuittain for its dialog; do not extend the old credential path. No contracts, browser specs, units or socket activation changed; no installer work is needed for this cut. No real tenant was contacted.

## Decisions for later review

**Open: what proves this is trusted Settings, not an agent browser?** ADR 0049 explicitly excludes an agent browser from control. The existing gateway checks the authenticated owner session, origin and CSRF (`internal/gateway/session.go`, `authorizeWrite`), and the companion can verify the gateway peer. Those checks do not say who operates a browser holding that session. The installed server-browser launcher configures a hostname block, and real Chromium tests cover normal navigation through that browser (`internal/browserhost/blocked_linux_test.go`). This does not distinguish an ordinary owner session in another browser controlled by the agent. ADR 0043 expressly accepts that authority for messaging; ADR 0049 does not.

1. Reuse ordinary owner sessions and the shipped server-browser hostname block. No separate enrollment or step-up. This needs an explicit scope decision that excludes owner sessions exposed to other agent-controlled browsers; the gateway would not enforce that distinction.
2. **Recommended:** require fresh, transaction-bound proof held on a trusted device outside the agent account for Microsoft Settings changes. Test that an owner session alone cannot connect, disconnect or change policy through an agent-controlled browser. This needs an agreed mechanism and recovery path; the gateway remains the only control caller.

The conductor directed this run not to decide between them: land only the unwired reader and leave preparation pending for the maintainer. No control routes, credential exposure or legacy changes were approved. This is a prerequisite to activation, not something a live tenant can decide.

## Before the real-tenant trial

Finish the gateway callback and private assertion route, the verified MSAL adapter and durable rotation, the companion's separate typed use listener and serialized policy, and the opt-in Settings and agent wiring. Repeat with synthetic Entra/Graph and real Linux UIDs: connect from trusted Settings; enable and list; revoke while work is in flight; prove the next conversation, worker and same-UID socket reads cannot dispatch before or after restart. A second UID must not read or control the connection. Kill the companion during rotation, require fresh sign-in and prove disconnect erases local login state. Inspect homes, arguments, environment, diagnostics and routes for credentials or writable policy, and check the legacy path never starts or resumes for the protected connection. No real tenant is required for these checks.

## Real-tenant trial after the synthetic gate

Use a new confidential registration in a clean, approved test tenant with disposable SharePoint libraries. Do not broaden an existing public-client registration, migrate existing connections or test writes.

1. Give admin consent to only the slice's delegated `User.Read`, `Sites.Read.All` and `Files.Read.All`. Start from trusted Settings using exact HTTPS callback, PKCE, and `openid profile offline_access` plus Graph `.default`. Check actual MSAL result scopes at exchange and silent refresh, including canonical scope spelling and expiry. Verify issuer, audience, tenant GUID and client, home account and tenant-local `/me` object. Include a mailbox-less guest with file access; if trial identities have the same address across tenants, confirm the verified pins stay distinct. A wrong or withdrawn tenant, wrong client or missing scope must give no library dispatch.
2. Confirm policy starts off. Enable files read and list a known SharePoint library root; observe the exact Graph GET in a credential-redacted trace. Check the real drive identifier encoding, names and kinds, a library with a page continuation, and a member or guest without access to the library. Do not output continuation URLs. Turn files read off and repeat from a conversation, a worker and a direct same-UID caller, including after restart; each refusal must produce no Graph request. Test the second UID and approved trusted-Settings boundary without sharing any credentials with the fixture or agents.
3. Force an actual silent refresh and a gateway certificate overlap/retirement. Verify the same verified account and applicable scopes before the next read, no ambiguous refresh fallback, and fresh sign-in after interrupted rotation or interaction required. Disconnect and verify no local login state or home credentials and no restart or legacy redispatch. Where the old route is being rehearsed separately, verify revocation and expiry of old grants/capabilities before claiming cutover; disconnect alone cannot recall work already accepted by Microsoft.
