# Settings → CLI: inventory and implementation plan

## Yhteenveto

Nykyinen komentorivi kattaa jo mallin, ajattelun tason, API-avaimet, sanelun,
tilannekatsauksen, kokeelliset ominaisuudet, monet kirjautumiset sekä roskakorin.
Puuttuvia toimintoja on kuitenkin enemmän kuin verkkohakuavain: henkilökohtaiset
asetukset ja ohjeet, avainten luonti, Omat koneet, Applen palveluvalinnat,
selaimen paikalliset valinnat sekä laitteiden istunnot. Integraatioiden
kansiovalinnan ohittaminen puuttuu sekin.

Palvelinasetusten nykyiset `admin`-komennot vaativat rootin. Ne eivät täytä
tavoitetta, jossa tavallinen ylläpitäjä käyttää komentoriviä omana käyttäjänään.
Myös niiden toiminnallinen kattavuus on vajaa: oletuskieli, keskustelurajat,
ryhmien pääsy, yhteiset sanelu- ja hakuavaimet sekä jaettujen linkkien poisto
puuttuvat. Rootin roolinmuutos ei ole sama toiminto kuin selaimen ylläpitäjän
nimitys.

Suositus: aloita henkilökohtaisista asetuksista ja verkkohakuavaimesta. Ratkaise
rinnalla ylläpitäjän valtuutus erillisenä arkkitehtuuripäätöksenä ja toteuta sen
jälkeen palvelimen komennot. Salaisuuksien syöttö pysyy kirjoitussuuntaisena;
komennon nimi ei muutu, kun tallennus siirtyy credential companionille.
Tämä on inventaario ja toteutusehdotus, ei hyväksyntä uudelle valtuutusreitille.

## Scope and evidence

Source baseline: `e1593f85ef2e2b4ef5ec1ed9ea0755bb22eb1d10`.
This is a source inventory, not a live-server or provider acceptance test.
The product's current behavior is not inferred from an installed binary.

Entry points are `internal/uiroutes/settings.json`,
`web/src/app/settingsRoute.ts`, `web/src/app/settingsIndex.ts` and the actual
render branches in `web/src/components/Account.tsx`. `/settings` is the index;
`/administration` redirects to `/settings/server`. Search, navigation, dialog
opening/cancelling, copying public text and preview-only selections are not
persistent settings. They are distinguished below from writes, not counted as
missing configuration endpoints. The index is not exhaustive: actual rendered
controls include GitHub workflow permission, worktree cleanup and the
`workspace-header-c2a` experimental switch.

Evidence for today's CLI is `internal/cli/help.go`, the `agent_*_linux.go`
parsers, `admin*_linux.go`, and the bundled source printed by
`open-habitat skill print agent`: `internal/cli/agent/SKILL.md`. In particular,
parser allowlists, not a broad help description, settle partial coverage.
The browser transport modules named below and the corresponding daemon/gateway
handlers settle the endpoint and authority.

### Table conventions

- All page names below are `/settings/<page>`.
- CLI names omit `open-habitat`; all listed commands support `--json`.
- **P**: signed-in person, only their own data; browser write goes through
  gateway session/CSRF checks to their daemon. Existing agent equivalents use
  the daemon's own-UID, default-deny `agent.sock`, not the browser mux.
- **B**: browser-local state only; no HTTP write or daemon authority exists.
- **S**: person's authenticated gateway session, with session/CSRF checks;
  not exposed on the agent socket.
- **A**: current administrator, authenticated gateway session and write checks;
  broker involved only where the operation needs its authority.
- **R**: existing CLI uses root's private gateway control socket. A row marked
  `R` is **missing for a non-root administrator**, even if the operation exists.
- **missing** means no matching `open-habitat` operation. Native file editing,
  `gh`, `git`, `ssh-keygen` and browser scripting are not CLI parity.
- `G1`…`G6` refer to the bounded implementation groups below. `D` means an
  authority/ownership decision must precede implementation.

## Personal settings inventory

