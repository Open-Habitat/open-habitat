# ADR 0041: Local sign-in for a server's owner: root's one-time link and passkeys

**Status:** Proposed 2026-12-03, waiting for Jari's read before
implementation. **Decider:** Jari. The product side is settled: issue
`local-sign-in`, accepted 3.12.2026 after the two prototype rounds of
`proto-local-sign-in` (direction Linkki, with devices added through synced
passkeys and the browser's own cross-device sign-in). This record is the
technical design of that stage. It extends the gateway's sign-in authority,
adds a broker admission source and a Go dependency, and amends ADR 0030's
"the browser gains no say over account names".

## Summary

- A person can be **`local:<id>`** beside `github:<numeric id>`: a random
  128-bit identifier the gateway mints, with no outside provider.
- They sign in with **passkeys** (WebAuthn), verified in the gateway with
  `github.com/go-webauthn/webauthn`: user verification required, attestation
  `none`, relying party = the site's own host. The gateway keeps public keys
  only, in its own `0600` file.
- **Root mints every way in.** `open-habitat host sign-in-link` writes a
  single-use, 30-minute grant into the broker's state and prints a link with
  the secret in its fragment. On a fresh server the link sets up the owner;
  later the same command recovers the owner's account and names it.
- **The broker turns a setup grant into an account and nothing else.** It
  creates the owner's account with the name the person chose (checked like
  every other name, never adopted), records the admission in a new broker
  source `link`, and tells the gateway the subject holds the owner role.
- **Sessions, sign-out and the session list stay as they are,** with method
  `passkey` and a reference to the passkey that made the session, so that
  revoking a passkey ends its sessions.
- An installation chooses **one sign-in source**: `gateway.sign_in: "local"`
  or `"github"` (absent means GitHub, so existing sites do not change). The
  operator guide's fresh install uses `local`.
- Invites, OIDC, linking and the owner's passkey as a fallback beside GitHub
  are not built; section 8 shows where each one attaches.

## Context

Today the person is a numeric GitHub id. The gateway runs GitHub's OAuth
flow, the broker decides admission from root's `site.json`, runtime entries
and GitHub teams, creates the Unix account at the first admitted sign-in and
publishes the binding, and the gateway issues its own session (90 days idle,
365 absolute). Every installation therefore needs a GitHub OAuth app and
every person a GitHub account. `oidc-sign-in` (accepted direction, waiting
on this stage) adds company identity providers later.

The demo the maintainer settled: installation ends with a one-time link in
the terminal; the browser that opens it asks for a Linux account name
(prefilled with the SSH user, whose collision is shown and fixed), a display
name and a passkey, and lands in Habitat as the owner. Later sign-ins are one
passkey prompt. Other devices come through synced passkeys and the browser's
own "use another device"; Habitat makes no add link or add code. Settings ›
Kirjautuminen lists the passkeys with rename and revoke; the one in use may
be revoked, which signs it out; the last one may not. Lost every passkey:
root runs one command over SSH and gets a recovery link that names the
account it recovers. No passwords.

"Nothing needlessly complex" (maintainer) shaped the choices below: no new
service, no new store beyond one gateway file and one broker record, no
migration of existing GitHub state.

## Decision

### 1. Identity: `local:<id>`

- **The id** is 128 random bits from `crypto/rand`, written as 26 characters
  of lowercase RFC 4648 base32 without padding (`[a-z2-7]{26}`). The gateway
  mints it at owner setup. It means nothing, contains nothing personal and
  never changes. It is also the passkey's WebAuthn user handle (the 16 raw
  bytes), which the specification requires to carry no personal data.
- **Subject strings.** A GitHub subject stays a bare canonical decimal
  everywhere it is today (broker state, site lists, administration state),
  so nothing existing is rewritten. A local subject is always qualified,
  `local:<id>`. On the broker wire it is `provider: "local"`, `id: <26
  chars>`; in daemon membership files and the contracts it is `local:<id>`
  beside `github:<id>`. One validator, used by every place that checks a
  subject today, accepts exactly these two forms; `oidc:<hash>` will be the
  third.
