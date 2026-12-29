# Which account receives this repository's work?

Research, 2026-12-28; delivery preparation, 2026-12-29 · [ADR 0058](../../docs/decisions/adr-0058-workspace-sign-in.md)

**One Habitat account can make the right choice for its own launches. It
cannot make the other sign-in inaccessible to a program running as that same
person.** Keep the model choice and the permitted payer separate. The first
slice now tests two ChatGPT sign-ins with plain interactive chat; other managed
senders may not run until their own slice proves the binding. Nothing is built here.

## What worked in disposable homes

Baseline `0d552000b`; `runtime/core/package-lock.json`, `bridge-patch.json`
and `artifact-lock.json`. Used the matching patched daemon fixture: Pi and
pi-ai 1.11.0, pi-claude-bridge 0.13.3, Agent SDK 0.3.358, its Linux Claude
Code 2.1.358. Probe Node 22.23.2 (release pin 22.24.0). Taskfleet v0.36.0
(`83b63b59`). The standalone Codex CLI is **not** pinned by Habitat; the
comparison below used 0.180.0. No personal credential files, live logins or
provider calls were needed. The following are reproduction notes, not a
claim about what a provider would accept or charge.

1. **Pi can split the store.** With an empty environment except fixture
   paths, `HOME`, `PI_OFFLINE=1` and `PI_CODING_AGENT_DIR=A`, write two
   `auth.json` fixtures, each with a single `openai-codex` OAuth record:
   nonexpired `expires` in milliseconds, dummy refresh, `accountId` and a
   synthetic three-part access string whose payload has the matching
   `https://api.openai.com/auth` → `chatgpt_account_id`. Construct
   `ModelRuntime.create({authPath, modelsPath:null, allowModelNetwork:false,
   refreshOnCreate:false})` for A, B, A. Each `listCredentials()` returned
   one OAuth provider. Pass `(await runtime.getAuth('openai-codex')).auth.apiKey` to pi-ai's
   `api/openai-codex-responses.js` stream with an available model, loopback
   base URL, SSE and the same session ID. The stub decompressed the request,
   compared bearer and account header and deliberately returned 400. It saw
   **A, B, A**, all matching, at `/codex/responses`; `getAgentDir()` stayed A.
   `prompt_cache_key` was identical. This demonstrates client selection, not
   shared server caches. The WebSocket pool also uses account ID; don't rely
   on it to separate local history or a renewed entitlement.
2. **Why a copy fails.** Expire that fixture and start two independent Node
   processes calling `getAuth`. Redirect only the OAuth token fetch to a
   loopback stub that accepts the old refresh once, returns a fresh token and
   rejects reuse with `invalid_grant`. With one path: one POST, both callers
   succeeded, both saw the saved rotation. With two identical files: two
   POSTs, one success, one 400, one stale file. This is a one-use-token
   simulation, not a measurement of a particular service's grace period.
   The [side-answer result](../proto-conversation-branch/result.md) withheld
   the experiment. Its earlier link tests did not settle the [open failure
   cases](../proto-conversation-branch/item.md): replacement can detach a
   symlink; exit-time reconciliation can lose a refresh on crash or race a
   new login. Pi `core/auth-storage.js` locks resolved paths but uses
   `lockSync` (proper-lockfile default stale 10 s) versus async 30 s, and
   writes in place. Require matching lock policy, atomic durable writes at
   the destination and draining `ModelRuntime.dispose()` before termination.
   After an uncertain rotation, require repair, not another store. No claim
   here about Claude's refresh writer or forced-kill safety.