| Page | Control / effect | Browser endpoint or owner | Who | CLI today / gap group |
|---|---|---|---|---|
| account | Sign out of this browser | `POST /auth/logout` | S | **missing**, G6/D |
| account | Git author name and email; save global identity | `GET/POST /api/v1/account/git-identity` | P | **missing**, G1; `git config --global` is native alternative only |
| account | Create or save personal agent instructions (including first-use template content) | `GET/PUT /api/v1/account/agent-instructions`, create or base-version guarded | P | **missing**, G1 |
| devices | Mint phone sign-in link/QR; cancel unredeemed link | `POST /auth/link`, `POST /auth/link/cancel`; status `GET /auth/link` | S | **missing**, G6/D; link redemption is a recipient sign-in, not ordinary data output |
| devices | End one signed-in device, including this one | `GET /auth/sessions`, `POST /auth/sessions/end` | S | **missing**, G6/D |
| keys | Generate missing SSH Ed25519 key | `GET/POST /api/v1/account/keys` (`kind: ssh`) | P | **missing**, G1; native keygen is not the checked product operation |
| keys | Generate missing age key | same (`kind: age`) | P | **missing**, G1 |
| risky-features | Allow/disallow prepared conversation links | `PUT /api/v1/account/preferences` (`risky`) | P | **missing**, G6/D; current skill explicitly says no command allows this |
| ai | Default provider/model and thinking level | `GET/POST /api/v1/pi/models` | P | `agent model list/update --provider … --model … --thinking …` |
| ai | Agent work hidden/visible by default | localStorage `nah:agent-work` (`web/src/workPreference.ts`) | B | **missing**, G6/D |
| ai | ChatGPT sign-in/re-sign-in, observe/cancel attempt | `/api/v1/onboarding/pi/attempt` (POST/GET/DELETE) and status | P | `agent pi-login create/show/delete`; CLI owns its own attempt, not the browser's |
| ai | Claude sign-in/re-sign-in, submit code, cancel attempt | `/api/v1/pi/claude-login` (POST/GET/PUT/DELETE) | P | `agent claude-login create/show/update/delete` |
| ai | Add/replace OpenAI, Anthropic, DeepSeek literal API key | `POST /api/v1/pi/credentials` | P | `agent credential update --provider … --secret-file -` |
| ai | Delete one API key (not a subscription logout) | `DELETE /api/v1/pi/credentials/<provider>` | P | `agent credential delete --provider …` |
| recap | Automatic recap on/off | `GET/PUT /api/v1/pi/recap-settings` | P | `agent recap-settings show/update --input-file -` (whole document) |
| recap | Idle delay before recap | same | P | same |
| recap | Recap provider/model | same | P | same |
| recap | Extent preset/custom | same; preset chooses the numeric values | P | same; CLI supplies those values, no preset flag required for equivalent effect |
| recap | Messages read; maximum history tokens; maximum tokens per message | same, three independent numeric controls | P | same |
| recap | Minimum conversation turns; recap words; next-step words; response token cap | same, four independent numeric controls | P | same |
| speech | Save/replace Soniox key; detect accepted region | `GET/POST /api/v1/speech/key` | P | `agent speech-key show/update --secret-file -` |
| speech | Remove Soniox key | `DELETE /api/v1/speech/key` | P | `agent speech-key delete` |
| code-hosts | GitHub reconnect, including retry | `GET /auth/github/start?reconnect=1&return_to=…` | S | **missing**, G6/D; `gh auth` is not Habitat's same-session replacement flow |
| code-hosts | Disconnect GitHub locally | native disconnect handler, `POST /api/v1/account/github/disconnect` | P | **missing**, G3; does not revoke the provider token |
| code-hosts | Allow/remove GitHub workflow permission, retry or keep off | account preferences `github_workflow`, then gateway reconnect with/without `scope=workflow` | P + S | **missing**, G6/D; preference alone does not grant/remove a scope |
| code-hosts | Gitea/Forgejo connect; replace token; test; repair helper; disconnect | `/api/v1/integrations/gitea` (POST; DELETE for disconnect) | P | `agent code-host create/update/check/repair/delete` |
| code-hosts | GitLab connect; replace token; test; repair helper; disconnect | `/api/v1/integrations/gitlab` (POST; DELETE for disconnect) | P | same with GitLab provider / connection ID |
| agent-data | Google connect/reconnect and permission level | `/api/v1/integrations/login` POST start, GET status, PUT redirect, DELETE cancel | P | `agent integration-login create/show/update/delete`, protected JSON `provider`, optional `address`, `level` |
| agent-data | Microsoft connect/reconnect, organisation and permission level | same; organisation pinned by `tenant_id` | P | same; account deletion accepts `tenant_id` too |
| agent-data | Dropbox connect/reconnect and full/app-folder level | same | P | same |
| agent-data | Atlassian, Trello, IPRally connect/reconnect and provider consent | same; native pasted-redirect login entries | P | same, provider selected in protected JSON; IPRally row is experimental |
| agent-data | Google/Microsoft/Dropbox select folders during login | PUT login, `action: folders`, `attempt_id`, folder IDs | P | `agent integration-login update --input-file -` |
| agent-data | Skip folder sync in login wizard | PUT login, `action: skip_folders` | P | **missing**, G3; CLI permits only `redirect_url` or `folders`, not this action |
| agent-data | IMAP connect: address, server, port, TLS/STARTTLS, username/password and optional SMTP server/port/security | POST `/api/v1/integrations/accounts`, `connect` | P | `agent integration-account create --input-file -` |
| agent-data | CalDAV/CardDAV connect: address, HTTPS URL, username/password | same | P | same |
| agent-data | Replace IMAP/CalDAV/CardDAV password | same, `password` | P | `agent integration-account update --input-file -` |
| agent-data | Apple ID: select Mail/Calendar/Contacts, optional mail address, connect with app password | same, provider `apple`, `services`, `mail_address`, `connect` | P | **missing**, G3; CLI parser rejects `services` and `mail_address` |
| agent-data | Apple: add missing services using stored password; renew with new password | same, `add` or `connect` | P | **missing**, G3; no `add` action in CLI |
| agent-data | Disconnect account; keep synced files or move them to Trash | DELETE accounts, `remove`, `delete_directories` | P | `agent integration-account delete --input-file -`; Apple's multi-service removal is multiple underlying account deletions |
| agent-data | Save/replace Brave web-search key (service selector where offered) | `GET/POST /api/v1/web-search/key`, `backend` + key; trial before store | P | **missing**, G2 |
| agent-data | Delete web-search key | `DELETE /api/v1/web-search/key` | P | **missing**, G2 |
| machines | Connect own Tailscale node; disconnect | `POST /api/v1/own-machines`, `connect` / `disconnect` | P | **missing**, G6/D |
| machines | Select peer, remote username and grant lifetime; generate OS-specific setup instructions | same, `grant`; result contains setup instructions, not completed remote access | P | **missing**, G6/D |
| machines | Check access; compare/pin host key; save machine | same, `check` / `save` | P | **missing**, G6/D; human host-key comparison remains required |
| machines | Renew/extend access; recheck; remove machine | same, `renew` / `extend` / `recheck` / `remove` | P | **missing**, G6/D; remove does not edit remote authorized_keys |
| machines | Experimental SSH-config entries: show/unshow, hide/unhide, test | same, `config_show` / `config_unshow` / `config_hide` / `config_unhide` / `config_check` | P | **missing**, G6/D |
| appearance | System/light/dark/contrast theme | localStorage `nah:theme` (`web/src/theme.ts`) | B | **missing**, G6/D |
| appearance | Personal language / system fallback | PUT account preferences `language` | P | **missing**, G1 |
| sounds | Enable sounds; select default sound; short/long | PUT account preferences `sound` | P | **missing**, G1 (three selective fields) |
| sounds | Open conversation quiet/play | same, `sound.in_view` | P | **missing**, G1 |
| sounds | Night mute on/off and start/end hours | same, `sound.night`, `night_start`, `night_end` | P | **missing**, G1 (three selective fields) |
| sounds | Per-workspace sound or reset to default | same, `workspace_sound` | P | **missing**, G1 |
| sounds | Mute this device; volume; audition | localStorage `nah:attention-sound-device`; local synthesizer | B | **missing**, G6/D; audition is local playback, not a server setting |
| editor | Desktop CodeMirror/VS Code choice | PUT account preferences `engine` | P | **missing**, G1; phone remains CodeMirror, choice does not start editor |
| storage | Measure/re-measure usage breakdown | GET/POST `/api/v1/account/storage/breakdown` | P | **missing**, G1; `agent environment show` covers quota/capacity, not this measurement |
| storage | Choose cleanup candidates/workspace, ask agent | client drafts a cleanup request in a new conversation, unsent | P/client | no matching draft command; G6; `conversation create` + `message create` would send/start work and is not equivalent |
| storage | Remove a worktree, save changes then remove, force/remove stale entry, remove merged set | POST `/api/v1/workspaces` worktree operations | P | `agent worktree list/delete` with disposal and observation/listing tokens |
| storage | Restore Trash entry | POST `/api/v1/workspaces` trash restore | P | `agent trash restore` |
| storage | Permanently delete entry or empty observed Trash | same, trash purge/empty | P | `agent trash delete` (one entry or `--all`, listing token) |
| experimental | Each catalog switch on/off | PUT account preferences `experimental` | P | `agent experimental list/update ID --on/--off`; complete current ID set below |