- **Who stores what.** The broker holds the binding (subject, UID, account
  name) as for GitHub people; it is the authority on whether the subject has
  an account and is admitted. The gateway holds the local identity record:
  the display name and the passkeys (section 2). Neither holds the other's
  part.
- **Site lists.** `identities.admission`, `identities.administrators`,
  `identities.account_names` and `identities.login_shell.subjects` accept
  `local:<id>` beside bare GitHub ids. The owner does not need to be listed
  (section 4), but an operator who wants the declaration in `site.json` may
  add it, and then root's source takes over as it does for designations
  today.
- **How others see them.** By the display name from the gateway's local
  identity record (not from a live session, as GitHub profile names are
  today) and initials as the avatar; never by the id. Admin lists and `host
  plan` show the account name beside it. The display name is presentation
  only, may be changed by its person in Settings (the existing profile
  route), and is never used to find or admit anyone.

### 2. Passkeys in the gateway

- **Library:** `github.com/go-webauthn/webauthn` (BSD-3-Clause; v0.18.x,
  released September 2026; descended from Duo's `duo-labs/webauthn`;
  maintained by an Authelia maintainer and used by Authelia, Gitea and
  Forgejo; tested against the FIDO conformance tools). It adds
  `fxamacker/cbor`, `go-webauthn/x`, `golang-jwt/jwt`, `google/go-tpm`,
  `go-viper/mapstructure` and `tinylib/msgp` to the module graph. A narrow
  hand-written verifier (CBOR attestation object, COSE keys, signature
  formats) was considered and rejected: that parsing is where WebAuthn bugs
  live, and the library is the mature component. This is a major dependency
  and so Jari's call.
- **Relying party.** RP ID is the host of `gateway.origin`; the accepted
  origin is exactly `gateway.origin`, nothing else (no subdomains, no editor
  or view origins). `host check` refuses local sign-in on an origin whose
  host is an IP address, which WebAuthn does not allow as an RP ID. Changing
  the site's host makes every passkey unusable; recovery (section 3) is the
  way through, and the operator guide says so.
- **Ceremonies.** Registration asks for a discoverable credential
  (`residentKey: required`), `userVerification: required`, attestation
  `none`, and algorithms ES256, EdDSA and RS256. Sign-in sends no
  `allowCredentials`, so the browser offers the person's passkeys without a
  user name, and conditional mediation (autofill) may offer them on the
  login card. Every verification requires the exact origin, the RP ID hash,
  user presence and user verification flags, the challenge, and for sign-in
  a credential the gateway knows whose recorded subject equals the returned
  user handle.
- **Challenges** are 32 random bytes, kept only in gateway memory beside the
  pending OAuth flows: single use, five minutes, bound to the purpose
  (setup, recovery, sign-in, add) and to a `__Host-` flow cookie, under the
  same pending cap and per-peer buckets as OAuth starts. A restart drops
  them, which only restarts a ceremony.
- **Storage.** `/var/lib/open-habitat-gateway/local-identities.json`, owned
  by the gateway UID, `0600`, read whole at start and replaced atomically,
  written only by the gateway, in the shape of the session store. Per local
  subject: display name, created, and its passkeys: credential id, COSE
  public key, signature counter, AAGUID, backup-eligible and backup-state
  flags, transports, the person's name for it (default from the AAGUID's
  known model, else the browser and system), created and last used. Nothing
  in it is secret: the private keys never leave the authenticators, so a
  copy of the file signs nobody in. Its integrity matters (whoever can write
  it can add a passkey), and that is the gateway's existing trust. The
  records are keyed by subject, not by source, so a later alias can attach
  passkeys to a `github:` or `oidc:` person (section 7).