3. **Claude takes more than the sign-in.** In each `CLAUDE_CONFIG_DIR` put a
   fictional unexpired `claudeAiOauth` in `.credentials.json` and matching
   `oauthAccount` and project-trust fixture in `.claude.json`. `claude auth
   status` reported the respective organization, config and projects path.
   `claude mcp add --scope user test-a -- /bin/false` (then test-b in B)
   wrote only the selected `.claude.json`. Put a different synthetic
   `env.ANTHROPIC_API_KEY` in each `settings.json`, set `ANTHROPIC_BASE_URL`
   to a loopback 400 stub, disable nonessential traffic and run `claude -p`
   with strict MCP and no tools. Status became `api_key`; requests carried
   the matching **key**, not OAuth, and each directory acquired its own
   `projects/.../*.jsonl`. Removing those settings restored `claude.ai`
   status. This is not a live subscription test. The [settings reference](https://code.claude.com/docs/en/settings)
   locates trust alongside MCP and account information; the probe did not
   exercise an interactive trust prompt. Project and managed files don't move.
4. **Inside a Pi shell.** Invoke Pi's `createLocalBashOperations().exec`
   with a synthetic PATH containing the CLIs, empty home and three directory
   variables. From the child, compare only the synthetic account claim from
   Pi's bearer, Claude `auth status` organization, and `codex login status`
   masked suffix (file-backed synthetic API keys). In order
   `PI_CODING_AGENT_DIR / CLAUDE_CONFIG_DIR / CODEX_HOME`:

   | Parent directories | Child `pi` | Child `claude` | Child `codex` |
   | --- | --- | --- | --- |
   | A / A / A | A | A | A |
   | B / B / A | B | B | **A** |
   | B / B / B | B | B | B |

   Ordinary descendants inherit the paths. The two Codex clients do not
   share a login; even matching directory labels here mean separate stores.
   [Standalone Codex authentication](https://developers.openai.com/codex/auth/)
   can also use an OS credential store. Don't copy Pi OAuth into it. Keep
   standalone Codex unconfigured in a bound shell unless separately supported.
5. **Proxy keys.** Load `runtime/core/model-keys-loader.mjs` with undici
   8.12.4, `OH_IRON_RUN_DIR` pointing at a stub CONNECT listener and test CA
   file, and an ordinary fetch stub returning 200. Two synthetic `ohp_`
   bearer values sent to the OpenAI API host each reached the listener;
   refusal produced 424, no direct retry. An ordinary bearer took the direct
   stub. This tested routing, not TLS substitution. `internal/ironproxy/ironproxy_linux.go`
   and its render tests show the decisive limitation: a person's token and
   service select their own key **or the site's**. Two Pi directories with
   the same token buy no separation. Different provider IDs can even share
   host/header (Qwen's regional exclusive groups). Exact slots need distinct
   token routing, exact deletion/revocation, slot-aware migration and no
   own-to-site substitution. Never route subscription OAuth through iron.

## What would have to change

- **Pi.** `dist/config.js` and `cli/args.js`: `--agent-dir` overrides the
  environment and moves settings, models, resources and default sessions too;
  `--session-dir` can move history independently. Project resources and
  home-level discovery are not a sandbox. `core/auth-storage.js` indexes one
  credential per provider. Two aliases would also need provider registration,
  OAuth, catalog, policy and usage changes. `core/agent-session-services.js`
  constructs the auth path from the agent directory, even though
  `core/model-runtime.js` accepts `authPath` or `credentials`. Use the latter
  seam in pinned Pi; cover reload, migrations and auth subcommands too. A
  bound runtime must not fall through to `--api-key`, `models.json`, commands,
  env, cloud credentials, virtual models or extension-supplied headers (Pi
  `docs/models.md`). A stock nested Pi gets the selected directory, **not**
  the common settings patch. Don't mix incompatible writers on one lock.
- **Bridge.** `src/cc-child.ts` inherits the parent's config directory and
  rejects provider overrides of session paths. `src/session-store.ts` maps
  Pi IDs under the *Pi* agent directory; `src/index.ts` and
  `session-transcript.ts` use the *Claude* directory for transcript import
  and resume. The provider query asks for user settings, normally strict MCP,
  not all the settings a direct CLI might load. Neither excludes every
  credential override. Switch both roots together; never import old history
  on a missing mapping. No supported Claude subscription-file-only selector
  found. A bearer override isn't native login, locking and renewal.
- **Habitat.** In `internal/daemon/`, `pi_rpc_linux.go` runs pinned Pi with
  verified HOME and a native session file or ID; multiplayer already has a
  special directory and policy. `pi_credentials_helper.mjs` selects a fixed
  home path; `pi_device_helper.mjs` and `pi_google_login_helper.mjs` use Pi's
  runtime, not the Codex or Gemini CLI. `claude_login_linux.go` runs native
  `auth login --claudeai` and status with home-specific validation. Change
  these, the path ownership/no-link checks, `pi_models_helper.mjs`, refusal
  timestamps (`ai_refusal_linux.go`) and usage probes together. Today e.g.
  `subscription_usage_linux.go` has a Claude flight/cache and credential
  stamp, not one per sign-in. Never clear A's refusal or display B's last
  quota after repairing A. Keep private directories 0700 and files 0600.
- **Taskfleet.** Read v0.36.0 [resolver](https://github.com/Open-Habitat/taskfleet/blob/v0.36.0/docs/MODEL-RESOLVER.md),
  [structured profiles](https://github.com/Open-Habitat/taskfleet/blob/v0.36.0/docs/STRUCTURED-PI.md),
  `crates/taskfleet/src/run/{model_resolver,spawn}.rs` and Habitat's
  `worker_model{,_claude}_linux.go`. A profile selects executable, harness,
  arguments and transport. Model flags beat compatible workspace fallback,
  then workspace and native defaults; this is not credential selection.
  The v1 response replaces argv, not environment. An explicit child inherits
  the resolver, not a durable payer. For Claude the private handoff aligns
  `CLAUDE_CONFIG_DIR` and `ANTHROPIC_BASE_URL` at launch, but resume captures
  the caller's values and retry the supervisor's. For Pi the exact native
  default can be normalized; Habitat refuses a nonempty override. Structured
  Pi can specify `--agent-dir` but this doesn't make a profile a trusted
  binding. Include trust directory, recorded session, one-round overrides,
  child and fan-out edges in the new check. Don't rely on a PATH wrapper:
  the person's binaries can precede the release's ([operations](../../docs/operations.md)).

## Alternatives

| Shape | What the person gets and gives up | Children and upgrades |
| --- | --- | --- |
| Whole agent homes per subscription | Simple native directories. Different settings, skill installs, trust, MCP, bridge history and discovery; the person must maintain several setups. Same UID can still read both. | Shell paths inherit; detached workers still need the checked handoff. No Pi split patch, but migrate and qualify every home and teach Habitat to find every history. |
| **Named sign-ins with common Pi resources** | One model picker and history list. Choose once per workspace. Keep sensitive state and native Claude homes apart. More integration work, not security isolation. | Same private paths through children, plus pinned Pi resource/credential split and Taskfleet changes. Requalify launch, lock, login and reload on each pin; preserve native stores and refuse incompatible versions. |
| Second Habitat account now | Separate Unix homes, files, sessions, Taskfleet state and native credentials. Requires independent admission mapped to another UID, not another passkey on the same account. Switch browser profiles or sign out; clone again, configure Git, skills, integrations and schedules again. No common search or handoff. | Ordinary workers and grandchildren already run as the selected UID, even outside the checkout. Normal release upgrade. Do not share writable checkouts, privileged access or a site payer; a common administrator and external services remain trusted. |

## Where the wrong bill or disclosure can happen

Apply these checks in both directions. **Hold** means a proposed managed
check, not a defence against arbitrary code under the same UID.

| Path | Hold or warn |
| --- | --- |
| New chat, picker, retry, queued input, restart, fork, compact, wake or existing conversation after reassignment | **Hold:** pin owner and revision through the actual request. Don't reuse an old process, branch, system memory, transcript, bridge import or unfinished tool result on a new account. Reject stale idempotent replays. |
| Handoff, messages to another workspace, shared conversation | **Hold:** `conversation_handoff_linux.go` currently starts in the same workspace. Require matching payer before preparing or moving context, workers and wakes there or across future targets. Refuse incompatible multiplayer/site-key routes. Manual pasting is outside control. |
| Schedule creation, manual run, continuation, memory, borrowed model and restore | **Hold:** `schedule_model`, `schedule_continue` and `schedule_fallback` can select dynamically or retry in the same chat. Check both choices, before each attempt and restoration, not just at save. No fallback on account failure. |
| Recap, title, icon, future side answer | **Hold:** `recap-extension.mjs` and `background-model.mjs` allow a separate preference and even another provider when automatic ranking lacks one. Filter before ranking and at each try. Agent-set titles stay on the turn; check any separate helper too. Skip without a target. Keep side answers withheld until the shared-store work is proven. |
| Worker, grandchild, review profile, retry, resident or in-place follow-up | **Hold** supported launches via the extended resolver; check follow-ups separately because they don't launch. Refuse unsupported transports, detached unbound runs or target disagreement. A review tool invoked as an arbitrary shell command is **warn** only. |
| Worktree outside the workspace, nested repo, symlink, rename, copy or new clone | **Hold** managed launches with verified target; `workerWorkspace` already looks up Git common dir for defaults, not every explicit model. No remote-URL guesses. **Warn** for `cd`, reading other paths, manual copies or running in another shell. |
| Prompt cache, connection reuse, native histories, debug traces, usage and model catalogs | **Hold** local reuse by partitioning by sign-in, session and revision, fresh IDs and no cross-import. Don't send shared instructions containing customer data. **Warn:** provider retention/cache boundaries and file reads by same-user programs are outside Habitat. |
| Shell `pi`, `claude`, `codex`, plugins, MCP, search, agent scripts and independent terminal Pi | **Guide** with inherited directories and a workspace shell. **Warn** for separate installs, explicit home/flags, key helpers, direct HTTP, tool-specific credentials, old shells and independent terminals. A separate terminal keeps its own defaults as agreed in `workspace-default-models`; no global shell rewrite. |
| Logout, expiry, changed organization, proxy reload, personal key removal, provider overage | **Hold** identity changes or visible refusals, even during refresh. **Warn** about provider-side credit purchases: disable overage at source for a hard limit. |

## Provider evidence

Official pages checked **2026-12-28**; dates below distinguish document dates
from this access date. This is not legal advice. Check the customer's order,
region, data rules and offboarding. Technical success is not permission.

- **OpenAI.** [Individual terms](https://openai.com/policies/terms-of-use/)
  (2026-01-01; regional terms differ) forbid handing over an account and
  bypassing limits. [Services Agreement](https://openai.com/policies/services-agreement/)
  (updated 2025-12-01), §§3 and 17, expressly includes authorized consultants,
  one end user per account; no shared logins, third-party key transfer or
  limit evasion. [Separate work and personal accounts](https://help.openai.com/en/articles/20001068-using-multiple-chatgpt-accounts-on-web-and-mobile)
  are supported, not combined allowances. [Plan use](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)
  requires more than identity; check workspace permissions and credits.
  [Developer guidance](https://developers.openai.com/siwc/token-sharing-open-source)
  discusses self-hosted VMs and asks remotely hosted apps to request access.
  Pi's pinned device login is not evidence that a hosted multi-user service
  has that approval. Confirm the deployment and unattended use before rollout.
- **Anthropic.** [Consumer terms](https://www.anthropic.com/legal/consumer-terms)
  §§2–3 prohibit sharing and restrict automation. [Account help](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account)
  supports personal plus Team/Enterprise on one email, not quota pooling;
  third-party usage can draw credits. [Commercial terms](https://www.anthropic.com/legal/commercial-terms)
  cover customer users. Confirm the contractor's own seat and order.
  [Claude Code hosting conditions](https://code.claude.com/docs/en/legal-and-compliance)
  distinguish hosting the unmodified binary with its own sign-in, all auth
  methods intact and direct billing from intermediating credentials or routing
  consumer requests for others. Don't assume the Pi bridge, SDK, usage probe
  or scheduled agents qualify. Ask Anthropic explicitly; otherwise use an
  approved commercial API arrangement, not a silent fallback.
- **Google.** [AI Studio pilot](https://aistudio.google.com/docs/google-ai-plan-in-other-apps)
  lists Pi through **2027-01-09**. [Google One](https://support.google.com/googleone/answer/16286513?hl=en)
  excludes organization-managed accounts and limits access to the personal
  Ultra plan manager. Not a customer's transferable seat. No basis here for
  combining plans. Check the pilot's [unpaid data terms](https://ai.google.dev/gemini-api/terms)
  and regional exceptions before sending code; prefer a separately authorized
  paid project for confidential work.
- **Other subscription keys.** [GLM Team](https://docs.z.ai/devpack/teamplan)
  permits an individual plan plus seats on different teams, one seat per team,
  separate team key and optional overage; [usage policy](https://docs.z.ai/devpack/usage-policy)
  limits tools and prohibits sharing. [Qwen FAQ](https://www.alibabacloud.com/help/en/model-studio/token-plan-faq)
  (2026-12-25) permits Personal plus Team with independent keys and quotas;
  [each seat is individual](https://www.alibabacloud.com/help/en/model-studio/token-plan-team-overview).
  Habitat's current regional exclusivity is stricter. [Kimi Code](https://www.kimi.com/code/docs/en/kimi-code/community-guidelines.html)
  permits personal interactive use across tools, not shared access or batch
  automation. Keep Kimi and Qwen chat-only under ADR 0046. [MiniMax](https://platform.minimax.io/protocol/paid-agreement)
  restricts transfers of credits even between one's own accounts. Confirm
  contractor eligibility, multiple subscriptions, exact client and regional
  terms where not expressly covered; don't infer permission from a key format.
- **API-only routes are not subscriptions.** [DeepSeek Open Platform](https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html)
  §2.2 prohibits sharing the API key. [xAI's console](https://console.x.ai/home)
  separates team roles and API keys. For these and Moonshot require documented
  customer authorization for the actual integration; no conclusion here about
  permission to share consumer plans or transfer keys.

## Research recommendations before the choice

1. **Is mistake prevention enough in one account?** Yes for managed launches,
   with an explicit limit on shell coverage. Recommend separate Unix accounts
   today where the customer requires enforcement.
2. **May switching payer carry history or fall back?** No. Give up continuity
   rather than send old context to a new principal. Show affected work before
   changing the assignment. Offer no emergency account switch on quota errors.
3. **Is common Claude state worth a fork?** No. Share ordinary Pi resources,
   accept separate Claude state and gate each provider on permission and proof
   of identity. Start with ChatGPT if cleared; do not make a proxy key look
   like a second subscription.

## Checks and limits

The 21 bridge transcript, background model and recap settings Node tests
passed. Seven focused Go cases passed with the repository's pinned Python:
iron route selection and Qwen exclusivity, worker model resolution, native
defaults and Claude gateway, schedule fallback validation and a refused first
turn. These test today's behaviour, not the proposed Taskfleet protocol. No
live worker tree or real iron service was started. `scripts/test-web-fast.sh`
passed with `OH_WEB_WORKERS=2` (3,170 tests); the default run missed a stored
scroll offset in one unrelated test, filed as @read-only-return-offset-check.

## Prototyyppi 1 · Kenen tilaus?

[Kierroksen muistiinpanot ja videon ohjaus](../../design-system/prototypes/rounds/2026-12-28-subscriptions-1/NOTES.md). Akseli on se, missä valinta tehdään ja mistä maksajan tunnistaa. **Työtila** tuo asetuksen mallin viereen ja nimen keskustelun yläpalkkiin. **Tilaus** ryhmittelee työtilat Asetukset → Tekoäly -sivulla ja näyttää jäljellä olevan käytön viestin vieressä. **Kysymys** käy työtilat läpi yksitellen ja näyttää tilauksen mallivalitsimessa.

Suositus on **Tilaus**: molemmista listoista voi tarkistaa, että asiakkaalla on juuri kaksi työtilaa eikä omaa työtä. Valittavana ovat jaon paikka, käyttömäärän näkyvyys arjessa ja se, riittääkö saman tilin tarjoama suoja erehdyksiltä. Prototyyppi näyttää tavoitetilan, jossa käyttäjä ja maksava organisaatio on varmennettu, työtila on valittu ja pysäytettävät työt, työntekijät sekä tilauskohtainen käyttö näkyvät. Se ei kokeile oikeita tunnuksia eikä osoita palvelun lupaa tai eristystä.

`build-round.mjs` ja `check-round.mjs` (76 kuvaa), kierroksen `check-view.mjs` (390, 760, 900 ja 1280 px, molemmat teemat, vähennetty liike, Habitatin näkymän sisältörajoitukset) ja `OH_WEB_WORKERS=2 scripts/test-web-fast.sh` (3 204 testiä) läpäisty. Valitut synteettiset kuvat ovat gitin ulkopuolella tarkistuskoneen hakemistossa `/var/tmp/agent-keep/subscriptions-1/`. Toteutuksen hyväksymisehtoja ei vielä ole todennettu.

## Delivery slices · 2026-12-29

One experiment, off by default. Each step adds a browser-to-service path and keeps later ones refused in the daemon, not merely hidden. The tracker items are unlaned for the conductor to schedule in this order:

1. @workspace-subscriptions-chat — verified ChatGPT through Pi, side-by-side assignment and plain owner chat; the child issue contains the proposed v1 contract. No other AI sender on an enrolled Habitat account. Unknown usage until a scoped probe exists.
2. @workspace-subscriptions-helpers — per-sign-in usage, then bound recaps and automatic titles.
3. @workspace-subscriptions-schedules — fresh, explicitly approved daemon schedules, no worker delegation.
4. @workspace-subscriptions-workers — checked Taskfleet Pi launch and supported descendant/resume paths. Block on the external contract below.

An unassigned clone stays blocked in every slice. No link by repository URL. Side answers stay refused on enrolled accounts even if the parallel repair turns them back on for ordinary accounts. The baseline for preparation is `f87813906` (pinned Pi 1.11.0 and Taskfleet 0.36.0); the overlapping side-answer issue remains separate. These are implementation tickets, not completed tasks.

## Taskfleet proposal · to file in Taskfleet

**Give a managed run a checked launch binding that survives its worker tree.** Today the pinned [v1 model resolver](https://github.com/Open-Habitat/taskfleet/blob/v0.36.0/docs/MODEL-RESOLVER.md) selects model arguments, not an authoritative payer or process environment. A profile, `--agent-dir`, the parent working directory and inherited tmux environment are not proof that the same sign-in will pay.

- Define a negotiated successor capability for Habitat-managed launches only. Persist a versioned opaque binding reference plus assignment revision with the run and its actual workspace identity; a durable parent edge carries that binding to children, including fan-out/spinoffs. No credential, provider account ID, private auth path or environment dump in state, logs, prompts, launch arguments or reports. Old and voluntary native runs outside the integration keep their present semantics; they cannot be adopted as bound.
- Ask the same-user Habitat daemon to resolve against the actual target checkout, stored parent binding, verified harness and native session provenance, not caller assertions. Return the compatible model and an opaque short-lived launch selection consumed once by the pinned runner over a private local channel. Require a live admission at actual use as well: successful resolve must not let a later retry skip the current revision fence. No mutation of tmux-global environment and no reliance on a PATH wrapper. Only the daemon/pinned runner opens the selected credentials.
- Check before assembling or delivering work on create, child/grandchild, fan-out, retry, detached and resident follow-up, and resume (including already-running sessions that bypass spawn). Refuse missing capability or binding, override, unsupported transport, unknown target, incompatible session or stale revision. Provide enumerable managed descendants and a stop/drain result so reassignment can fail closed when any consumer cannot be accounted for. Carry the recorded payer reference into outcomes, not a new inference about who paid.
- Acceptance: two synthetic providers, A and B, with same remote URLs and a linked worktree outside the workspace. Test approved and disallowed launches on structured Pi, detached panes, child/descendants, retries, resident rounds, stale resume, mismatch/profile override, resolver/version failure and reassignment with an in-flight child. Inspect actual dispatched requests: zero wrong destinations or default starts, including preparatory/review steps; no private launch selection persisted. Habitat's worker slice waits for a released pin and an end-to-end joint test. This proposal is for the conductor to file, not a Taskfleet change here.

## What the real sign-in must prove

**Public provider evidence, checked 2026-12-29.** OpenAI [supports separate personal and work accounts on its own web and mobile surfaces](https://help.openai.com/en/articles/20001068-using-multiple-chatgpt-accounts-on-web-and-mobile); it keeps subscriptions separate and Enterprise can restrict switching. The regional [individual terms](https://openai.com/policies/terms-of-use/) prohibit account sharing. The [Services Agreement](https://openai.com/policies/services-agreement/), §§3 and 17, allows an authorized consultant to be an End User, with one person per login, not shared credentials or configuring around usage limits. The organization must authorize the individual's seat and the intended data/use. [Using the plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites) separates plan permission from identity, with Business administrator and credit controls. [OpenAI's documented open-source sign-in](https://developers.openai.com/siwc/token-sharing-open-source) binds its issued client registration to a person and selected workspace and asks paid or remotely hosted apps to use its interest form. Its [account and session guide](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions) explicitly calls for distinct registrations and credentials, even when emails match, and serialized refresh. Its [token reference](https://developers.openai.com/siwc/token-sharing-open-source/token-reference) treats authentication metadata as opaque. None of that documents a readable organization name or proves that **Pi's pinned device flow** has equivalent billing identity, accepted hosting, or the same entitlement. Don't substitute a decoded claim, email, nickname or HTTP 200 for that proof. Seek provider confirmation for the actual deployment and for unattended use separately.

**Claude, not a delivery assumption.** [Claude account help](https://support.claude.com/en/articles/13566435-find-and-join-a-team-or-enterprise-organization) describes keeping personal and organization accounts on the same email, subject to the organization's account policy. That is not shared allowance or permission to share one person's credentials. [Consumer terms](https://www.anthropic.com/legal/consumer-terms), [commercial terms](https://www.anthropic.com/legal/commercial-terms), and [Claude Code hosting conditions](https://code.claude.com/docs/en/legal-and-compliance) distinguish native sign-in to the unmodified binary from a platform mediating consumer credentials. Separate native directories in a fixture show neither entitlement nor permission for Habitat's Pi bridge, usage probe or automation. Leave Claude out; revisit only with provider clearance and native proof for exactly that route.

**Maintainer's steps once a candidate exists (not run here):**

1. Obtain approval for the actual host, Pi client/flow, account plans and test data; use a disposable Habitat account and two empty test repos. In the provider UI verify your own personal plan and an individually issued seat in the approved test organization. Keep them separate. Stop if that deployment or seat cannot use the route; get separate approval before testing any unattended slice.
2. In Habitat enable the experiment, open **Settings → AI → Subscriptions**, and sign into each in turn. Before assigning, compare the account and paying workspace indicated by the provider for each registration with its own UI/admin record, including whether the provider gives a usable organization name or only a stable ID. Try the wrong organization in reconnect. Expect distinct verified payer identities, no overwrite and no assignments before review. No authoritative payer mapping or ability to select it reliably means **do not enable** the route; a missing name alone is not fatal if the confirmed provider ID is shown.
3. Assign one test repo to each and confirm. Open fresh chats and send harmless distinct text A, B, A at recorded times. Expect the composer labels to follow the assignments. In the provider's personal usage view and with an authorized admin in the organization's usage view (or provider-confirmed attribution), match actual usage to the expected payer and see no charge/usage on the other for each turn. Record privately what fields and granularity exist and whether credits can be used after the included limit. If evidence is too coarse to attribute the requests, mark payer proof incomplete; no confidential traffic. Usage readout may stay unknown, never inferred from success.
4. Leave B untouched. Wait until A is eligible for actual renewal and send again in A (do not hand-edit a real token). Using token-free test diagnostics verify that the real refresh occurred, that only A's credential generation changed, and that B did not refresh or require login as a side effect. Restart Habitat, send in B and then A using the stored sign-ins, and verify both still bill to their original payer. Repeat with B renewed alone. Expect no duplicate writer or store switch. This verifies provider behavior as well as local persistence; fixture rotation alone cannot.
5. With permission, revoke only the test organization's session or remove the test seat; then try a harmless A/B turn in each test repo. Expect refusal and a retained draft on the revoked side, ordinary success on the unaffected one, and no retry under the other payer. Reconnect exactly the original entitlement and send explicitly; if available, test a real provider quota refusal under a small approved test limit. Confirm cancellation, repair and disconnect did not revoke the other sign-in. Capture only pass/fail and redacted field availability in the product issue; no provider IDs, tokens, screenshots or installation details.

## Independent review

Astra reviewed the four slices against the wrong-account boundary. It found no concrete route permitted by the design. Local review checked dispatch and reassignment, helper input provenance, schedule restoration and Taskfleet follow-ups; the slice text now also explicitly refuses stale drafts/attachments, duplicate refresh writers and stock subprocesses in a bound worker. This is a review of a plan, not validation of an implementation or of the provider. Real payer verification, proof that all managed work can be drained, and safe rollback remain gates.

## Changelog

None for this run: accepted decision and implementation proposals only.