Experimental IDs at the baseline: `rewind-conversation`, `remote-browser`,
`multiplayer`, `own-machines-ssh-config`, `sounds-active-device`,
`rail-state-motion`, `workspace-header-c2a`, `reply-to-message`,
`conversation-times`, `agent-agent-messages`, `wake-as-chip`,
`model-picker-one-list`, `scheduled-runs`, `iprally-connect`.
Use `internal/experimental/catalog.json`, not a copied list, in implementation.

Read-only/profile elements: account name/avatar come from the session; no profile
edit control is rendered on this Settings page. Public keys/fingerprints are
read/copy only after generation. Imported-workspaces lists, provider scope and
sync-health labels, storage totals and versions do not change state. Refresh
buttons reread their owning endpoint. Model and integration login `delete`
means cancel an attempt; neither Settings nor this table invents subscription
logout. The onboarding profile form outside Settings is outside this inventory.

Personal evidence: `web/src/app/{GitIdentity,AgentInstructionsSettings,AccountKeys,
CodeHostSettings,IntegrationsSettings,OwnMachines,SoundSettings,PersonalStorage,
StorageBreakdown,WorktreeCleanup}.tsx`, their lowercase transport modules,
`web/src/app/Devices.tsx`, `web/src/components/{Account,RecapSettings}.tsx`, and
`internal/daemon/{account_preferences,git_identity,agent_instructions,account_keys,
own_machines,web_search_key,storage_breakdown,agent_integrations}_linux.go`.
Login/account adapter coverage comes from
`internal/cli/{agent_integrations,agent_logins}_linux.go` and
`internal/daemon/integrations/{handler,apple,atlassian,trello,iprally}_linux.go`.

