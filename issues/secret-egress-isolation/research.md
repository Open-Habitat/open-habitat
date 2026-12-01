# Secret egress: protect credentials without enclosing the agent

## Lyhyesti

**Suosittelen henkilölle omaa, eri Unix-tunnuksella toimivaa tunnistepalvelua.**
Agentti saa käyttää palveluja ja muuta verkkoa vapaasti, mutta oikeat avaimet,
OAuth-tokenit ja niiden uusiminen jäävät tämän palvelun sisään. Pelkkä salaus
agentin kotihakemistossa ei auta, jos salausavainkin on siellä. Nykyisessä
Microsoft-integraatiossa näin on; tarkistin koodin ja kokeilin tallennusta
ainoastaan keinotekoisella välimuistilla [OH1–OH4, M1].

**OpenClaw'ssa on oikeasti sentinelit ja avaimen lisäävä HTTPS-välityspalvelin.**
Kyse ei ole vain SecretRef-nimistä. Sen toteutus on kuitenkin OpenClaw'n oman
Gatewayn osa, oletuksena pois päältä, eikä se sellaisenaan eristä saman
Unix-tunnuksen komentotulkkia tunnisteiden tallennuksesta tai eri ihmisiä
toisistaan [OC1–OC7].

**Älkää rakentako yleistä TLS-välityspalvelinta alusta.** Lähin itsenäinen
avoin komponentti on **iron-proxy**: siinä on asetuksilla ohjattava avainten
vaihto, HTTPS-välitys ja OAuth-tokenien hankinta. Se kannattaa ensin kokeilla
kahden keinotekoisen käyttäjän ympäristössä. Se ei vielä ole valmis Open
Habitat -ratkaisu: Unix-käyttäjän tunnistus, selaimen kirjautuminen ja
kiertävän refresh-tokenin pysyvä tallennus tarvitsevat sovituksen [I1–I5].

Microsoftille pienin muutos ei ole HTTPS-liikenteen purkaminen vaan nykyisen
MCP-prosessin ja sen MSAL-välimuistin siirtäminen tunnistepalveluun. Uusille
etä-MCP-palveluille sama palvelu voi omistaa OAuthin ja välittää MCP-kutsut.
Tavallisille API-avaimille käytetään valmista välityskomponenttia. Näillä on
yhteinen **omistaja ja asetusrakenne**, ei väkisin sama kirjautumistapa.
Tämä on ehdotus päätettäväksi, ei hyväksytty arkkitehtuuri tai toteutus.

## Scope and evidence

Research date: **2026-12-01**. No product code or installed service changed.
No real token, account cache, browser profile or provider account was read.
The report distinguishes source observations, documentation claims and proposed
architecture. It is not a security certification of a dependency.

Reviewed source baselines:

| Project | Baseline |
| --- | --- |
| Open Habitat | `430f68ffbadae54f005e56ab0e10065f5a2ee3c8` |
| Taskfleet local source | `bf7c8c12463238c8e11f205c9cb724beae493d70` |
| OpenClaw upstream main | `76c0d75434157a10b734ce25c6513c19a8b26020` |
| iron-proxy upstream main | `c33848a73cb0156a9549ca37c5a5f30842acde62` |
| Microsoft MCP shipped dependency | `@softeria/ms-365-mcp-server` **0.191.0**, npm artifact matching the repository lock |

