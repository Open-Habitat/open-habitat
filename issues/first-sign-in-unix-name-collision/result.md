# First sign-in Unix name collision: investigation

This is an analysis only. No product code was changed, and the decision is the
maintainer's. Code references are to `main` at the time of writing.

## 1. How it works today

### From a GitHub identity to a Unix name

1. The gateway exchanges the OAuth code and gets the numeric ID and the login
   from GitHub. It then sends `ensure` to the broker with `ID` and
   `Candidate: login` (`internal/gateway/auth.go:809`). The gateway never
   chooses the name itself.
2. In the broker (`Writer.handleLocked`, `internal/provision/writer_linux.go`),
   admission is checked first: operator `ids`, the runtime source, teams, or
   `admission: any`. A person who is not admitted gets `denied` and never
   reaches naming. A subject that already has a binding gets that binding back
   by ID, so a later GitHub rename changes nothing.
3. For a new subject the candidate name is built at `writer_linux.go:733-756`:
   - the name is `lower(login)`. If that is not a valid Unix name
     (`username()`: `[a-z][a-z0-9_-]{0,31}`), it falls back to `gh<numeric id>`.
     So an ID-derived fallback already exists today, for logins that start with
     a digit or are longer than 32 bytes;
   - if the subject's operator admission entry has an `alternate`, that
     alternate replaces the name;
   - the name is refused with `name_collision` when it ends in `-secrets` (the
     secrets companion suffix, ADR 0040), when it equals another binding's name
     or its companion's name, or when it is another subject's alternate.
4. Host occupancy is checked in the UID loop (`writer_linux.go:758-806`). For
   each UID in the pool, `Executor.Available(name, uid)`
   (`internal/provision/executor_linux.go:285`) calls `getent` for passwd and
   group by name and by UID. It also refuses an existing `/home/<name>`,
   `/etc/open-habitat/daemon-<name>.json`, `/run/open-habitat/users/<name>`,
   the person's sockets and slice, and any enabled
   `open-habitat-{agent,guest,daemon}@<name>` unit. If the name is taken, no UID
   succeeds, the loop runs out (`uid == 0`), the broker logs `broker_guard`
   with `reason=no_available_binding` (`internal/provision/broker_linux.go:146`),
   and it returns `name_collision`.

The SSH administrator's account is caught at step 4: `getent passwd <login>`
finds it. The account is never adopted, which is correct and is what ADR 0004
required ("an existing account is never silently adopted").

### What the person sees

The gateway logs `oauth_callback outcome=rejected reason=broker_denied
broker_operation=ensure broker_reason=name_collision`
(`auth.go:818`, `brokerEvent`). It then redirects the browser to
`/workspaces?auth_error=identity_mapping_denied` (`auth.go:825`,
`callbackFailure`). `LoginErrorNotice` (`web/src/components/LoginCard.tsx:68`)
maps that code to `deniedTitle/deniedDetail` (`web/src/text/signIn.ts`):
"Your account may not have access to this server. Ask the server's
administrator to allow it…". The same text is shown for **every** broker
refusal of `ensure`: `denied`, `name_collision`, `drift`, `invalid_reply`, and
also `transport` and `state_unavailable`, which are temporary outages. Only
`denied` matches the text. For a collision the text points at the allowlist,
which was already correct; for an outage it tells the person they lack access
when they should simply try again.

### What the operator sees

- **Journal:** the gateway line above, and the broker's
  `broker_guard reason=no_available_binding`. That reason does not say "name
  taken". The same guard and `name_collision` are also produced when the UID
  pool is genuinely full, so the operator cannot tell the two cases apart.
  Neither line names the account. That is deliberate (no candidate or name in
  logs), but it leaves the operator to work out which name collided.
- **`host check` / `host plan`:** they show nothing. The site declares only
  numeric IDs, so setup and check never learn a login and cannot compare it
  with `/etc/passwd`. `host check` passing, as the reporter saw, is expected.
- **Settings › access (browser administrator):** the person is admitted but has
  no binding. Nothing shows that their first sign-in failed, or why.
- **`docs/operations.md`:** the collision is not described anywhere, and there
  is no next step to follow.

### Is there a supported override already?

**No. There is a designed one that was never connected, and it was later
disabled by accident.**

- ADR 0004 (`docs/decisions/adr-0004-first-login-user-provisioning.md`, now in
  history) decided: "Name collisions still refuse rather than adopting an
  existing account; an operator alternate can resolve one", and "An occupied
  or unsafe name requires an operator-approved alternative". At the time,
  the external deployment tooling owned "authorized IDs and alternate names
  in allowlist mode" and wrote the broker's `allowlist.json` directly.