## Server settings inventory

Every write below requires **A** in the browser. Root equivalents are recorded
for reuse, not accepted as meeting non-root parity. The authorizing component
remains the gateway; a CLI-supplied subject is a target, never the actor.

| Page | Control / effect | Browser endpoint | CLI today | Missing work |
|---|---|---|---|---|
| server | Server name | PUT `/api/v1/server/administration`, `name` | R: `admin settings update --name …` | G4: session authorization |
| server | Default UI language | same, `default_language` | **missing** | G4 |
| server-integrations | Google OAuth application client ID/secret save/replace/remove (one `google` section; external-account guidance is not a second stored app) | POST `/api/v1/server/integrations/set` or `/clear`, provider section and app fields | R: `admin integrations set/clear` | G5: non-root path + canonical nouns/verbs/secret flag |
| server-integrations | Microsoft single/shared applications at each permission level: tenant/client IDs, secret, replace/remove | same | R: same (`--provider` accepts section IDs, `--tenant-id`) | G5 |
| server-integrations | Dropbox application key/secret, replace/remove, full/app-folder sections | same | R: same | G5 |
| server-integrations | Microsoft allowed organisation add/relabel/remove | POST `/api/v1/server/integrations/tenants/set` or `/remove` | R: `admin integrations tenants add/remove` | G5 |
| server-integrations | Microsoft admin-consent links | derived from configured apps/tenant; external provider consent, not Habitat write | R: `admin integrations consent-link` | G5: read parity, cannot assert external consent completed |
| server-integrations | Shared Brave search key save/replace/delete | GET `/api/v1/server/search-key`; POST suffix `/set` or `/delete` | **missing** | G5 |
| ai-key | Site AI provider/key save or replace | POST `/api/v1/server/onboarding/ai-key/set` | R: `admin ai-key set --provider … --key-file -` | G5 |
| ai-key | Delete site AI key, choose replacement onboarding offer | POST same prefix `/delete`, `offer` | R: `admin ai-key delete --offer …` | G5 |
| ai-key | Give site key to selected existing people; read copy results | GET same prefix `/copies`; POST `/seed` (and `/check` for preview) | R: `admin ai-key copies`, `admin ai-key seed --github-id …` | G5; selection may be several explicit single-person operations |
| speech-key | Site Soniox key save/replace/delete | GET `/api/v1/server/speech-key`; POST `/set` or `/delete` | **missing** | G5 |
| onboarding | Repository step mode; default repository selection/add/remove | GET/PUT `/api/v1/server/onboarding` with expected version | R: `admin onboarding show/update --file … --expected-version …` | G4: non-root; selective surface rather than implicit replacement |
| onboarding | Integration steps, order, enabled/omitted, required/skippable | same | R: same | G4 |
| onboarding | AI offer choice; leaving site-key offer removes key | same; site-key removal via its own `/delete` route | R: onboarding update / ai-key delete | G4 + G5 for secret removal |
| onboarding | Note conversation: site instruction text, hide/show Habitat's note questions | same (`instructions`) | R: same | G4 |
| users | Allow/restore GitHub person (lookup by login, write numeric ID) | POST `/api/v1/server/access/lookup` and `/add` | R: `admin access lookup/add` | G4 |
| users | Withdraw runtime access | POST same prefix `/remove` | R: `admin access remove` | G4; respect operator-source refusals |
| users | Grant/revoke administrator designation | POST same prefix `/role`, `id`, `administrator` | **missing equivalent**: R `admin role update` changes root control role, not the browser designation operation | G4; source/last-admin/self rules stay server-enforced |
| users | Add/remove admitted GitHub team | POST same prefix `/teams/add` or `/teams/remove` | **missing** | G4 |
| users | Forget remembered team-member admission | POST same prefix `/forget` | **missing** | G4; not the same as withdrawal |
| users | Remove person after grace period or now; confirm login | POST same prefix `/remove-person` | R: `admin access remove-person --github-id … --login … [--now]` | G4; destructive, no home export |
| users | Cancel scheduled removal | POST same prefix `/cancel-removal` | R: `admin access cancel-removal` | G4; does not restore access or credentials |
| users | Delete selected published view/file link | GET `/api/v1/server/view-publications`; POST `/delete` | **missing** | G4; publication metadata only, never URL/token/content |
| conversations | Default live-conversation limit | GET/PUT `/api/v1/server/conversations` | **missing** | G4 |
| conversations | Per-person limit; reset person to default | same | **missing** | G4 |
| disk | Default quota for future people | PUT `/api/v1/server/administration`, `default_limit_bytes` | R: `admin settings update --default-limit-bytes …` | G4; refuses quota-disabled installation |
| disk | Existing person's quota | GET/PUT `/api/v1/server/storage` | R: `admin storage list/update SUBJECT --limit-bytes …` | G4 |

