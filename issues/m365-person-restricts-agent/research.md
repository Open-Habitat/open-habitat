# Personal restrictions below Microsoft administrator consent

## Tiivistelmä

**Kyllä: ihminen voi rajata agenttinsa tavallisia Microsoft-työkaluja pääkäyttäjän hyväksyntää suppeammiksi.** Suosittelen henkilökohtaista, yhteyskohtaista työkaluryhmien sallintalistaa nykyisten Entra-sovellusten päälle. Asetuksissa erotetaan *Microsoftin myöntämä oikeus* ja *agentille sallittu käyttö*. Tämä on ehdotus, ei tehty päätös.

Nykyiset tasot käyttävät eri sovelluksia ja siten eri Microsoft-oikeuksia. Lisäksi tuotteen työkalulista jättää kutsuja pois ja selaimen lupakysymys pysäyttää esimerkiksi lähetykset. Henkilökohtaista, myönnetystä tasosta riippumatonta sallintalistaa ei vielä ole. Taskfleet-työntekijöiden Pi ei nykyisin lataa lupakysymystä; tämä tunnettu poikkeus on huomioitava, ennen kuin luvataan kaikkien agenttien kysyvän luvan.

**Rajaus ei eristä agenttia ihmisen tunnuksista.** Nykyinen `.default`-kirjautuminen hankkii kyseiselle sovellukselle ja ihmiselle myönnetyt Graph-oikeudet sisältävän tokenin [M1]. Tokenit ja niiden salausavain ovat ihmisen omassa kotihakemistossa. Myös agentin komentotulkki toimii samalla Unix-tunnuksella. Siksi työkalujen esto suojaa tavalliselta väärältä käytöltä, ei tokenin lukemiselta ja suorilta API-kutsuilta. Salaus ei muuta tätä rajaa (koodinäyttö alla).

Yksi laajasti hyväksytty sovellus olisi mahdollinen ja vähentäisi ylläpitoa, mutta silloin paikallinen *vain luku* ei enää tarkoittaisi Microsoftin pakottamaa vain luku -rajaa. En suosita nykyisten suppeiden sovellusten poistamista tässä työssä. Päätettäväksi jäävät tämän pehmeän rajauksen hyväksyminen, oletukset ja työntekijöiden lupakysymykset.

## Current implementation

Source baseline: `20cffcf22`. The Teams design at `issues/m365-teams-messages/design.md` provides context; implementation, not its older future-tense text, determines the findings below.

- `internal/integrationapps/consent.go`, `MicrosoftLevelScopes`, and `internal/daemon/integrations/microsoft_orgs_linux.go` map organisation and level to a public Entra application. `full` includes writes and mail/Teams sending; `nosend` omits those send scopes; `drafts` retains `Mail.ReadWrite` but reads files/calendar/contacts; `read` uses read scopes. All include Teams reading. “Drafts” is not a Graph draft-only boundary: `Mail.ReadWrite` also permits other mailbox mutations.
- `internal/daemon/integrations/microsoft_linux.go`: `microsoftRequest` asks for Graph `.default`; actual granted scopes, not the app's label, determine service access. `microsoftMCPArgs` starts the native server with an explicit anchored `--enabled-tools` list and `--allowed-scopes` derived from the grant. This excludes many operations even when consent would allow them; it is not a person's editable policy.
- `internal/msmcp/areas.go` and `client_linux.go` filter discovery and calls by area and the native server's available tools. An area is navigation, not independent consent: several areas reach the same account and process.
- `internal/daemon/microsoft-permission.mjs` intercepts selected Pi calls before execution: sends/replies/forwards, deletes and sharing, including Teams sends. It asks through the browser companion and blocks when that API/UI is unavailable **if the hook is loaded**. It does not ask for every write.
- `internal/daemon/microsoft_permission_linux.go` installs that hook for browser conversations. `runtime/core/agent-bin/pi` does not load it for Taskfleet workers, although they inherit the MCP registrations. `issues/very-chubby-mass/item.md` already tracks this gap. A hook-only personal restriction would therefore miss a normal delegation path.

## Consent, tokens and the actual boundary

Administrator consent can cover a set of delegated permissions once per tenant/app, with each person subsequently signing in. It is not app-only access to everybody's data: Graph still requires both delegated application permission and the signed-in person's resource access [M2, M5]. “Once” means the agreed set, not future permissions or a guarantee against later revocation/policy changes [M2].