- **Counters.** Synced passkeys report 0 and are accepted. When both the
  stored and the presented counter are nonzero and the presented one is not
  greater, the sign-in is refused and journalled as
  `passkey_counter_regressed`; the person signs in with another passkey or
  recovery. Otherwise the stored counter advances.
- **Backup flags** decide the list's kind line ("synkronoituu" or "vain tässä
  laitteessa"); they are presentation, never policy.

### 3. The one-time link: `open-habitat host sign-in-link`

- **Root only**, on root's host surface beside `apply` and `check`. It
  refuses unless the site's sign-in source is `local`. Without arguments it
  makes a **setup** link while no owner exists, and a **recovery** link for
  the owner's account once one does. (`--person <account>` for other local
  people comes with invites.)
- **What it writes.** One grant record in the broker's state directory,
  written as a root-local transaction under the broker's directory lock, the
  way host apply publishes admission (no new listener): kind `setup` or
  `recover`, the target binding for `recover`, SHA-256 of the secret,
  minted-at, expiry (30 minutes), and for `setup` the suggested account name
  (the invoking `SUDO_USER`, when there is one). The secret is 32 random
  bytes; only its hash is stored. A new grant replaces any unused earlier
  one, so at most one link is live and the latest command is the one that
  counts.
- **What it prints.** The link `https://<origin>/setup#<secret>` (base64url;
  the secret in the fragment reaches no proxy or access log, and the page
  posts it), its expiry as local time, and what it does: "sets up the owner
  of this server" or "recovers aino-habitat (Aino Virtanen)". The account name
  comes from the broker's binding; the display name is asked of the
  gateway's control socket and left out when the gateway does not answer.
  It warns that whoever opens the link first gets the account. `--json`
  returns the same fields. The secret never goes to the journal.
- **Single use.** Opening the page does not consume the grant: link
  previewers and mail scanners fetch links, and the fragment is not sent
  anyway. The page asks the gateway to describe the grant (kind, expiry,
  for recovery the account), which the gateway asks of the broker. The grant
  is consumed only by the broker's redemption, in the same broker
  transaction that does its effect (section 4), after the gateway has
  verified the new passkey. A redemption that fails before that transaction
  commits, such as a name taken since the check, leaves the grant usable.
- **Recovery** binds to the existing binding recorded in the grant. The
  gateway verifies the new passkey, the broker consumes the grant and
  confirms the binding is still committed and admitted, and the gateway adds
  the passkey to that subject. The page lists the old passkeys ticked for
  removal by default, with "Säilytä kaikki" one click away; removing them
  ends their sessions (section 5). Recovery never creates an account or
  changes a name.
- **Audit.** The broker journal records `sign_in_link` events: minted (kind,
  account for recovery, expiry, the invoking user), redeemed, refused
  (`expired`, `used`, `superseded`, `name_taken`) and replaced; the gateway
  journal records `passkey_registered`, `passkey_revoked` and
  `passkey_sign_in` with the bound account name and a credential fingerprint
  (first 8 hex characters of SHA-256 of its id). `host plan` shows a live
  grant (kind, expiry) and the `link` admission entries.

### 4. Owner setup and the first administrator

The setup page, in order: account name, display name, passkey.

- **Account name.** Prefilled with the grant's suggestion (the SSH user).
  The page checks each candidate through the gateway with the broker's new
  read-only `name_check` operation, which requires a live setup grant's
  secret and answers `free`, `taken` (any local user, group or home of that
  name, a binding or a companion), or `invalid`, with up to two free
  alternatives derived from the candidate (`<name>-habitat` first). The SSH
  user is always taken, so the page shows why (that account has sudo, and a
  browser agent must never get it) and offers the alternatives, as in the
  demo. The rules are the broker's existing ones: `[a-z][a-z0-9_-]{0,31}`,
  not ending in `-secrets`. An existing account is never adopted.