- The broker still honours it. `allowed.Alternate`
  (`internal/provision/state_linux.go:21`) is validated (a valid Unix name, and
  unique among alternates), and `TestAlternateAndNoNewUID` and the
  `alternate` case in `writer_linux_test.go` cover it.
- Since the product took over publishing admission (`host apply` from
  `site.json`), there has been no path that writes an alternate.
  `site.json`'s `identities.admission` is a list of IDs. Publication rebuilds
  `ids` as bare `{id}` entries (`internal/provision/installation_linux.go:229,305`,
  `installation_complete_linux.go:58`), which would also drop a hand-added
  alternate on the next apply. Reading installation state treats any
  alternate as invalid broker state (`installation_linux.go:124`), so a hand
  edit would also make `host check`/`apply` refuse the broker state.

Today's honest answer to the reporter is therefore that the only way forward
is outside the product. They can rename or remove the SSH account (often not
acceptable), or use a different GitHub account. A hand edit of the broker
state is not a way forward, because the product would reject it.

### Reproduction

Existing tests already cover each step of the refusal path. Synthetic, run on
this branch with `./scripts/test-focused.sh --area go`. Logs are in
`/var/tmp/agent-keep/first-sign-in-unix-name-collision/`:

- `internal/provision`: `TestWriterPreReservationGuardDiagnostic/host_occupied`.
  A host account named `carol` exists, and `ensure` for admitted ID 42 with
  candidate `carol` returns `name_collision` with the guard
  `no_available_binding` and no pending state. Package result: `ok`.
- `internal/gateway`: `TestBrokerCallbackClassification/ensure/collision`.
  A broker `name_collision` gives HTTP 403 and the journal line
  `reason=broker_denied broker_reason=name_collision`. The browser variant goes
  through `callbackFailure` to `auth_error=identity_mapping_denied`. Package
  result: `ok`.
- Browser: `LoginErrorNotice` maps `identity_mapping_denied` to `deniedDetail`
  (code reading; no test pins the collision case specifically).

A real host run (an Ubuntu VM where the operator's SSH account is named like
the admitted GitHub login) was not needed: every step is deterministic code.

### Related observations

- **Collisions also happen between Habitat people.** Person A signs in as
  `bob`, later renames on GitHub, and GitHub frees `bob`. Person B then takes
  the login `bob` and is refused for the same reason. Binding by ID stops any
  takeover, but B has no way forward either.
- **Wasted work while holding the lock.** When the name is occupied, the UID
  loop still probes every unused UID in the pool: up to 4096 rounds of
  `getent passwd <name>`, under the broker's global lock, before it reports
  the collision. A name-only vacancy probe before the loop would answer at
  once and give the precise guard.