For the current `.default` path, existing consent yields all Graph scopes granted for this client and person [M1]. A tool allow-list does not remove those scopes or revoke already issued tokens. **Not every access token necessarily has the entire grant:** the native MCP tool also requests named scopes; `runtime/profiles/integrations/microsoft-native.mjs:verifyGrant` deliberately checks both acquisitions. The broad `.default` discovery token and refresh capability remain in the native arrangement.

Credential locations, verified from `microsoft_linux.go`, `microsoft_files_linux.go`, `home_linux.go` and `microsoft-native.mjs`:

| Store in the person's home | Contents / readers |
| --- | --- |
| `~/.config/ms-365-mcp-server/open-habitat/<connection>/.token-cache.json` | Native encrypted MSAL cache, including access/refresh credentials. `.cache-key` is beside it; `.selected-account.json` stores selection. Keytar is disabled. The daemon's adapter and MCP child run as the owner and can decrypt it. |
| Same base, `.pending/<connection>` and `.previous/<connection>` | Staging and rollback copies during reconnect; not a separate security boundary. |
| `~/.config/rclone/open-habitat-microsoft/<connection>.conf` | When existing synced roots are retained, contains JSON access/refresh tokens in the native rclone config, written mode 0600. A new connection without synced roots has a header-only config, not this token copy. |