- **Display name.** 1–80 printable characters, stored in the gateway's
  record.
- **Creating the account.** After the passkey ceremony the gateway verifies
  the registration, writes the local identity record with the new passkey
  and a pending owner designation (below) in the same gateway commit, and
  sends the broker `redeem` with the secret, the new subject and the
  account name. In one transaction the broker checks the grant (live, kind
  `setup`, no owner yet), records an admission entry in the new **`link`
  source** (subject, role `owner`, actor `root`, minted and redeemed times),
  creates the account exactly as `ensure` does for any first sign-in (UID
  pool, quota default, companion, daemon configuration, never adopt),
  commits the binding and consumes the grant. It replies `created` with the
  route and `role: owner`. On a definite refusal the gateway removes the
  record and the designation it wrote; a pair left by a crash names a
  subject the broker never bound, so it authorizes nothing, and the next
  start drops it after asking the broker. A crash after the broker
  committed leaves the record and the pending designation in place, so the
  owner's next passkey sign-in completes as an ordinary login and is granted
  the role then; if the passkey itself was lost, the next `host
  sign-in-link` recovers it.
- **First login.** The rest is the ordinary binding-creating login: the
  handoff carries the site AI, speech and search keys (ADR 0030), without a
  GitHub token, and with no repository plan, since default repositories
  need a GitHub sign-in token for their access check. The broker's
  `authorize` recheck runs, the pending designation is granted as any
  designation is once its subject is bound (`grantPendingLocked`), and the
  session is issued.
- **Owner role.** The gateway records the role, before `redeem`, as a
  designation whose actor is `root` and whose source is shown as
  `sign_in_link`; like every designation it is pending until the binding
  exists. Writing it first means no crash leaves an owner without the role,
  and nothing reconstructs it later, so root's revocation of it stays
  revoked. Host apply leaves
  designations alone, so the owner keeps the role without being listed in
  `site.json`; unlike a browser designation, the browser cannot revoke it.
  Root can (the control socket's role operation), and a `site.json`
  declaration of the same subject takes it over.
- **What the browser may write, and why it is safe.** Root's authority does
  not move to the browser: root minted a capability for exactly one account
  with the owner role, for 30 minutes, once, and printed it to root's own
  terminal. With that capability the browser chooses only (a) the name of
  that one new account, which the broker checks like any candidate and never
  turns into an existing account, (b) its display name, and (c) its passkey.
  It never writes `site.json`, the operator admission source, root's roles,
  another binding or a second account. Without a live grant the gateway
  cannot create a local person: the broker admits a `local:` subject only
  from a redeemed grant or from `site.json`. This amends ADR 0030's
  declared-account-names rule ("the browser gains no say over account
  names"), only for the holder of root's setup link, and only at creation.

### 5. Sessions and sign-out

Unchanged where possible: the same cookie, store, lifetime (90 days idle,
365 absolute), CSRF token, session list, sign-out (`POST /auth/logout`),
ending another session, withdrawal and revocation. The changes:

- method `passkey` beside `github` and `link`, and a `credential`
  fingerprint on passkey sessions; a device-link session (ADR 0018) inherits
  its parent's credential, so revoking that passkey ends it too;
- `githubAt` generalizes to `authAt`, the last proven sign-in by the
  session's own source; a device-link session inherits it, as now;
- adding or revoking a passkey needs a `passkey` session whose own assertion
  (`passkeyAt`, never inherited) is at most 10 minutes old, else the page
  first asks for a passkey assertion in this session, which refreshes it. A
  device-link session therefore never adds a passkey on the strength of its
  parent's sign-in. This is the same recent-sign-in pattern as GitHub
  disconnect, and it leaves a window: a cookie stolen within 10 minutes of a
  passkey sign-in could add a passkey. The window is accepted so that "save
  a passkey on this device" works right after a cross-device sign-in without
  a second phone ceremony; the new passkey shows in the person's list and
  in the journal, and revoking it ends what it made;
- sign-in calls the broker's `ensure` for the bound subject, as GitHub
  sign-in does on every login, because `ensure` is also what activates an
  existing binding's sockets when they need it (`authorize` alone is
  read-only and refuses an inactive socket); then the usual `authorize`
  recheck. For a `local:` subject `ensure` never creates a binding; only
  `redeem` does. A gateway deny refuses exactly as for GitHub sign-in.
  Recovery's redemption is followed by the same `ensure`.

The device link (QR, 60 seconds, ADR 0018) stays available to local people.
It moves a session, not a passkey, and by the rule above cannot add one, so
it is not the add link the maintainer declined.

### 6. Settings › Kirjautuminen

The person's own passkeys: name, kind line, added, last used, and which one
signed in this session. **Rename** changes only the gateway's name for it
(1–60 printable characters). **Revoke** removes the credential and every
session that carries its fingerprint, including the current one, which the
confirmation says. The last passkey cannot be revoked; the only way out is
recovery. **Add** ("Tallenna pääsyavain tähän laitteeseen") registers one
more passkey for the signed-in subject, under the 10-minute rule; it is
offered after a cross-device sign-in, where the device has none. A one-line
note where a passkey is created says that synced passkeys reach the
person's other devices. Administrators see no one else's passkeys.

### 7. Configuration and coexistence

- `site.json` gains `gateway.sign_in`: `"github"` or `"local"`. Absent means
  `github`, so existing installations are unchanged. With `local`,
  `gateway.oauth_*` must be absent; with `github`, required as today. Stage
  1 is one source per installation (Jari, 29.11.2026).
- The operator guide's fresh installation uses `local` (no GitHub app to
  register) and ends with `host sign-in-link`; GitHub sign-in stays the
  documented alternative. `host apply` itself does not mint a link: minting
  is a separate root act whose output is the secret, so it is never in an
  apply's JSONL record.