- **No reserved names.** A login equal to a name that the system does not use
  *yet* (for example a service account that a package would create later)
  becomes a Habitat account. This is not this issue, and Debian's `adduser
  --system` refuses rather than adopts an existing non-system user, so the
  effect is most likely a failing package install. It is noted only because
  option (d) would remove it.

## 2. Options

Rules that hold for every option: an existing account is never reused or
adopted, the broker alone decides the name and checks vacancy, and a binding is
by numeric ID and never renamed. None of the options changes which component
holds which authority, except where noted under (b′).

### (a) A correct refusal and an operator next step only

- **Person:** a new callback code (for example `account_name_unavailable`)
  from the gateway when the broker answers `name_collision`. Its text: "You
  have access, but the server could not create your account automatically.
  The administrator needs to choose an account name for you." This does not
  say that a local account exists. In practice it does reveal that something
  occupies the name, but only to an already admitted person and only about
  their own login, which is acceptable. Separately, `transport` and
  `state_unavailable` should get the existing "try again" text instead of
  "you may not have access". `membership_unavailable` already set the pattern
  for this.
- **Operator:** split the broker's guard. `name_occupied` would cover host
  occupancy (found by a name-only probe before the UID loop),
  `name_reserved_suffix` a `-secrets` login, and `no_available_binding` would
  stay for a full pool, which should arguably get its own failure instead of
  `name_collision`. Also add a section to `docs/operations.md` named after the
  journal line, saying what it means and what to do.
- **Next step without (b):** the only documented step is "rename or remove
  the colliding account, or have the person use another GitHub account". That
  is weak, so (a) alone helps the person but leaves the operator without a
  good answer.
- **Boundary, upgrades, renames, companions, homes, quotas, visible name,
  setup:** nothing changes.
- **Size:** small. Gateway `auth.go` (one branch), `LoginCard.tsx` and
  `signIn.ts` (fi/en/en-GB), the gateway callback test, the LoginCard unit
  test and one browser spec for the notice. The broker guard split is in
  `writer_linux.go`/`broker_linux.go` with a test. Plus one operations section.
  No contract schema change is needed, because callback codes are not in
  `contracts/v1` (only the scenario text names `identity_mapping_denied`).

### (b) Operator-chosen Unix name per identity: restore ADR 0004's alternate

- **Mechanism:** `site.json` gains, for example,
  `identities.account_names: {"<numeric id>": "<unix name>"}`. `host apply`
  publishes it as the broker's existing `alternate` in `ids`. The broker
  already prefers the alternate, validates it, refuses one that collides with
  another binding or alternate, and runs the same host-vacancy checks, so an
  existing account still cannot be adopted.
- **Who may set it:** root, through the site declaration, as ADR 0004 assigned
  it ("Fleetrepo owns … alternate names"). This is the same authority that
  owns admission, so no authority moves.
- **Validation (site):** the name is a valid `username()`, has no `-secrets`
  suffix, is unique across the map, belongs to a subject listed in
  `identities.admission` (see the decision below), and its companion name fits
  in 32 bytes, or the person simply gets no companion, as with long names
  today. `host check` can add a warning that the declared name is occupied on
  the host now, because `getent` is local and cheap, and a note when a bound
  subject's declared name differs from its binding. That case is "ignored:
  already bound as X", because bindings are never renamed.
- **Collisions:** two declarations of one name are refused at site validation.
  A declared name that is occupied on the host still gives `name_collision`
  at sign-in, and now the operator knows the fix.
- **Upgrades / existing installations:** for an installation with no
  declarations nothing changes, because the `allowlist.json` bytes stay
  identical. The upgrade's broker-preservation proof digests admission byte
  for byte; that holds because apply, not the upgrade, publishes declarations.
  `InstallationState` has to stop treating an alternate as invalid and compare
  it with the declaration instead. The broker's validator already accepts it.
- **Renames on GitHub:** the declaration is keyed by numeric ID, so a rename
  does nothing, just like the binding.
- **Companion:** it becomes `<alternate>-secrets` automatically
  (`companionName`).
- **Home / quota:** `/home/<alternate>`, with the quota per UID as today.
- **Visible name:** the Unix name appears in the administrator's access and
  storage lists, in view-address listings (`username`), in SSH logins under
  `login_shell`, and in paths. The person's profile name and avatar come from
  GitHub and do not change.
- **Setup:** the guided install (operations.md) knows the installer's GitHub
  login, because the installer types it to find the ID. It can check `getent
  passwd <login>` and propose a declaration before the first sign-in. This is
  the common case: the installer is the first person to sign in, and their SSH
  account is often named like their GitHub login. One paragraph in
  operations.md covers it.
- **Size:** medium-small. `internal/host/site.go` with its schema
  (`site/schema.json`) and tests, publication in `installation_linux.go` and
  `installation_complete_linux.go`, the `InstallationState` read and
  comparison, the `host check` warnings, and operations.md. The broker naming
  logic does not change.
- **(b′) Browser Settings variant:** a browser administrator would set the
  name through a new broker operation. That gives a non-root administrator a
  say over Unix account names, which is a new authority at the gateway–broker
  boundary and an architecture change under `internal/AGENTS.md`. It also
  needs a contract change and UI. Not recommended now. If it is ever wanted,
  it goes through an issue first.

### (c) Automatic allocation when the login is taken (`gh<id>` or a suffix)

- **Mechanism:** when the candidate is occupied (host, binding or alternate),
  fall back to `gh<id>`. The precedent for invalid logins already exists. The
  fallback must pass the same vacancy checks, and if `gh<id>` is itself
  occupied the result is still `name_collision`. A suffix (`bob2`) is worse: it
  is order-dependent, and it can look like a different person's name.
- **Boundary:** safe, because nothing is adopted, but the name now depends on
  host state at the moment of first sign-in. If the same person signs in
  before or after the SSH account is created, they end up with different
  names, and a name chosen once is never renamed.
- **Visible name:** `gh583231` for good, in admin lists, view-address listings,
  SSH logins and `/home`. The person never chose it and the operator never saw
  it. The collision may also mean the operator wanted something else, for
  example "this is me, I expected my existing account". Auto-allocation hides
  that and makes a silent, permanent decision.
- **Upgrades:** only new bindings are affected, and nothing migrates.
- **Size:** small in the broker (`writer_linux.go`), plus making sure the
  person's first page tells them their account name.
- **Assessment:** it is useful as a fallback after (b) exists, not instead of
  it.

### (d) Per-site account-name prefix (for example `oh-`)

- **Mechanism:** every new Habitat account is named `<prefix><login>`.
- **Gains:** Habitat accounts can never collide with administrator or system
  accounts, present or future, and they are recognisable in `/etc/passwd`.
- **Costs:** the 32-byte limit makes the `gh<id>` fallback, and a missing
  companion (`<name>-secrets` > 32), far more common: a 3-byte prefix plus
  `-secrets` leaves 21 bytes for the login, and GitHub allows 39. Every
  person's visible and SSH name changes. On an existing installation the
  prefix could only apply to new bindings, which gives mixed naming forever,
  so it would have to be a choice fixed at install time, like the storage
  mode. It also does nothing for the Habitat-to-Habitat rename collision.
- **Size:** medium, and a product-wide naming change. Not justified by this
  report.

### Other things the code suggests

- A **reserved-name denylist** (`root`, `admin`, `ubuntu`, common service
  accounts). It covers names that do not exist *yet* but are only a partial
  guard, and it is a list that has to be maintained. Low value.
- **Showing a failed first sign-in on the access page:** "admitted, account
  not created: name unavailable". This needs the broker or gateway to remember
  the failure, which is a small new piece of state, so it is not proposed
  unless (a)'s journal and docs prove insufficient.

## 3. How comparable self-hosted products handle it

- **JupyterHub** (`LocalAuthenticator`): `create_system_users` creates a
  system user only "if they do not exist already". An existing system user of
  the normalized name is **used**, which is adoption, the opposite of our
  rule. `Authenticator.username_map` is an operator-written map from
  authenticator names to local names, the same shape as (b).
  ([docs](https://jupyterhub.readthedocs.io/en/stable/tutorial/getting-started/authenticators-users-basics.html))
- **Gitea / Forgejo:** `[oauth2_client] USERNAME = nickname|email|userid` picks
  the source of the local name (`userid` is the ID-derived choice, as in (c)
  and (d)). Auto-registration only works when the name is free; otherwise the
  user is sent to `/user/link_account` to link or register a different name.
  `ACCOUNT_LINKING=auto` links to an existing account, which is adoption, and
  operators disable it when e-mail is not trustworthy.
  ([forum](https://forum.gitea.com/t/oidc-microsoft-entra-id-login-always-redirects-to-user-link-account-instead-of-auto-registering-users/12058),
  [source](https://git.fb1.uni-bremen.de/davrot/forgejo_backup/src/commit/6ebd833780c97da7b065ad9d3b49d70d7dcdbbd4/modules/setting/oauth2_client.go))
- **Coder:** takes the username from a claim (`CODER_OIDC_USERNAME_FIELD`).
  Older docs say it "may also append a random word" to avoid conflicts, which
  is automatic allocation as in (c).
  ([docs](https://coder.com/docs/@v2.36.1/admin/users/oidc-auth.md))
- **Nextcloud `user_oidc`:** by default the local user ID is a hash of the
  provider and the provider's user ID, so collisions cannot happen. The display
  name is separate. Mapping to an existing account takes explicit attribute
  configuration.
  ([repo](https://www.github.com/nextcloud/user_oidc))

The pattern: products either adopt existing local accounts by name (JupyterHub,
Gitea auto-link), which our boundary forbids, or keep a separate opaque ID
(Nextcloud, Gitea `userid`). The ones that keep readable names give the
operator a map (JupyterHub) or let the user pick (Gitea). None of them
silently adopts *and* is multi-user-secure, which supports our refusal plus an
operator map.

## 4. Recommendation

**Recommendation: (a) now as a defect fix, then (b) as the supported way
forward. (c), (d) and (b′) are not recommended at this time.**

- **Ship first, independently: (a).** The browser text is a pure defect. It
  blames admission for `name_collision`, and for temporary outages too. The
  fix needs no decision about naming and touches no authority. The broker
  guard split (name-only probe before the UID loop, `name_occupied` versus a
  full pool) belongs in the same change, because it is what makes the journal
  line actionable, and it removes up to 4096 wasted probes per refused
  sign-in. The operations section's first version can say "until account
  names can be declared, rename the colliding account or use another GitHub
  account".
- **Then (b):** it carries out a decision already accepted in ADR 0004, using
  a broker field and checks that exist and are tested. The authority stays
  with root, who already owns admission. Existing installations are
  unaffected until they declare a name. The guided install can prevent the
  most common case (the installer's own SSH account) before it happens. After
  (b), (a)'s person-facing text and the operations section point at
  `identities.account_names`.
- (c) can be reconsidered later as an opt-in fallback, but a silent and
  permanent `gh<id>` name for a person whose login is merely taken is worse
  than one clear operator step.

## Decisions for later review

- **The scope of (b)'s map: admission-listed subjects only, or any subject.**
  The broker's alternate lives in the operator `ids` entries, so a subject
  admitted only by a team or the runtime source cannot carry one today.
  Recommended: require the subject in `identities.admission` for the first
  version, since the colliding person is usually the installer or
  administrator. A separate `names` section in the broker file would lift
  this later. The alternative now is a broker file format change. This choice
  was made because it is the smallest change and needs no new broker state.
- **The field name `identities.account_names`.** The alternative is
  `alternates`, the broker's term. `account_names` was chosen because the
  operations guide already says "account name".
- **The new callback code `account_name_unavailable`.** The alternative is to
  reuse `errorDetail`, which would lose the "you have access" message. A new
  code was chosen because the person's next step differs.
- **A full UID pool currently reports `name_collision`.** Recommended: give it
  a distinct failure in (a), because it is a capacity problem rather than a
  naming one. It is left as part of (a) instead of being filed separately.

## Checks

- `./scripts/test-focused.sh --area go --go-package ./internal/provision`: ok.
- `./scripts/test-focused.sh --area go --go-package ./internal/gateway`: ok.

# Fix: option (a)

Delivered as decided: a correct refusal, an operator journal line and next
step, and the broker's name-only probe. Nothing of (b); operator-declared
account names follow as `account-names-declared`. An existing account is
still never adopted or reused.

## What changed

- **Broker** (`internal/provision/writer_linux.go`, `executor_linux.go`):
  `HostExecutor.NameAvailable` probes the name alone (NSS user and group,
  supplementary groups, parent policy, home/config/socket paths, units)
  before the UID loop. An occupied name is answered at once with guard
  `name_occupied`; binding or alternate clashes log `name_bound`, a
  `-secrets` login `name_reserved_suffix`. The UID loop and the account
  step still run the full per-UID check, so the probe only adds a refusal.
  A full pool is now its own failure, `uids_exhausted`, with the existing
  `no_available_binding` guard. A `name_collision` reply carries the
  refused Unix name (`name`); `ParseReply` accepts it only on that failure
  and only as a valid account name.
- **Gateway** (`internal/gateway/auth.go`, `internal/cli/cli.go`):
  `BrokerCollision{Name}` wraps `name_collision` for the journal only. The
  callback maps refusals to browser codes: `account_name_unavailable`
  (403) for a taken name, `account_unavailable` (503) for a full pool or a
  missing quota default, `temporarily_unavailable` (503) for broker
  transport/state outages, administration unavailable and an unrecorded
  team observation; only a real denial keeps `identity_mapping_denied`.
  The `oauth_callback` line for a collision adds `user=<account name>` and
  `next_step=free_account_name_or_use_another_github_account`.
- **Browser** (`LoginCard.tsx`, `text/signIn.ts`): notices for each code
  in Finnish and English (US/UK identical). The name never reaches the
  browser.
- **Operations guide**: "First sign-in refused: account name taken" names
  the journal lines and the supported next steps.
- **Browser fixture**: `/fixture/broker-refusal` and typed denials.

## Checks

- `./scripts/test-focused.sh --area go --go-package ./internal/provision`,
  `./internal/gateway`, `./internal/cli`: ok. `go vet ./...`: clean.
- `./scripts/test-focused.sh --area web`: passed.
- Browser, `OH_BROWSER_WORKERS=2`: `sign-in-refusal.spec.ts` (new, fi-FI and
  en-GB; also `--repeat-each 3`), `workspace-slice-security.spec.ts`,
  `onboarding-notices.spec.ts`: 13 passed.
- Independent review (`/llm-review`, finder gpt-6-astra, verifier
  claude-fable-5-2 on the adoption / browser-leak / reply-parse boundary):
  no findings; `/assess-findings`: nothing to triage.

## Decisions for later review

- **Person-facing wording "the server's log tells the administrator what
  to do"** instead of "the administrator has been told": the product sends
  no notification, so only the journal line exists. Alternative: a
  notification to administrators, which is new state.
- **Name carried in the broker reply** rather than the gateway guessing
  `lower(login)`: only the broker knows the final name (fallback
  `gh<id>`, alternate). Alternative: log the name in the broker's own guard
  line, which by policy logs fixed literals only.
- **Full UID pool as `uids_exhausted` with `account_unavailable`**, as the
  investigation recommended; a missing quota default reuses that code.
- **Status 503 for outages** (was 403), so API callers see a retryable
  class.
- **No try-list line**: reproducing a collision on the test server needs a
  pre-existing Linux account named like a fresh admitted GitHub login.