Read-only/non-setting rows: server version, RAM/capacity estimates and quota
usage; onboarding preview, repository finder filters and wizard navigation;
Apple/IMAP/CalDAV/CardDAV server availability rows (no application credential
write). Provider-side application registration and consent remain the provider's
operations. Selecting a file/pasting application JSON in a setup wizard is
input to the same application write, not another host operation.

Server evidence: `web/src/app/{ServerAdministration,ServerAccessSettings,
ServerIntegrationsSettings,ServerConversations,ServerStorage,
OnboardingAdministration,SiteKeyAdministration,ViewLinkSettings}.tsx`,
`{serverAdministration,serverAccess,serverIntegrations,onboardingConfig,
siteKeyCopies,speech,webSearch,liveLimits,storageQuota,viewLinks}.ts`,
`internal/gateway/{administration,admission,admission_team,designation,
integration_apps,onboarding,site_key,live_limits}.go` and
`{site_key_give,site_speech_key,site_search_key,view_links}_linux.go`.
`internal/cli/admin_linux.go:socketRoundTrip` explicitly refuses non-root.
`internal/provision` remains owner of admission, committed bindings, quota and
application-file writes; gateway administration state is not a root file-edit API.

## Proposed command contract (applies to every new operation)

These are proposals, **not commands that work today**. All accept global
`--json`, have drill-down structured help/examples, schema-versioned results and
errors, strict allowlists, and selective updates. No implicit user/UID/path
selection. Mutation commands support truthful `--dry-run`, or explicitly return
`dry_run_unsupported` before a native/provider mutation. Existing noncanonical
verbs in the inventory are reported as they are, not silently renamed in prose.

Secrets enter through `--secret-file FILE|-` (private regular owner file or
stdin), including raw passwords, API keys and application secrets. Structured
nonsecret metadata goes through flags or `--input-file`; migration of existing
password-in-JSON commands can preserve that protected input without ever echoing
it. New examples must use `--secret-file -`, not literal secrets, argv values,
environment variables or debug dumps. Success, errors, dry-run, help diagnostics
and `--verbose` never print the secret back; presence/source/provider is enough.
Do not add `--show-secrets` to these surfaces. Authentication URLs/device codes
are purpose-specific short-lived consent artifacts, not saved API credentials;
exposing device sign-in grants requires the separate decision below.

Retry rules used in the groups:

- **U**: selective desired-value update; repeat converges. Report changed/no-op.
  Compare versions where a file/document has concurrent writers; on conflict
  reread, never force or auto-merge. Do not retry lost secret/provider writes
  merely because the desired value is identical: trial calls and distribution
  can have side effects.
- **C**: network-backed creation accepts `--idempotency-key`, binds key to
  actor + operation + exact nonsecret intent, and returns the original result.
  Changed input under that key is a conflict. For native deterministic resources,
  `--if-not-exists` can return the existing safe resource; never overwrite keys.
- **X**: delete offers `--if-exists`; absence is otherwise an actionable error.
  Keep current listing tokens/confirmation names for destructive operations.
- **V**: versioned replacement explicitly `--replace-file`, `--expected-version`;
  an uncertain reply is settled by readback, not unconditional replay.
- **O**: an attempt/job has an ID and `show` result, or a terminal known/unknown
  outcome; no fake successful retries or background automatic replay. Store no
  raw secret in an idempotency receipt. Durable/restart behavior must be designed
  before claiming the replay guarantee.

## Implementation groups, ordered by value

### G1 — Personal preferences and fixed native resources

No gateway administration authority. Add narrow own-UID routes sharing the
browser's existing native operations, not a generic preference/file write API.

| Missing controls | Proposed command family / flags | Retry |
|---|---|---|
| Language, editor | `agent preferences show`; `agent preferences update --language … --editor …` | U |
| Sound enabled/default/length/in-view/night/start/end | `agent sound-settings show/update --enabled true\|false --default SOUND --length short\|long --in-view quiet\|play --night true\|false --night-start H --night-end H` (only supplied fields) | U |
| Workspace sound/reset | `agent workspace-sound update --workspace ID --sound SOUND`; `agent workspace-sound delete --workspace ID --if-exists` | U/X |
| Git name/email | `agent git-identity show/update --name … --email …` | U; native config lock, preserve unrelated fields |
| Personal instructions | `agent instructions show/create/update --text-file -`; update requires `--expected-version`, create `--if-not-exists` | C/V; fixed file, no force, same Claude import behavior |
| SSH and age key generation/public metadata | `agent account-key list/show KIND/create KIND --if-not-exists` | C; public-only output, never private export |
| Breakdown measurement | `agent storage-breakdown show`; `agent storage-measurement create --idempotency-key …` and `show ID` | C/O; reuse current measurement job, no new cleanup executor |