- With `local`, GitHub-only features are absent rather than broken: no
  GitHub team admission, no admitting by GitHub login, no default-repository
  import, no reconnect. The person can still use `gh` in their own terminal;
  for a local subject `nativegh` has no sign-in account to compare with, so
  whatever `gh` holds is the person's own. A GitHub code-host connection in
  Settings belongs to `oidc-sign-in`'s stage 2.
- Public `GET /api/v1/site/sign-in` returns `{source: "local" | "github"}`
  for the login card, like `/api/v1/site/language`.
- **Switching an existing GitHub site to `local`** is not supported in this
  stage: its people would lose their way in. **The owner's passkey as a
  fallback** on a GitHub site is the likely next step and stays open: the
  passkey records are keyed by subject, so attaching passkeys to a
  `github:` person is a broker alias (section 8) plus `gateway.sign_in`
  becoming a list, without changing anything built here.

### 8. Not in this stage, and where each fits

- **Invites** (growth demo `proto-sign-in-growth`): an administrator mints
  a link in the browser. It would be the same grant record with kind
  `invite`, written by the gateway's `admit` path behind root's
  `runtime_admission` switch and its cap, redeemed by the same `redeem`
  into the `site_admin` source instead of `link`. `host sign-in-link
  --person` recovers any local person.
- **OIDC:** `oidc:<hash(issuer, sub)>` is the third subject form; its
  sign-in creates bindings through `ensure` as GitHub does.
- **Linking** a second method to a person: broker aliases (extra subjects
  resolving to one binding), added only from the person's own session and
  never by email, as `oidc-sign-in`'s research describes. Passkeys attach
  to the primary subject.
- **Passwords, email recovery, add links and codes:** none, by decision.

### 9. Security review of the design

