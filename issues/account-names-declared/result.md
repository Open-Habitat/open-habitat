# Result: operator-declared account names

Delivered option (b) of `first-sign-in-unix-name-collision`. Root declares
an admitted person's Unix account name in `site.json`; host apply publishes
it as the broker's existing operator `alternate`. The writer's naming logic
is unchanged. It already preferred the alternate and ran the full vacancy
check, so an existing account is still never adopted.

## What changed

- **Site** (`internal/host/site.go`, `site/schema.json`):
  `identities.account_names` (`{"<id>": "<name>"}`). Each subject must
  also be in `identities.admission`. Each name must be a valid account name
  that does not end in `-secrets` and is unique in the site. The schema and
  the parser agree. Two checks are runtime-only and are pinned in the schema
  test: that the subject is listed in admission, and that a name is not
  declared twice.
- **Broker publication** (`internal/provision/installation_linux.go`,
  `admission_complete_linux.go`): `PublishAdmission` and
  `CompleteAdmissionPublication` carry the names. Installation state reports
  the published names and every bound subject's account instead of
  rejecting an alternate. Under the broker lock, publication refuses:
  - a different name for a bound subject (`ErrAccountNameBound`);
  - removing a bound subject's published name while the subject stays in
    the operator list (also `ErrAccountNameBound`);
  - a name that is another person's account or companion
    (`ErrAccountNameTaken`).

  An installation without declarations writes the same `allowlist.json`
  bytes as before.
- **Host check/plan** (`inspect_linux.go`): the new check
  `identities.account_names` fails with `account_name_bound`,
  `account_name_taken` or `account_name_occupied`. "Occupied" means a local
  user, group or `/home/<name>` already exists (`provision.AccountNameOccupied`).
  The check also runs before the broker exists, which is the case the guided
  install meets. Admission counts as published only when the names match as
  well, so a changed declaration is planned as `admission_change_required`.
- **Apply / CLI**: a refusal reaches the operator as `account_name_bound` or
  `account_name_taken` with a next step.
- **Part (a) follow-through**: the gateway's journal now writes
  `next_step=declare_identities_account_names` (it was "free the name or use
  another GitHub account"). The person-facing notice says the administrator
  can choose another account name for them (fi/en).
- **Guided install**: the agent section of `docs/operations.md` and the
  operator skill (`skill print operator`) have the installer check each
  admitted login with `getent passwd`/`getent group` before the first
  sign-in, and propose a declaration when the name is taken. `host check`
  enforces the same thing.
- **Docs**: a new "Account names" section in the operations guide. The
  sign-in refusal section now points at it. ADR 0030 has an amendment
  saying where the alternate is declared.

## Checks

- `./scripts/test-focused.sh --area go` for `./internal/provision`,
  `./internal/host`, `./internal/gateway` and `./internal/cli`: ok.
  `go vet ./internal/...`: clean.
- New tests:
  - `TestPublishedAccountNameNamesFirstAccount`: publication into the
    alternate, then the writer creating the account under that name while
    the login is occupied.
  - `TestPublishAccountNamesRefusals`: each refusal, with nothing written.
  - `TestAccountNamesPlanAndCheck`: plan convergence; the
    occupied/bound/taken/unavailable cases; the fresh-install case.
  - `TestSiteAccountNames` and new schema-drift cases.
- `TestVerificationContractSource`: I refreshed the golden without bumping
  `RuntimeVerificationContract`. `site.go` changed only in site parsing,
  not in the verifier's `strictJSON` or the shared regexps.
- `./scripts/test-focused.sh --area web`: passed.
- Browser `sign-in-refusal.spec.ts` (fi-FI, en-GB), `OH_BROWSER_WORKERS=2`:
  2 passed. Chromium was installed into the worktree's ignored
  `.cache/ms-playwright`.
- Independent review: `/llm-review` with finder gpt-6-astra and a focused
  verifier probe by claude-fable-5-2 on adoption, broker parser rejection
  and allowlist byte-identity. No confirmed findings. The one candidate
  (dropping a bound subject from `identities.admission` while a runtime or
  team source still admits them drops their inert alternate without a
  refusal) was assessed as deliberate design and dropped by
  `/assess-findings` under rule 1d. The docs now say "while the person stays
  listed in `identities.admission`".

## Decisions for later review

- **Removing a name is refused only while the subject stays in
  `identities.admission`.** The alternative was to refuse while any source
  admits them. I did not choose it because, for a bound subject, the
  alternate has no effect (the binding is matched by ID), and refusing
  would make the operator entry impossible to remove for a person who is
  also runtime- or team-admitted.
- **Occupancy is checked only through NSS and `/home/<name>`.** The
  alternative was the writer's full `NameAvailable`, which also checks
  sockets, units and parent policy. That check needs prepared parents and
  would report "unavailable" on a fresh install, before preparation. The
  writer still runs the full check at sign-in.
- **Occupancy blocks apply (`fail`) instead of warning.** The person's first
  sign-in would certainly fail. If a host account is created later under an
  already declared but unused name, apply stays blocked until the
  declaration changes. That is intended: changing it is safe while nobody
  has the account.
- **First-install seeding stays bare.** The initial broker seed has no
  names. The same apply's convergence publishes them at epoch 2, before
  any entry opens, so the seed and the upgrade-preservation bytes are
  unchanged.
- **The guided install is prevented through instructions plus `host check`.**
  The alternative was a product-side login-to-account comparison, which is
  not possible: the site holds only numeric IDs, and the product learns no
  login before sign-in.
- **No settings CLI parity.** Site identities are not editable through any
  CLI today (`host config` only has `path|show`).
- **Downgrade residue.** A binary from before this change refuses broker
  state that carries a published alternate. This is pre-release, so there
  is no compatibility code.
- **No try-list line.** Trying this on the test server needs a local
  account named like a fresh admitted GitHub login, plus a root site edit.