The OpenClaw website's GitHub link resolves to `openclaw/openclaw`. The
requested `Open-Habitat/open-habitat` and `Open-Habitat/taskfleet` repositories
are public and accessible; the former also matches this checkout's origin
[OC0, OH0, T0]. GitHub's latest-release API returned OpenClaw `v2026.11.13`
(published **December 1**, despite the tag's November date), iron-proxy
`v0.61.0` and nono `v0.82.0`. Source findings below are pinned to main commits,
**not assertions that all examined features ship in those releases** [R1].

## 1. What OpenClaw actually does

### Three different mechanisms, not one security guarantee

1. **SecretRef is indirection.** `src/secrets/resolve.ts` resolves `env`,
   `file`, `exec` and `store` sources. This avoids putting literal credentials
   in supported configuration fields. It is not an OS isolation mechanism:
   a file or resolver usable by the agent's UID remains usable by that UID
   [OC1].
2. **Sentinels mask values in runtime plumbing.** `src/secrets/sentinel.ts`
   seals values with AES-256-GCM using process-local random key material.
   Their form is `oc-sent-v2.…end`, not a usable provider key. Protected egress
   uses `sealSecretSentinel`; the compatibility switch that can disable
   provider masking does not disable that sealing. Decryption material is
   copied to the trusted egress worker, not supplied as an exec environment
   value [OC2].
3. **A real credential-injecting proxy exists.**
   `src/secrets/egress-proxy/proxy-server.ts` checks the process grant and the
   sentinel's exact hostname binding **before resolving it**.
   `proxy-forward.ts` and `stream-substitution.ts` perform forwarding/body
   substitution; `certificates.ts` supplies a local CA; `proxy-worker.ts`
   starts the dedicated worker. `environment.ts` prepares proxy and CA
   variables for cooperating clients. This is implemented source, not a
   roadmap item [OC3–OC6].

The proxy's listener is loopback TCP with per-process proxy authentication.
It terminates client TLS and establishes upstream TLS: setting `HTTPS_PROXY`
does not somehow make a blind CONNECT tunnel's encrypted headers editable.
URL/header/body substitution is destination-bound. A certificate-pinned
bypass tunnel cannot substitute. Revocation is associated with process
grants; stopped grants cannot be reused [OC3–OC6].

### Where its protection ends

The documented shared store is a Gateway/team store, not a per-person vault.
Values are unencrypted in its SQLite state, protected by filesystem modes.
Automatic protected egress covers Gateway-hosted exec, not every native
harness shell, sandbox or remote node. The feature is default-off. Its docs
explicitly exclude identity-scoped secrets and warn that an allowed upstream
may reflect a secret back. Changing a stored entry does not retroactively
replace the snapshot in an already running exec command [OC7].

**Inference for Open Habitat:** neither a SecretRef nor a sentinel stops a
shell that can read the original store under the same UID. A Node worker is
not a second Unix user. Deploying OpenClaw's gateway alongside an unrestricted
same-UID agent would therefore not satisfy this issue. A separate authority
must own the original store, private CA key, resolver credentials and any
policy that could redirect credential-bearing requests [OC1–OC7].

I found no generic OAuth refresh/store-writeback path in
`src/secrets/egress-proxy/`: it substitutes registered secret values. That is
**not** a claim that OpenClaw has no provider-specific OAuth elsewhere. Nor
is the egress code a standalone, multi-user credential-service product.
MIT licensing permits reuse, but extracting these modules would also mean
owning their coupling to the Gateway, grants and store [OC8].

## 2. Existing components: adopt the data plane, not a whole agent platform

“Explicit proxy” describes how a client reaches a proxy, not whether TLS is
intercepted. A forward CONNECT proxy needs MITM to alter HTTPS credentials;
a reverse proxy/base-URL endpoint receives application HTTP directly and
opens upstream TLS itself. A native MCP relay need not intercept HTTP at all.
The candidate comparison keeps those choices separate [OC3–OC6, P1, N1].

Footprint below means processes/dependencies and integration burden, **not
measured RAM or throughput**. Maturity is a suitability judgment from the
published interfaces/releases and inspected source, not an audit score.

| Candidate | TLS/client integration | OAuth and isolation | Licence, maturity, footprint; verdict |
| --- | --- | --- | --- |
| **iron-proxy** [I1–I5] | MITM CA; explicit HTTP/CONNECT tunnel listener, plus DNS/transparent routing options. Rules and placeholders configurable. | Refresh-token and client-credentials exchanges exist. Shared tenancy uses signed proxy tokens/control-plane config, not Unix peer identity. Durable rotated-token writeback not found in inspected OAuth path. | **Apache-2.0**; released pre-1.0 Go binary, substantive tests; CA/config plus optional control plane. **First adoption candidate**, with the gaps below. |
| **nono** [N1–N3] | Phantom tokens and SDK base-URL reverse routes; its wider runtime also supports interception. | Documented credential routes include OAuth client-credentials and command-backed capture. Sandboxing is central to protecting host-side secrets; no verified drop-in per-person MSAL store/refresh service. | **Apache-2.0**; pre-1.0 Rust runtime with profiles and OS enforcement. Useful design/reference or optional sandbox, but adopting the whole runtime changes more than secret ownership. |
| **Envoy credential injector** [E1–E2] | HTTP filter before upstream TLS; reverse/egress routes. Not automatic arbitrary CONNECT decryption. | Generic Basic/Bearer injection and **client-credentials** OAuth. Official docs explicitly distinguish workload authentication from end-user authentication. Person mapping and delegated refresh need another component. | **Apache-2.0**; established proxy ecosystem, larger configuration surface. Good where already operated; excessive foundation here for a small credential service. |
| **Vault Agent / Vault Proxy** [V1–V2] | Agent renders files/environment; Proxy proxies **Vault's API**, not arbitrary provider APIs. | Vault auth/lease renewal is not Microsoft delegated OAuth refresh. Giving an agent Vault-read access merely changes where it reads its secret. | Current Vault **BUSL-1.1**, not an unrestricted OSS replacement; mature secret infrastructure, server plus client agents. Suitable **behind** an isolated egress service if already installed, not the egress service itself. |
| **Boundary** [B1–B2] | Target/session access; documented SSH credential/certificate injection. | The examined injection offering is HCP/Enterprise; no verified general HTTP sentinel + delegated OAuth solution. | Commercial offering; current repository **BUSL-1.1**. Controller/workers and target setup are disproportionate. Do not equate SSH injection with arbitrary HTTPS injection. |
| **mitmproxy + addon** [P1–P2] | Mature Python TLS interception, local CA, request hooks. | Injection is easy to prototype; caller isolation, OAuth state, rotation, host binding and lifecycle remain **our addon**. | **MIT**; mature transport, custom security product on top. Appropriate experimental harness, not a ready service that removes our maintenance burden. |
| **Infisical Agent** [S1] | Fetches/render secrets to files or process environments; not provider HTTP interception. | Secret-manager identity/renewal does not prevent the receiving UID reading the secret. | Core **MIT**, enterprise exceptions; server/service plus agent. Backend option only. |
| **Doppler CLI** [S2] | `doppler run` populates the child's real environment. | The child can read it; no credential-injecting data plane established by this mechanism. | CLI **Apache-2.0**, backed by Doppler's service, not a complete self-hosted OSS proxy. Backend option only. |
| **AgentCordon** [A1] | Named-call CLI/broker API rather than transparent HTTPS; broker makes upstream request. | Server policy, per-workspace grants, upstream OAuth exchanges and response scanning are documented. A broker under the agent's UID still needs relocation for our threat model. | **AGPL-3.0**, explicitly pre-1.0; CLI + broker + server + database/policy. Closer end-to-end feature set, but a second identity/control plane and greater integration cost. Not selected over a per-person native service. |

### Why iron-proxy is closest, and why “ready” needs qualification

Source inspected at the pinned commit:

- `internal/transform/secrets/secrets.go` and `resolver.go`: configurable
  source resolution and replacement; supports files/env and external stores.
  Secrets are not limited to one model vendor [I2].
- `internal/transform/oauth/oauth.go`: rule-matched token injection and fake
  responses for configured OAuth token endpoints. The match selects a token
  entry; **the stub string is not a caller identity**. `require` controls
  failure behavior: the proposed deployment must require credentials and
  reject acquisition failures [I3].
- `internal/transform/oauth/grant.go`: constructs `oauth2.Config.TokenSource`
  from a refresh token, caches the token source, rebuilds when source
  credentials change. `mint` returns the access token. This inspected path
  contains no writeback of a newly rotated refresh token to the source.
  In-memory renewal is therefore not evidence of restart-safe delegated
  OAuth. A provider with single-use rotation is a required qualification case
  [I4].
- `internal/proxy/tunnel.go` listens with `net.Listen("tcp", …)`;
  `internal/tenancy/token.go` and `cache.go` use signed proxy credentials and a
  control plane. I found no ready `SO_PEERCRED` listener for this requirement.
  Distinct service UIDs alone do **not** make their TCP listeners private [I5].
- The inspected secrets and OAuth response transforms are pass-through.
  Neither credential reflection nor application behavior that creates another
  exportable token is solved merely by replacing a request header [I2–I3].

Thus: **a configurable open-source injection engine exists; a verified drop-in
service satisfying this product's complete boundary and OAuth lifecycle was
not established.** Prefer a small upstream Unix-listener/caller-auth extension
and a narrow native credential owner over writing another MITM engine.
Do not enable DNS interception, default-deny all agent networking, body
capture or an LLM policy judge merely because the candidate offers them.
Only credential-bearing use needs this route.

## 3. Microsoft 365 in Open Habitat today

### Executable ownership and credential path

At [OH1–OH4]:

1. `systemd/open-habitat-daemon@.service` sets `User=%i`, `Group=%i`,
   `UMask=0077`. The person's daemon owns the MCP child.
2. `internal/msmcp/mux_linux.go:start` uses `exec.Command`, binding-provided
   environment/cwd and a process group/death signal. It does **not** switch
   credentials to another UID.
3. `internal/daemon/integrations/microsoft_linux.go:microsoftMCPCommand` and
   `microsoft_server_linux.go` explicitly set `MS365_MCP_USE_KEYTAR=false` and
   per-connection cache/selected-account paths. Area entries run the stdio
   relay to the daemon's mux, not independent token-owning servers.
4. `runtime/profiles/integrations/microsoft-native.mjs:importGrant` imports
   the refresh credential into MSAL and uses the native encrypted store.
   `verifyGrant` loads the same store and requests fresh tokens; the native
   cache machinery owns persistence.

| Location relative to the person's home | What it means |
| --- | --- |
| `.config/ms-365-mcp-server/open-habitat/<connection>/.token-cache.json` | Native encrypted token cache. |
| Same directory, `.cache-key` | Key needed to decrypt it, readable by its owner. |
| Same directory, `.selected-account.json` | Native account selection. |
| `.pending/<connection>` and `.previous/<connection>` under the same base | Reconnect staging/rollback, not a new authority. |
| `.config/rclone/open-habitat-microsoft/<connection>.conf` | Existing synchronized roots can retain an access/refresh-token copy; new connections without roots do not require it. |

The locked npm package's `dist/token-cache-storage.js` derives `.cache-key`
from the cache directory, writes encrypted stores atomically with mode 0600
and creates directories with 0700. `dist/lib/cache-encryption.js` implements
the encryption. These are native tool files, not a hypothetical host-managed
vault [M1]. A synthetic invocation of that exact package's storage class
confirmed 0600 for both files, owner readability, and successful decryption
under the same UID. See `result.md` for method and limits.

**Answer: yes, the shell-capable agent can read the cache and its key.**
Encryption at rest does not separate processes sharing their owner's file
permissions. No claim is made about inspected real installation modes: none
were inspected. The synthetic result and executable ownership establish the
architectural issue without accessing anyone's credentials [OH1–OH4, M1].

### Correction to the earlier Microsoft research

The earlier report said workers lack the browser permission hook. The current
wrapper still does not load that hook, **but current mux dispatch rejects
`Guarded` calls from relays whose parent is not an approved conversation Pi**:
`internal/msmcp/client_linux.go` checks `!c.asked`, and `Options.Asks` in
`mux_linux.go` supplies the trust decision. Do not carry forward “workers can
send through unguarded MCP” as the current result. The same-UID token-reading
boundary remains unchanged [OH5, T2].

ADR 0026 intentionally kept integrations native and credentials in the
person's home. Historical ADRs 0001/0003/0004 explain Unix users and the
separate gateway/root broker; historical ADR 0039 explains one Microsoft
process per person with account switching. The new proposal changes
credential authority; it must amend those decisions, not pretend to be a
configuration-only installation [D1–D2].

## 4. Proposed architecture

### One companion credential owner per person

**Recommendation, pending approval:** a non-login companion service account
per person who uses isolated connections. All that person's integration
credentials can share this companion, rather than one account per provider.
A systemd system service runs under that account, with private state outside
homes and no ability to write the person's workspace. Its executable,
configuration and service definition must not be agent-writable.

```text
trusted browser -> gateway -> control socket -> person's credential service
person's daemon / CLI / Taskfleet worker -> use socket -> same service
                                                  -> native MCP or HTTP injector
                                                  -> approved provider
other agent networking --------------------------------> unchanged
```

This adapts the existing Unix-user boundary [D1]. The **use socket** authenticates
kernel peer credentials against the mapped person; the **control socket**
accepts only the gateway's Unix identity and the installation's trusted
mapping. There is no `get-secret`/`get-token` endpoint. A caller-supplied person,
connection path, destination URL or Taskfleet run ID never grants authority.
The agent may select only already-authorized connections and routes.

Root provisioning creates the companion, mapping, state directories and units;
systemd starts them, including after boot. The provisioning broker never
receives provider secrets or becomes an HTTP proxy. The daemon may request
use/status, not arbitrary launches, secret reads, destination edits or policy
writes. This requires a reviewed extension of provisioning/lifecycle authority
and gateway routing; existing broker behavior is not permission to add it
silently [D1, D2].

A single shared service would save process overhead but put all people's
credentials in one process and rely on software tenant checks. It is an
alternative, not equivalent isolation. Prefer separate processes/UIDs until
measured scale justifies reconsideration. Socket activation/idle exit can
limit overhead, provided refresh persistence and in-flight cancellation are
correct. No memory sizing was measured here.

### Three adapters, one ownership model

- **Microsoft native MCP:** move the existing one-child mux and native MSAL
  state into the companion. Keep account identity pins, separate caches,
  scope ceilings, and stop/reap-before-account-switch behavior. Existing
  relays use the companion through the daemon or a peer-checked bridge. The
  adapter must not accept executable paths/options from agent-writable MCP
  configuration. Filesystem tools need byte streaming through the person's
  daemon or explicit safe file-descriptor transfer, not blanket access to
  their home. Reuse the native provider refresh implementation [OH2–OH5].
- **Remote MCP (IPRally, later similar integrations):** keep the OAuth client,
  refresh store and remote MCP transport inside the companion; relay only
  protocol requests/results. Provider discovery/redirect/resource validation
  is integration work, not “put any URL in the catalog.” The related issue
  supplies the product direction; this research did not perform a live
  IPRally login [D3].
- **API-key HTTP tools/CLIs:** qualify iron-proxy as the forwarding engine.
  Prefer a fixed-upstream reverse route or explicit request helper when the
  tool can use it. Add MITM only for a client that requires its original API
  URL and supports proxy/CA configuration. Inject into a configured header,
  not arbitrary body/URL occurrences by default. This reduces accidental
  substitution, but does not stop an endpoint echoing that header: approved
  routes must exclude credential-reflecting endpoints.

Do **not** pass a real access token back to an agent-owned MCP process as a
shortcut: it is still an exportable bearer credential. Nor should a generic
proxy rewrite OAuth token responses with fake JWT-shaped data and assume MSAL
will accept them. Keeping the native Microsoft client with its credentials
avoids that unverified compatibility claim.

### How ordinary tools and workers get access

Connection metadata can expose a non-secret handle and client configuration.
For a placeholder-compatible client, a launcher supplies a sentinel in its
usual API-key variable. The service binds it to the caller, connection,
authentication field and upstream origin; removing proxy settings yields a
useless provider credential, not an escape with a real token. A sentinel is
not itself proof of a person's identity.

Taskfleet's `run_worker.rs` spawns the configured command without changing
UID; its lifecycle code uses the user's manager. The shipped Pi launcher
selects runtime/extensions while retaining the user's native configuration
[T1–T2]. Therefore workers should use the **same per-person endpoint** as
ordinary Pi/CLI sessions. They need no token copies in worktrees, prompts,
run metadata or tmux's global environment. Configure the tool launcher to
resolve access at process start; do not assume a long-lived tmux server
inherits today's browser daemon environment.

A local TCP proxy port alone is not per-user isolation. The preferred
qualification target is a Unix listener with peer checks in the adopted
engine. For SDKs that cannot use Unix sockets, an authenticated loopback
adapter or a kernel-isolated listener is a **separate compatibility decision**.
A bearer-authenticated bridge needs short-lived random credentials and must
not be reachable remotely; token leakage would still permit local use by
another UID. Do not quietly weaken the Unix boundary for `HTTPS_PROXY`.
The minimal first slice can use an explicit Unix-socket client instead.

### Browser sign-in and catalog changes

The gateway routes a validated browser session directly to the companion's
control API. Device-code polling or authorization-code/PKCE exchange happens
inside that service. The browser receives only the login URL/code, progress
and non-secret account information. A pasted or public callback must be
bound to an outstanding session/connection/issuer; PKCE, state and exact
redirect validation remain required. Raw tokens must never traverse the
person's daemon as part of this new flow [M2].

Control authentication assumes the human's browser session is not available
to the agent. If the person signs in from an agent-controlled browser/profile,
“browser-only” is **not proof of human intent**. Admin/root access is likewise
outside this boundary. These assumptions must be explicit, especially before
claiming the agent cannot change host bindings or reauthorize itself.

Keep the product's catalog as the source of supported integration behavior,
but make its credential strategy explicit:

- credential owner: native-in-home exception or isolated companion;
- adapter: native MCP, remote MCP, fixed HTTP route, optional MITM;
- authentication: API key/Basic/delegated OAuth/client credentials/native;
- upstream origins and fixed injection fields; provider client/resource/scope
  metadata; separately optional operation restrictions;
- non-secret account/health/reauth state, secret reference and configuration
  generation; no duplicate token cache or fabricated connected-account truth;
- connect, refresh, disconnect and migration responsibilities.

Configuration supplies safe provider variation, not arbitrary plugins,
resolver shell commands or destinations editable by the agent. It should
separate **secret custody** from **which operations are allowed**. Moving
secrets does not require completing all Microsoft personal-policy UI first;
existing provider grants can remain the initial ceiling.

### Organisation credentials and repository ownership

Use the same protocol and engine for organisation credentials, but give
shared credentials their own **organisation-scoped holder**, reachable only
by explicitly admitted people. Do not make a personal companion a global
vault. Prefer provider-issued per-person/service credentials where possible;
if one shared credential authorizes key creation, an agent allowed that API
can mint another credential even without learning the original.

Keep the first product adapters, provisioning and browser control in **Open
Habitat**, since they change its authority boundary. Adopt iron-proxy as an
upstream dependency; do not fork/copy the complete OpenClaw gateway. A
separate organisation repository becomes worthwhile only if a small generic
Unix credential-service protocol actually has another consumer. Taskfleet
should remain a launcher/client, not become the secret owner. Splitting a new
binary into a new repository now would add release coordination before the
minimal interface is proven [D1, T1].

## 5. Refresh, revocation and failure behavior

These are proposed requirements, not capabilities already verified in a new
service:

| Event | Required behavior |
| --- | --- |
| Concurrent access-token expiry | Serialize refreshes sharing a rotating refresh credential, even across resource/scope sets; other calls wait within bounds. Cache access tokens separately by account/resource/scopes. Never mix accounts or scope ceilings. |
| Refresh-token rotation | Persist the replacement atomically under the companion UID before reporting a durable transition; recover conservatively after uncertain storage. Reuse native MSAL persistence for Microsoft. An in-memory token cache is insufficient. |
| Restart | Reload the latest persisted credential generation, not a stale static refresh token. Test single-use rotation across restart and crash. |
| `invalid_grant`, revoked consent, MFA/interaction required | Mark reauthentication required; no endless retry, no automatic policy widening, no transfer of the refresh token to the caller. |
| Network failure/rate limit | Bounded retry/backoff for acquisition; preserve stored credentials and distinguish unavailable from revoked. Never automatically replay a write of uncertain outcome. |
| Disconnect/policy change | Fence new calls immediately, invalidate cached generations, stop affected native children and cancel outstanding use where possible. Already accepted upstream writes cannot be undone. |
| Person removal | Deny use and control routes before account/UID reuse; revoke local grants, remove credential state and clean companion services through reviewed provisioning lifecycle. |
| Provider revocation | Best-effort provider-specific revocation is distinct from deleting local state. Previously stolen credentials are not invalidated by a local disconnect. |
| Service/CA failure | Credential use fails closed; ordinary direct networking remains available. Do not disable upstream certificate validation as repair. |

Microsoft documents replacement refresh tokens and notes that using one does
not itself revoke the old one; tokens may later be revoked or require
interactive login. Its refresh tokens are not inherently narrowed to a single
resource. The proposed service must constrain requests independently of what
the refresh credential could obtain [M3]. RFC 9700 supplies the broader OAuth
security baseline, including refresh replay defenses and authorization-flow
protection [M2].

The forwarding layer must also bind scheme/host/port, verify upstream TLS,
revalidate redirects, refuse ambiguous authority/Host combinations and avoid
SSRF into local/control endpoints. Keep provider metadata destinations fixed
or explicitly approved. Forwarding to a user-supplied URL with a secret is not
credential isolation. Avoid broad suffix/wildcard bindings and arbitrary
secret substitution in bodies. Redaction is a secondary safeguard: it cannot
promise to recognize every encoding of a reflected secret. Allowed providers
and endpoints remain part of the trust boundary.

**Non-goals:** this does not prevent exporting data an allowed API returns,
misusing an allowed action, using credentials the user independently leaves
in their home, or access by root. Keeping direct network access is compatible
with hiding the protected credentials; removing all possible data egress is
not the objective.

## 6. Minimal next step and decisions

### First: a bounded adoption experiment, after authority approval

Use two synthetic person UIDs and two companion UIDs, a fake HTTPS provider
and fake OAuth issuer. Pin iron-proxy to an exact tested revision/release.
Exercise an explicit Unix-socket request path first; determine whether the
Unix listener belongs in a small upstream patch or narrow adapter. Do not
start by changing global CA trust or networking.

The experiment should establish:

1. Each person can call its configured API and neither read the real
   credential/CA private key nor use the other person's route.
2. A sentinel sent to an unapproved host, alternate port, redirect or
   credential-reflecting endpoint does not yield a real credential. An echo
   fixture must be refused by route policy, not assumed safe because its host
   is allowed. Test headers, encoded inputs,
   body/size limits, upstream TLS failures and logs.
3. OAuth refresh concurrency, rotation, restart and disconnect work with
   the replacement token durably owned outside the agent UID. If iron's
   source lacks that seam, keep OAuth in the native owner rather than fork
   its token machinery speculatively.
4. A normal Pi session, a Taskfleet worker and an ordinary CLI work without
   copying secrets or restricting their unrelated networking.

**Smallest useful product slice afterwards:** one companion per person,
gateway-only connection control and migration of Microsoft native MCP/cache
with fresh sign-in. This reuses the known native refresh behavior. Add one
static-key HTTP route using the qualified engine; defer generic TLS
interception and whole-catalog migration until a real tool requires them.
Existing rclone copies and old staging/backup caches must be accounted for;
prefer retiring the legacy Microsoft sync token path or explicitly label it
as a non-isolated exception. Deletion is not revocation of prior copies.

Do not label the whole person or installation “secret-isolated” after that
slice. Inventory native Git credentials, inference-provider credentials,
other integration stores, application passwords and agent-accessible browser
sessions separately. Each catalog connection needs a truthful custody status;
a Microsoft migration says nothing about credentials outside that connection.

### Decisions for the maintainer

1. **Approve companion UIDs and the new gateway-to-companion control route?**
   Recommended; shared service is operationally cheaper but concentrates
   cross-person authority.
2. **Approve qualifying iron-proxy, not building a new generic proxy?**
   Recommended; no production adoption until caller identity and rotated
   OAuth persistence are demonstrated.
3. **Accept native MCP relocation as the first Microsoft solution?**
   Recommended over trying to emulate MSAL through sentinels. Do not block
   secret custody on a new operation-restriction feature.
4. **Accept fresh sign-in and removal/explicit exception for legacy token
   copies?** Recommended. Define migration coverage, including backups and
   independent native clients, without promising deletion of old copies.
5. **Keep implementation in this repository initially?** Recommended;
   extract a separate generic service only when its reusable contract exists.
6. **Require Unix peer identity for generic clients, or permit a local bearer
   bridge where SDK compatibility requires it?** Prefer Unix identity first;
   make the compatibility trade-off explicit rather than claiming loopback
   is private.

No authority decision was taken during research. No new issue was filed.

## Sources

Source code links are pinned where inspected locally. Documentation/release
pages were checked on the research date; they can evolve independently of
those commits. Repository paths below identify the exact evidence rather
than an unverified claim about an installed service.

### Open Habitat and Taskfleet

- **OH0:** [Open Habitat public repository](https://github.com/Open-Habitat/open-habitat).
- **OH1:** [daemon systemd unit](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/systemd/open-habitat-daemon%40.service).
- **OH2:** [Microsoft process mux](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/internal/msmcp/mux_linux.go), especially `start` and `Options`.
- **OH3:** [Microsoft login/cache paths](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/internal/daemon/integrations/microsoft_linux.go), [server binding](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/internal/daemon/integrations/microsoft_server_linux.go), [rclone copies](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/internal/daemon/integrations/microsoft_files_linux.go), and `home_linux.go` in that directory.
- **OH4:** [native Microsoft adapter](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/runtime/profiles/integrations/microsoft-native.mjs); `package.json` and `package-lock.json` alongside it pin the tested artifact.
- **OH5:** [guarded-call dispatch](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/internal/msmcp/client_linux.go).
- **T0:** [Taskfleet public repository](https://github.com/Open-Habitat/taskfleet).
- **T1:** [worker spawn](https://github.com/Open-Habitat/taskfleet/blob/bf7c8c12463238c8e11f205c9cb724beae493d70/crates/taskfleet/src/run_worker.rs), [user-manager lifetime](https://github.com/Open-Habitat/taskfleet/blob/bf7c8c12463238c8e11f205c9cb724beae493d70/crates/taskfleet/src/linux_lifetime.rs).
- **T2:** [packaged Pi launcher](https://github.com/Open-Habitat/open-habitat/blob/430f68ffbadae54f005e56ab0e10065f5a2ee3c8/runtime/core/agent-bin/pi).
- **D1:** Historical `docs/decisions/adr-0001-unix-native-agent-host.md`, `adr-0003-host-stack.md`, `adr-0004-first-login-user-provisioning.md` (last versions before removal in `da91d00bc`); `adr-0039-one-microsoft-process-per-person.md` (before `a3e1c7cb2`). Read using `scripts/from-history.sh`; current `internal/AGENTS.md` corroborates the authority rules.
- **D2:** [ADR 0026](../../docs/decisions/adr-0026-integrations-catalog.md), [earlier Microsoft research](../m365-person-restricts-agent/research.md), [companion proposal](../m365-person-restricts-agent/design.md).
- **D3:** [integration-unification issue](../integrations-unification/item.md), [IPRally issue](../iprally-integration/item.md). Product requests, not independent provider verification.

### OpenClaw

All code below is at `76c0d75434157a10b734ce25c6513c19a8b26020`.

- **OC0:** [official website](https://openclaw.ai/) links to [official source](https://github.com/openclaw/openclaw).
- **OC1:** [SecretRef resolver](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/resolve.ts).
- **OC2:** [sentinel implementation](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/sentinel.ts).
- **OC3:** [proxy server, binding checks and process grants](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/proxy-server.ts).
- **OC4:** [forwarding](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/proxy-forward.ts), [stream substitution](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/stream-substitution.ts).
- **OC5:** [certificate generation](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/certificates.ts), [worker](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/proxy-worker.ts).
- **OC6:** [client environment](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/src/secrets/egress-proxy/environment.ts).
- **OC7:** [store/egress documentation at inspected commit](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/docs/gateway/secrets/secret-store-and-egress.md).
- **OC8:** [MIT licence](https://github.com/openclaw/openclaw/blob/76c0d75434157a10b734ce25c6513c19a8b26020/LICENSE).

### Candidate engines and secret managers

- **I1:** [iron-proxy source/README](https://github.com/paradigmxyz/iron-proxy/tree/c33848a73cb0156a9549ca37c5a5f30842acde62), including its Apache-2.0 `LICENSE` and `internal/config/config.go`.
- **I2:** [static secret transform](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/transform/secrets/secrets.go), [sources](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/transform/secrets/resolver.go).
- **I3:** [OAuth transform](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/transform/oauth/oauth.go), [official OAuth docs](https://docs.iron.sh/credential-proxying/oauth-token).
- **I4:** [token-source ownership](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/transform/oauth/grant.go), tests in `oauth_test.go` alongside it.
- **I5:** [TCP tunnel listener](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/proxy/tunnel.go), [tenant verification](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/tenancy/token.go), [tenant cache](https://github.com/paradigmxyz/iron-proxy/blob/c33848a73cb0156a9549ca37c5a5f30842acde62/internal/tenancy/cache.go).
- **N1:** [nono credential injection](https://nono.sh/docs/cli/features/credential-injection), especially reverse routes, session tokens and OAuth credential fields.
- **N2:** [nono repository/maturity](https://github.com/nolabs-ai/nono).
- **N3:** [nono Apache-2.0 licence](https://github.com/nolabs-ai/nono/blob/main/LICENSE).
- **E1:** [Envoy credential injector](https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/credential_injector_filter).
- **E2:** [Envoy Apache-2.0 licence](https://github.com/envoyproxy/envoy/blob/main/LICENSE).
- **V1:** [Vault Proxy's actual purpose](https://developer.hashicorp.com/vault/docs/agent-and-proxy/proxy), [Vault Agent delivery model](https://developer.hashicorp.com/vault/tutorials/get-started-for-developers/intro-vault-for-app-developers).
- **V2:** [Vault licence](https://github.com/hashicorp/vault/blob/main/LICENSE).
- **B1:** [Boundary editions](https://developer.hashicorp.com/boundary/docs/what-is-boundary), [SSH certificate injection](https://developer.hashicorp.com/boundary/tutorials/credential-management/hcp-certificate-injection).
- **B2:** [Boundary credential-store integration](https://developer.hashicorp.com/boundary/docs/credentials/static-cred-vault), [repository licence](https://raw.githubusercontent.com/hashicorp/boundary/main/LICENSE). No general HTTP/OAuth support inferred from credential-store integration.
- **P1:** [mitmproxy certificates/TLS](https://docs.mitmproxy.org/stable/concepts/certificates/), [addon interface](https://docs.mitmproxy.org/stable/addons/overview/).
- **P2:** [mitmproxy MIT licence](https://github.com/mitmproxy/mitmproxy/blob/main/LICENSE).
- **S1:** [Infisical Agent](https://infisical.com/docs/integrations/platforms/infisical-agent), [licence and exceptions](https://github.com/Infisical/infisical/blob/main/LICENSE).
- **S2:** [Doppler delivery behavior](https://docs.doppler.com/docs/accessing-secrets), [CLI](https://github.com/DopplerHQ/cli), [CLI licence](https://github.com/DopplerHQ/cli/blob/master/LICENSE).
- **A1:** [AgentCordon architecture, status and licence](https://github.com/agentcordon/agentcordon). Documentation-level comparison only, not a source audit or deployment test.
- **R1:** GitHub release API observations: [iron-proxy](https://api.github.com/repos/paradigmxyz/iron-proxy/releases/latest), [nono](https://api.github.com/repos/nolabs-ai/nono/releases/latest), [OpenClaw](https://api.github.com/repos/openclaw/openclaw/releases/latest).

### Native Microsoft artifact and OAuth

- **M1:** [npm version metadata](https://registry.npmjs.org/@softeria/ms-365-mcp-server/0.191.0), [upstream repository](https://github.com/Softeria/ms-365-mcp-server). Inspected published `dist/token-cache-storage.js`, `dist/lib/cache-encryption.js`, `dist/lib/config-paths.js`; artifact integrity is recorded in this repository's integration lock and `result.md`.
- **M2:** [RFC 9700, OAuth security best current practice](https://www.rfc-editor.org/rfc/rfc9700.html).
- **M3:** [Microsoft refresh-token behavior](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens).