| Threat | Answer |
|---|---|
| **Setup link leaks** (screen share, chat, shell history) | 30 minutes, one use, one live grant at a time; a new command replaces it. The secret is in the fragment, not in proxy or access logs, and only its hash is stored. The output warns. If someone else redeems it first, the owner sees "already used" and root sees the account in `host plan`; root withdraws and removes that account and mints a new link. Before redemption, `name_check` and `describe` reveal only whether account names are taken, to the link holder. |
| **Recovery link leaks** | Same bounds. The attacker gains a passkey on the owner's account; the owner sees it in Settings › Kirjautuminen and revokes it. The journal records the recovery. |
| **Phishing** | A passkey is bound to the RP ID and the browser enforces it, so a look-alike site gets nothing usable. The gateway checks the exact origin, so a page on another origin under the same domain (an agent's HTML view) cannot use an assertion even with a matching RP ID; view and editor origins also send `Permissions-Policy: publickey-credentials-get=(), publickey-credentials-create=()`. The link itself can be talked out of the owner; the output says to open it yourself and share it with no one. |
| **Credential theft** | The server holds public keys only; a copy of the store signs nobody in. Private keys stay in authenticators (synced ones under the platform's account protection). User verification is required, so a stolen unlocked security key alone is not enough. Counter regression on device-bound keys refuses. |
| **Root vs browser authority** | Section 4. The browser can create exactly one account, only with root's live grant, and only through the broker's ordinary checks. A compromised gateway can already act as every bound person; what this adds is the ability to redeem a grant it sees in transit (it cannot mint one: grants are root's broker state), which gives nothing beyond what it could do with that person anyway. |
| **CSRF** | Ceremony endpoints are JSON `POST`s that require `Origin` equal to the site origin and `Sec-Fetch-Site: same-origin`; the challenge is bound to a `__Host-` flow cookie; session routes keep the CSRF token and write checks. Passkey add and revoke additionally need a recent passkey assertion in the same session. |
| **Replay** | Challenges are server-side, single use, five minutes, purpose-bound and cookie-bound; grants are consumed in the broker transaction; counters cover device-bound keys. |
| **Session theft** | As today (HttpOnly, Secure, SameSite Lax, hashed store). Revoking the passkey ends the stolen session. A cookie stolen within 10 minutes of its passkey sign-in could add a passkey (section 5); the person sees it in Settings and the journal records it. |
| **Account name abuse** | The broker never adopts an existing account, user, group or home; the SSH (sudo) account is always taken. A `-secrets` name is refused. |
| **Enumeration and load** | `name_check` and `describe` require a live grant secret (256 bits) and share the per-peer buckets; sign-in begin is bucketed like OAuth starts. |

### 10. Implementation slices

Each lands on its own with its tests, in this order.

1. **Subject forms.** One subject validator for `<decimal>` and
   `local:<26>` used by the broker wire (`provider: local`), transport and
   daemon config, membership files, gateway sessions and administration
   (designations, denies, receipts), `site.json` lists, and the contracts
   (`provider` gains `local`, member subjects gain the form; generated code
   regenerated). No behaviour change for GitHub. Tests: table tests of the
   validator; existing broker, transport, daemon and gateway suites green;
   `scripts/check-generated.sh`.
2. **Token-less first login.** The transport's binding-creating handoff
   without a GitHub token and without a repository plan, still carrying the
   site keys; `nativegh` with a non-GitHub subject. Tests: transport and
   daemon unit tests, the existing first-login tests.
3. **Sign-in source.** `gateway.sign_in`, schema, `host check` (IP-host
   origin, OAuth fields), gateway start without OAuth in local mode,
   `GET /api/v1/site/sign-in`, GitHub-only routes absent. Tests: site
   validation tables, gateway route tests in both modes.
4. **Broker grants.** The grant record and its root-local mint, `describe`,
   `name_check`, `redeem` (setup and recover), the `link` admission source,
   `host plan` visibility, journal events, and `open-habitat host
   sign-in-link` with `--json`. Tests: broker unit tests (expiry, single
   use, replacement, refused redemption keeps the grant, a taken name never
   adopted, recover only for a committed admitted binding, `link` source
   survives host apply), CLI tests.
5. **Gateway passkeys.** go-webauthn, the local identity store, setup,
   recovery, sign-in, add, rename and revoke routes, sessions with `passkey`
   `authAt` and `passkeyAt`, sign-in through `ensure`, the owner designation, view and editor `Permissions-Policy`,
   journal events. Tests: a synthetic authenticator in Go (ECDSA keys,
   hand-built authenticator data) driving every route; a rejection table
   (wrong origin, RP ID hash, UV or UP missing, reused or expired
   challenge, other purpose, unknown credential, user handle mismatch,
   counter regression, last-passkey revoke, stale or inherited `passkeyAt`,
   a crash between the broker's commit and its reply that leaves the owner
   role pending and grants it at the next sign-in, a sign-in that activates
   a binding whose socket was inactive); the
   logging-policy test for the new events.
6. **Browser.** Setup and recovery pages, the login card's passkey button
   and autofill, Settings › Kirjautuminen, Explain cards, Finnish and
   English. Tests: Playwright with Chromium's virtual authenticator
   (setup, sign-in, add after a second browser, rename, revoke current,
   last-passkey guard, recovery with removal, expired and used links).
7. **Operator path.** `docs/operations.md` fresh install with `local`,
   recovery and host-change notes, `skill print operator`, and a VM
   fresh-install run that ends in a passkey sign-in with a virtual
   authenticator.

## Authority and trust changes

- Root gains `host sign-in-link`, which writes a grant into the broker's
  state. The broker gains a third admission source, `link`, written only by
  redeeming a root grant, and three gateway-socket operations (`describe`,
  `name_check`, `redeem`). It gains no network access, credentials or home
  writes.
- The gateway gains passkey verification and a store of public keys, and a
  way to start account creation for a `local:` subject, only by presenting
  a live root grant. It mints the subject id.
- The holder of root's setup link chooses the new owner's account name,
  within the broker's rules; nothing else about root's state moves to the
  browser.
- A new Go dependency, `go-webauthn/webauthn`, with its module graph.

## Rejected alternatives

- **Writing the owner into `site.json`.** Only root writes root's file; a
  `host sign-in-link` that waited in the terminal to write the result was
  fragile (the SSH session ends) and gained nothing over a root-minted
  grant.
- **Folding the owner into the `site_admin` runtime source.** That source
  belongs to browser administrators behind `runtime_admission`; root's
  grant should neither need that switch nor be revocable by a browser
  administrator.
- **Grants in the gateway** (written through root's control socket). Fine
  for recovery, but setup creates an account, and the broker must not admit
  a `local:` subject on the gateway's word alone.
- **Consuming the link when the page opens.** Link previewers would burn it.
- **Mapping the owner to the SSH account.** Browser agents would get sudo.
- **Device-bound passkeys only, an add link, an add code, a backup device at
  setup:** declined by the maintainer in round 2.
- **A hand-written WebAuthn verifier:** section 2.
- **Rewriting GitHub subjects to `github:<id>` in broker and gateway
  state:** a migration with no gain; the bare decimal stays GitHub's form.

## Rules for `internal/AGENTS.md` when the implementation lands

The broker admits a `local:` subject only from `site.json` or from a redeemed
root grant; grants are minted only by root, stored only as hashes, live 30
minutes, are used once and are consumed in the transaction that does their
effect. The browser's setup chooses only the one new account's name, display
name and passkey, through the broker's ordinary name checks, never an
existing account. The gateway verifies passkeys against exactly the site
origin with user verification required, keeps only public keys, and a
revoked passkey ends every session it made. Adding or revoking a passkey
needs a recent passkey assertion in the same session, never one inherited
through a device link. The last passkey cannot be
revoked from the browser; recovery is root's.