Acceptance: browser and CLI observe the same native values; only selected fields
change; stale instructions cannot clobber an agent edit; keys cannot overwrite
existing/symlinked files; quota-unavailable is not zero. Run focused CLI/daemon
and contract checks and the relevant Settings specs. Update the agent skill.

### G2 — Personal web-search key and companion-ready secret entry

`agent search-key show/update --backend brave --secret-file -/delete --if-exists`
(U/X/O). Take allowed services from the backend's qualified implementations;
never enable the reserved unqualified service just because the schema has a name.
Reuse trial-before-save, own/site precedence and refusal-mark clearing. Observe
readback after an unknown outcome rather than blindly repeating a trial search.

Add a write-only adapter seam for this and existing credential/speech commands;
its storage implementation can change under secret isolation. Do not invent a
second store or put a real key behind a new read method. Test redaction of invalid
argv, file errors, malformed JSON, provider failures and verbose diagnostics.
This run can land a missing personal command before isolation, but may not claim
that today's same-UID key file is isolated.

### G3 — Complete existing integration commands

- Extend `agent integration-account create/update --provider apple --address …
  --services mail,calendar,contacts [--mail-address …] --secret-file -`; selective
  `update --services …` can request adding missing services using the native
  stored password. Explicitly distinguish add from password renewal rather
  than conflating omission with an empty password (C/U/O).
- Extend `agent integration-login update --attempt ID --sync-folders none`
  to map to `skip_folders`; explicit observed folder IDs remain the existing
  folder path. Completion/cancellation is attempt-bound, not replayable OAuth
  redemption (O). Keep browser and CLI attempt ownership separate.
- Add `agent github-connection show/delete --if-exists` for the same local
  disconnect. GitHub reconnect and workflow consent are G6, not a shortcut via
  `gh auth login` (X/O).
- Preserve ordinary account disconnect plus the keep-files/Trash choice, and
  expose Apple grouped removal as explicit service targets, each result visible.

Test Apple partial successes, selective services, retained files, folder-skip
versus empty selection, login ownership and credential-redacted errors. No new
provider SDK or parallel account registry.

### D — Decide the non-root authority and device-local target contracts

The brief asks for an administrator's CLI call through their session/daemon and
the broker, not host root. Existing rules explicitly exclude administration,
sessions and device links from `agent.sock`. A UID alone is not a gateway session
and a daemon-supplied `administrator: true` cannot confer a role.

**Recommendation for decision, not an implemented or approved protocol:** the
CLI enters through the person's own peer-checked daemon and a narrowly scoped,
explicitly authorized session delegation to the gateway. The gateway resolves
its own authenticated actor and rechecks the live administrator role for every
operation, then invokes its existing administration operation. The broker still
accepts only the gateway's narrowly typed request and performs its existing
binding/admission/host-lock checks. The daemon must not gain a direct broker
admin call, accept another user's identity, gain the root control socket, scrape
browser cookies, or edit gateway/broker files. Ordinary personal settings remain
own-UID daemon operations with no session dependency.

The decision must specify how the delegation is issued, bound to the peer and
installation, expires and is revoked; which session authorizes a CLI outside a
browser-launched conversation; whether detached workers may inherit authority;
and what happens when the administrator role or session ends in flight. These
are not filled in by a guessed bearer token in this inventory. A short-lived
browser-approved delegation is preferable to a copied browser cookie or a
permanent new administrator credential. Whether the transport uses a new
listener or a narrow new route is also part of this decision.

For browser-local theme/work display/mute/volume, select an explicit browser
instance rather than silently making a local choice account-wide. An agent has
no browser localStorage in its process. Recommend an authenticated, bounded
command handoff to an explicitly selected connected browser, with acknowledgement
and offline/ambiguous-target refusal; no hidden pending commands delivered to a
future device. This is a new transport/target contract, not an ordinary preference
field. It needs a decision before G6. A future alternative is deliberately making
these account-wide; that changes product semantics and is not parity by itself.

For risky-feature allowance and machine grants, reconcile the explicit current
human-only instructions with the new parity requirement. CLI access must not
pretend that an agent compared a host fingerprint or accepted a risk on its own.
The implementation brief must state the permitted delegation/confirmation, not
weaken these safeguards while adding a verb.

### G4 — Non-root server settings, access and limits (after D)