Directories created by the integration use 0700. The intended isolation is from other unprivileged Unix users, **not** from the owner, same-UID processes (including the agent's shell), or privileged administrators. No live home or credentials were inspected. MCP results do not need to expose a token for a same-UID process to use these stores.

Inference from this layout and Microsoft's bearer-token model [M5]: a process obtaining a usable token can call Graph outside the tool filter. Refresh tokens are bound to user/client rather than a particular scope list, and can obtain tokens where permission exists [M4]. Requesting a narrower token can reduce that token's reach, but cannot turn a locally held, broadly authorised refresh credential into a durable personal restriction. A hard boundary against an agent with shell access would require a different credential/execution authority model, outside this research's proposed change.

## Two concrete designs (proposals)

### A. Keep level apps; add a per-person, per-connection tool policy — recommended

Keep Microsoft's actual grant as the ceiling. Settings offers service/operation groups such as mail read, mail changes/drafts, sending, calendar changes, contacts changes, files read/write/share and Teams read/send. Use named groups backed by explicit calls, not user-written regular expressions or an inaccurate “draft-only” scope claim.

Effective calls are the intersection of the reviewed product tool list, granted capability and personal selection. Apply it to native-server startup, and reject disallowed calls in the shared daemon MCP dispatch path, not just in discovery. The permission hook reads the same policy before asking: **blocked** is never overridable by answering a per-call question. This shared policy covers ordinary worker MCP calls even without a hook; worker confirmation remains a separate decision.

Account for shared tools: `search-query` can target files or Teams, so hiding `ms-teams` alone does not disable Teams search. Validate search entity types and shared download paths/arguments, or omit an ambiguous tool. Existing local synced files and earlier conversation content do not disappear when a service is disabled; Settings must not promise data erasure or a shell/filesystem restriction.

Re-evaluate at dispatch, including queued calls and stale sessions; stop/restart affected native children when narrowing their startup list. Reconnection, grant refresh and `microsoftWidenTeams` must not reset personal denials or silently enable new groups. Calls already sent to Microsoft cannot be undone.

Administrators keep the current apps/consents; no new consent for a local narrowing. People gain Settings controls without reconnecting. Display grant and local selection separately, plus the same-UID caveat. Proposed default: preserve existing selections on upgrade, require opt-in for newly introduced groups. This preference needs maintainer approval.

### B. One consented app; the same personal policy replaces level apps

One app with the product's agreed delegated scope set reduces registrations and per-tenant consent links. People still sign in individually and choose allowed operations in Settings. The enforcement work of A is still needed; merging app IDs does not implement it.

The cost is losing the restricted app's grant ceiling: a read-only selection on a broadly consented app is only a local rule, and stolen credentials have broader potential. Moving existing connections requires a planned reauthentication/cache transition; changing configuration labels is insufficient. Retain A unless simpler administration is explicitly worth that trade-off. Neither option adds application permissions or a new credential broker.

## Microsoft's incremental/dynamic consent alternative

Microsoft supports asking for delegated scopes as features are used; new grants accumulate rather than subtract from previous consent. Admin-restricted permissions still need an administrator, and tenant policy can require one for other scopes too. Microsoft recommends declaring required admin-privileged permissions in the registration so an administrator can approve them together [M2]. The v2 admin-consent endpoint also accepts explicit dynamic delegated scopes instead of `.default` [M3].

This is useful for *start small, enable more later*, not for a personal deny-list below an existing tenant-wide grant. Named-scope acquisition can accompany A, but must replace `.default` where narrowing is intended; they cannot be combined in one request [M1]. Verify actual returned scopes, MSAL cache behaviour and renewal in a synthetic fixture and an authorised tenant before claiming token minimisation. No live Entra experiment was run here.

## Making the bypass harder (follow-up, 2026-11-29)

The maintainer asked whether the bypass (the agent's shell reading the token
cache under the same Unix user) can be made at least one step harder. Four
concrete options, compared on what each truly stops. The full architecture of
the strongest one is in `design.md`.

**1. The existing root broker holds tokens and makes Graph calls.** Rejected.
The broker's authority is creating and removing accounts; giving a root
process every person's Microsoft tokens and an HTTP client turns any broker
bug into cross-person data access, the opposite of keeping the three
authorities apart.

**2. Keep the cache key out of the home.** Move `.cache-key` out of
`~/.config/ms-365-mcp-server/...` and hand it to the native child at start
through an inherited file descriptor (not an environment variable:
`/proc/<pid>/environ` is readable by the same UID). Ubuntu's default
`kernel.yama.ptrace_scope=1` stops the agent's shell, which is not an
ancestor of the MCP child, from reading the child's memory. *Stops:* a plain
`cat` of the cache plus key, and a copied home (backup, archive, accidental
commit) carrying usable tokens. *Does not stop:* the daemon itself must
receive the key from somewhere a same-UID process can also reach (a systemd
credential directory is readable by the service's user, so by the agent);
rclone's plaintext tokens; the agent asking the MCP socket for any call;
the agent reconfiguring what the daemon starts. *Cost:* low. One step harder
in the literal sense, but against a deliberate agent it is obscurity.

**3. Short-lived, narrowed access tokens handed to the MCP server.** A holder
under another UID keeps the refresh token and gives the native child an
access token requested with named scopes matching the person's selection
(about an hour). *Stops:* theft of the refresh token, so lasting access; and
use of scopes outside the selection where Graph scopes are fine-grained
enough (`Mail.Send` yes; drafts versus delete within `Mail.ReadWrite` no).
*Does not stop:* the holder authenticates its caller by UID, so the agent can
request the same access token directly and call Graph with it for its
lifetime; bearer tokens work from anywhere until expiry. Needs the native
server to accept an externally supplied token (to be verified) and the
holder service anyway. *Cost:* medium-high, most of option 4's machinery for
a weaker result.

**4. A per-person credential service under its own Unix user performs the
calls** (`design.md`, option D). Tokens never enter the person's UID; the
service enforces the allow-list on every call; the policy is written only
through the gateway on behalf of a browser session. *Stops:* token reading
and theft, direct Graph calls outside allowed groups, the agent widening its
own policy, including from workers without the browser hook. *Does not
stop:* allowed calls and what they expose, data already in the home, root.
*Cost:* medium; a new service kind, companion accounts from the broker, a
narrow gateway route, re-sign-in for existing connections.

**Recommendation: 4, after design A.** Options 2 and 3 move the line without
making the Settings promise true; 4 does, and is built from the product's own
boundary (Unix users) rather than a container platform. Until 4 ships, the
Settings note must keep saying that a restriction does not stop an agent that
reads the person's files. Option 2 is not worth shipping as a separate step:
it would invite exactly the stronger claim it cannot support.

## Questions for the maintainer

1. Accept a clearly labelled normal-tool restriction, not protection against same-UID shell/token access? Recommend yes, using A and retaining the existing grant ceilings.
2. Approve per-connection groups, preserved existing selections and opt-in for new groups? Alternative: make every existing connection read-only until explicitly configured.
3. Must worker sends/deletes/shares ask too? Recommend the same policy for all MCP calls, and fail closed for guarded worker calls until a browser confirmation route exists. Resolve alongside `very-chubby-mass`; a personal allow-list alone does not deliver confirmations.
4. Is reducing the number of apps worth losing restricted-grant options? Recommend no for now; B is a separate consent/security decision.

## Microsoft sources

Read for this research on 2026-11-29; no secondary sources used.

- [M1: Scopes and permissions; `.default` and existing consent](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc)
- [M2: Requesting permissions; incremental/dynamic and admin consent](https://learn.microsoft.com/en-us/entra/identity-platform/consent-types-developer)
- [M3: Admin consent protocol and explicit delegated scopes](https://learn.microsoft.com/en-us/entra/identity-platform/v2-admin-consent)
- [M4: Refresh tokens and their binding](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens)
- [M5: Graph delegated access and bearer tokens](https://learn.microsoft.com/en-us/graph/auth/auth-concepts)