Prefix is `open-habitat admin`, **running as the administrator's ordinary UID**.
Use D's path: CLI → own daemon / session delegation → gateway actor + role check
→ broker only where needed. Keep root maintenance separate and explicit; do not
silently fallback to sudo or root socket when delegation is missing.

| Missing/non-root controls | Proposed surface | Retry / owner after gateway authorization |
|---|---|---|
| Name, default language, future-person quota | `admin settings show/update --name … --default-language … --default-limit-bytes …` | U; name/language gateway state, quota default broker-backed operation |
| Onboarding repositories/mode, integration step/order/required, AI offer | `admin onboarding show/update` with selective flags or explicit `--replace-file … --expected-version …` | U/V; gateway configuration; never reads users' homes |
| Allow/restore/withdraw | `admin access list/show/create --github-id … --if-not-exists`; `delete --github-id … --if-exists` | C/X/O; gateway deny/session invalidation + broker admission |
| Login lookup | `admin github-person show --login …` | read-only lookup, numeric ID is the mutation target |
| Administrator designation | `admin administrator create --github-id … --if-not-exists/delete --github-id … --if-exists` | C/X; existing designation constraints, not root-declared role editing |
| Team admission add/remove | `admin access-team list/create --team ORG/TEAM --idempotency-key …/delete --team … --if-exists` | C/X; broker's team admission authority |
| Forget remembered membership | `admin access-membership delete --github-id … --if-exists` | X; same browser effect, no claim of provider membership removal |
| Remove person now/later; cancel | `admin removal create --github-id … --confirm-login … --when now\|after-grace --idempotency-key …`; `show`; `delete --github-id … --if-exists` | C/X/O; gateway deny/disconnect, broker committed-UID removal; deletion of request cancels only before completion |
| Delete abusive publication | `admin publication list/delete ID --if-exists` | X; gateway publication metadata only |
| Default/person conversation cap and reset | `admin conversation-limit show/update --default N` or `--github-id … --limit N`; `delete --github-id … --if-exists` resets override | U/X; gateway limit state, never queries another person's live conversations |
| Person quota | `admin storage list/update SUBJECT --limit-bytes …` | U; broker verifies actual quota mode and committed binding |

Do not treat retries of staged account deletion as another destructive intent.
Return the existing operation state, unknown outcome when applicable, and leave
broker observation/reconciliation in charge. For multi-field settings updates,
add atomic selective server semantics or reject unsupported combinations; do not
promise atomicity by sending several independent existing HTTP writes.

Acceptance needs ordinary-user and former-admin denial, stale/revoked delegation,
foreign UID, last-admin/operator-owned constraints, broker unavailability and
host maintenance, as well as successful end-to-end non-root evidence. Same-UID
HTTP fixtures alone do not prove this authority path. Independent review is
required when the path is implemented.

### G5 — Non-root server credentials and applications (after D, coordinated with isolation)

All use the G4 actor path; only gateway-authorized app writes reach the broker,
which retains the browser-setup switch and host operation lock.

- `admin integration-app list/show/update --section … --client-id …
  [--tenant-id …] --secret-file -/delete --section … --if-exists` (U/X/O).
  One exact Google/Microsoft/Dropbox section; no arbitrary JSON splice or tools
  section. Metadata-only update must not erase a stored secret accidentally.
- `admin integration-tenant list/create --tenant-id … --label …
  --idempotency-key …/update --tenant-id … --label …/delete --tenant-id …
  --if-exists` (C/U/X). `admin integration-consent show --tenant-id …` is a
  read-only computed link, not provider approval.
- `admin ai-key show/update --provider … --secret-file -/delete --offer …
  --if-exists` (U/X/O). `admin ai-key-copy list`; `admin ai-key-copy create
  --github-id … --idempotency-key …` (C/O) gives the eligible site credential.
  Preserve own-key refusal and explicit per-person distribution outcomes.
- `admin speech-key show/update --secret-file -/delete --if-exists` and
  `admin search-key show/update --backend brave --secret-file -/delete
  --if-exists` (U/X/O). Trial through the setting administrator's authorized
  backend before store. Preserve discovered region, service and own/site
  precedence; deleting a site credential is not recall of existing copies today.

Separate storage success from distribution success/unknown. Deduplicate intent
before any repeated rotation or distribution, without retaining plaintext in an
operation receipt. Redact even rejected inputs and never leak a site key in a
check/preview/result. After isolation use the site holder instead of propagating
raw copies; that semantic migration belongs to the isolation work, not a second
independent implementation in parity.

### G6 — Sessions, browser-local settings and machine grants (after D)

These proposals cover the remaining rows without claiming the current daemon
already has this authority:

| Missing controls | Proposed surface | Retry / constraints |
|---|---|---|
| Sign out/end device | `session list/delete ID --if-exists`; `--current` only with an explicit bound browser session | X; gateway owns sessions; no ambiguous “current shell means browser” |
| Phone sign-in link | `device-link create --session ID --idempotency-key …/show ID/delete ID --if-exists` | C/X/O; sign-in capability output/delivery must follow D, never raw grant in logs |
| GitHub reconnect/workflow consent | `agent github-login create --workflow true\|false --idempotency-key …/show ID/delete ID` plus `agent preferences update --github-workflow false` for keep-off | C/O/U; gateway-bound human OAuth, wish and actual token scopes reported separately |
| Risky allowance | `agent risky-feature list/update conversation-links --enabled true\|false` | U only after D settles permission; do not mint new allowance timestamps on no-op retries |
| Theme/agent-work/mute/volume | `browser-preferences show/update --device ID --theme … --agent-work … --muted true\|false --volume …` | U/O; explicit connected device acknowledgement, not daemon-local storage |
| Sound audition | `sound-preview create --device ID --sound … --idempotency-key …` | C/O; never claim server can play audio on a disconnected client |
| Cleanup request draft | `conversation-draft create --device ID --workspace ID --text-file - --idempotency-key …` | C/O; open unsent draft, not `message create` or filesystem deletion |
| Tailscale connect/disconnect | `agent tailnet-connection show/create --idempotency-key …/delete --if-exists` | C/X/O; person's node only, shields preserved, human provider sign-in |
| Machine setup/grant/renew | `agent machine-grant create --peer … --user … --days … --idempotency-key …`; `update --machine … --days …`; `show ID` | C/U/O; setup instructions are not proof that remote access was installed |
| Machine check/pin/save/extend/remove | `agent machine-check create --peer … --user … --idempotency-key …/show ID`; `agent machine create --check ID --host-key … --idempotency-key …`; `update NAME --expires …`; `delete NAME --if-exists` | C/U/X/O; exact observed and human-verified host key, no accept-any shortcut |
| SSH-config visibility and test | `agent ssh-host list/update ALIAS --shown true\|false --hidden true\|false`; `agent machine-check create --alias … --idempotency-key …` | U/C/O; wrapper preserves existing native configuration and refusal semantics |

## Secret-egress-isolation dependency map

The accepted direction in `issues/secret-egress-isolation/item.md` and its
experiment is per-person companion UIDs, gateway-to-companion control, a native
OAuth owner inside the companion, and a separate site holder reached directly.
This inventory does not select a competing secret authority.

| Controls | Dependency and migration |
|---|---|
| Pi API keys and ChatGPT/Claude logins; personal speech/search keys | Existing/new write-only command stays stable. Before isolation the native owner writes the existing store; after it the approved control route delivers protected input to the person's companion. Status remains sanitized presence/state. Native model use receives only the approved handle/sentinel or companion API, never a recovered key. |
| Microsoft/Google/Dropbox/Atlassian/Trello/IPRally OAuth, password integrations, Apple | Login attempt workflow stays create → consent → observe/complete. OAuth redemption/refresh and native token cache move together, not token copying into the daemon. Microsoft is the first isolation slice; later providers are not claimed isolated just because the CLI input is hidden. |
| Gitea/GitLab PAT and GitHub credentials | Same connect/update/disconnect intent, but isolation must qualify native Git/gh/tea/glab authentication consumers before removing their readable secrets. Do not silently break helpers or declare an unported provider isolated. |
| Site AI/speech/search and integration application secrets | Route writes into the approved site holder. Gateway retains actor/role policy, broker retains installation policy; neither agent nor person companion gets an export of a site credential. Old “copy given” results must evolve explicitly to holder grant/use results; deletion/rotation semantics need migration tests. |
| SSH/age account keys and machine access | These are currently native account keys, not automatically covered by an API/OAuth egress proxy. Do not move them to a companion without a native SSH/SOPS design; they never become CLI-readable private output. |
| Preferences, instructions, sound, quota, admission | No secret-holder storage dependency. Authorization work remains independently necessary for administration and sessions. |

A CLI process receiving stdin necessarily sees that input while submitting it.
`--secret-file -` is not a sandbox against the same agent which already read the
source file. After isolation the person should normally enter a new secret in
the trusted browser/control path; CLI automation must get input from an authorized
external source, not a “read current secret” command. Keep protected files out of
the agent UID if the requirement is secrecy from that UID. Test that after a
successful isolated write the person's native home, status, errors, receipts and
logs contain no real credential, and that use still works. Legacy readable copies
require removal or an explicit not-isolated state, as the isolation decision says.

## Delivery boundary

G1–G3 can be scheduled without granting server administration to the agent.
D precedes G4–G6; credential migration in G2/G3/G5 follows the companion slices,
not an independently invented credential broker. Each implementation run updates
the command help and bundled skill together and reruns the affected focused
checks. Keep this inventory with the open parity issue until its implementation
replaces it; it is not a permanent second specification of the code.
