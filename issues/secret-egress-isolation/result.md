# Secret-egress research result

## Outcome

Research completed on 2026-12-01 at product baseline
`430f68ffbadae54f005e56ab0e10065f5a2ee3c8`. See [research.md](research.md)
for the sourced comparison and proposal. No product implementation or installed
service changed. The issue stays open for an architecture decision.

The recommendation is per-person companion credential ownership, qualification
of iron-proxy rather than a new MITM engine, and relocation of the native
Microsoft MCP/cache rather than pretending sentinel replacement implements
MSAL. OpenClaw's proxy exists, but its same-UID/team-store assumptions do not
supply this product's person/agent boundary. Current Microsoft worker guarded
calls already fail closed in the mux; the older research's description must
not be read as the present behavior.

## Evidence and limits

- Read the current product unit, native Microsoft adapter, cache bindings,
  mux/guard dispatch and packaged Pi launcher; read Taskfleet worker spawn
  and user-manager lifecycle source.
- Read earlier Microsoft design/research, the integration-unification and
  IPRally requests, ADR 0026, and archived ADRs 0001/0003/0004/0039 using
  `scripts/from-history.sh`.
- Confirmed the public product and Taskfleet repositories, and followed the
  official OpenClaw site's source link. Read cloned OpenClaw and iron-proxy
  source at the full commits recorded in the report. Other candidates were
  compared from their primary documentation/licences; this was not a full
  source audit of every candidate.
- Downloaded the exact locked Microsoft MCP 0.191.0 npm artifact. Its SHA-512
  matched `runtime/profiles/integrations/package-lock.json`:
  `sha512-/xdIS1rcvOZYrFaxiWwzLKt7WVdMNoP0aXNssfmPzAqaHULi5AP6JsEpjtmvqMb8letXsBbfq/VfXZkE7hl5ww==`.
- Ran the published `DefaultTokenCacheStorage` with keytar explicitly off,
  an empty synthetic HOME, explicit cache/selection paths and **invented
  cache contents**. Dependencies were installed only in disposable scratch,
  with lifecycle scripts disabled. The storage import/save/load process had
  a 20-second timeout, an allowlisted environment and umask 077; scratch
  work held the shared scratch lease. No actual login was attempted.

Observed output from the synthetic cache test:

```json
{"file":".cache-key","mode":"600","ownedByProcess":true,"sameUidReadable":true}
{"file":".token-cache.json","mode":"600","ownedByProcess":true,"sameUidReadable":true}
```

The storage class successfully saved and decrypted the synthetic value under
the same UID. The test inspected modes/readability only on files it created.
It did **not** inspect real caches, demonstrate an installed cross-UID
service, exercise MSAL against Microsoft, or test OAuth refresh. No real
provider secret was used. This confirms the native storage behavior, not
whole-installation security.

Reproduction core, after unpacking the integrity-verified npm package and
providing its `winston` dependency in disposable scratch:

```js
// Run with synthetic HOME, MS365_MCP_USE_KEYTAR=false and explicit synthetic
// MS365_MCP_TOKEN_CACHE_PATH / MS365_MCP_SELECTED_ACCOUNT_PATH; umask 077.
import fs from 'node:fs';
import path from 'node:path';
import {DefaultTokenCacheStorage, wrapCache, unwrapCache}
  from './ms/package/dist/token-cache-storage.js';
const storage = new DefaultTokenCacheStorage();
const fake = JSON.stringify({
  AccessToken: {synthetic: 'not-a-provider-token'},
  RefreshToken: {synthetic: 'not-a-refresh-token'}
});
await storage.save('token-cache', wrapCache(fake));
if (unwrapCache(await storage.load('token-cache')).data !== fake)
  throw Error('roundtrip failed');
for (const name of ['.cache-key', '.token-cache.json']) {
  const p = path.join(path.dirname(process.env.MS365_MCP_TOKEN_CACHE_PATH), name);
  const s = fs.statSync(p);
  fs.accessSync(p, fs.constants.R_OK);
  console.log({file: name, mode: (s.mode & 0o777).toString(8),
    ownedByProcess: s.uid === process.getuid(), sameUidReadable: true});
}
```

No capture files are needed to interpret these results: all evidence is
synthetic and the relevant output/method is above. Source archives and test
homes are disposable, not installed state.

## Review and checks

Review level: inline source-grounded document review. No executable,
session, contract, daemon-state or authorization-boundary code changed, so
an independent implementation review and product Go/browser tests were not
required for this research-only diff. The proposed authority change still
requires a maintainer decision and an independently reviewed implementation.

Checks run on the final documentation/issue changes:

- `timeout 40 python3 scripts/validate-project-view.py` — passed.
- `issuectl doctor --json` — passed (no errors or warnings).
- `git diff --check` — passed.
- Synthetic native-cache save/load, file-mode and owner-read test — passed.
- Downloaded Microsoft artifact versus repository-lock integrity — passed.

Not run, by research scope: a distinct-UID service/proxy experiment, any live
Microsoft/IPRally login, third-party proxy test suites, throughput/RSS
benchmarks, or the product's full Go/browser/clean gate. These are not claimed
as passed. The report proposes the boundary/OAuth experiment before adoption;
no candidate is certified as deployment-ready by this work.

## Decisions for later review

No security/authority decision was made, and no parent/default decision was
needed to finish research. The following delivery judgments were made:

- Kept the issue open rather than closing it, because the next action is an
  authority decision, not automatic implementation.
- Kept changes to this issue's research/result/body rather than rewriting the
  earlier Microsoft proposal: the report explicitly corrects the stale worker
  claim and leaves that earlier proposal's history readable.
- Selected iron-proxy for a proposed adoption experiment rather than a full
  new proxy build; its Unix caller identity and persistent OAuth rotation
  remain qualification gaps, not accepted compromises.
- Recommended keeping initial product integration here rather than creating
  a separate service repository before its interface has a second consumer.

Maintainer decisions are enumerated in research.md: companion UIDs/control
routing, engine qualification, native Microsoft relocation, migration and
legacy copies, repository ownership, and whether SDK compatibility may use
a local bearer bridge instead of Unix peer identity. None is approved by
merging this report. No new issues, lane assignments or notifications were made.

## Adoption experiment (2026-12-01)

Results, reasoning and the recommended first product slice are in
[experiment.md](experiment.md). Rerun with `scripts/test-secret-egress.sh`
(iron-proxy v0.61.0, commit `0250cd313d24e45a8f244aed14679cab2bf9c6ce`,
Apache-2.0; networkless rootless Podman container, digest-pinned Playwright
image). Final run: 70 checks, none failed, 9 documented gaps observed.
Evidence on the run machine:
`/var/tmp/agent-keep/secret-egress-isolation/lab-output.jsonl` (synthetic
values only). No product runtime code changed; nothing was installed on the
host.

Review: independent `/llm-review` (one finder model, verifier not called
because every candidate was settled locally by execution or source reading)
and `/assess-findings`: 8 findings, all confirmed and fixed in this run. The
most important one, a port-smuggling path through the front, changed the
conclusions: iron must bind the upstream port before a static-key route is
safe against a hostile agent.

Checks: the lab itself; `go vet` and `go test ./internal/proxy` on the
patched iron-proxy; `python3 scripts/validate-project-view.py`;
`issuectl doctor`; `git diff --check`. Product Go/browser suites were not run
because no product code changed.

### Decisions for later review (this run)

- **Disposable environment:** a rootless networkless container rather than
  the QEMU harness, because the experiment needs distinct UIDs and Unix
  sockets, not systemd or boot; the QEMU guest would add minutes per run
  without testing anything more here.
- **Pinned release, not upstream main:** v0.61.0 is the latest release; the
  three commits after it do not touch the code exercised.
- **Front runs as the person:** it holds nothing, and blind tunnels then use
  the person's own network identity; listed as a maintainer decision in
  experiment.md.
- **Known gaps asserted as passing checks:** so an upstream fix surfaces as a
  failing check that asks for the conclusion to be re-read.
- **Upstream iron reports not filed here:** the port-binding, OAuth-context,
  exit-status and stale-file-source findings belong to the iron-proxy
  project; filing them there is outward-facing and left to the maintainer.

## First product slice (2026-12-01)

### What landed: step 1, the companion account and its gateway-only socket

Recorded in [ADR 0040](../../docs/decisions/adr-0040-secrets-companion.md);
the code is in `internal/provision/companion_linux.go`,
`internal/secrets/` and `systemd/open-habitat-secrets@.*`.

- The broker creates `<person>-secrets` (`useradd --system`, own group, no
  members or supplementary groups, `/nonexistent`, `/usr/sbin/nologin`) for
  every committed, admitted person, under the ledger lock, one per lock hold,
  and records it as `companion_uid` in the binding. New people get it right
  after their first sign-in, off the sign-in path; existing people get it at
  the broker's next start (that is, on upgrade) or their next sign-in. An
  account of that name the ledger does not record is never adopted, and
  person names never take the `-secrets` suffix.
- `open-habitat-secrets@<person>.socket` is `secrets.sock` in the person's
  root-owned runtime directory, `<person>-secrets:open-habitat-gateway` 0660,
  bound only after a root `ExecStartPre` (`secrets-activation-check`) has
  verified the binding, the recorded companion and both units' effective
  properties (no drop-ins). `open-habitat-secrets@.service` runs
  `open-habitat secrets exec --person <person>` as the companion with
  `ProtectHome=yes`, no capabilities and private state in
  `/var/lib/oh-secrets/<person>` (0700). It admits only the gateway's kernel
  UID, closes everyone else unread, and serves one status read
  (`{"version":1,"state":"ready","connections":[]}`); no route returns stored
  material and nothing listens on TCP.
- A companion failure never touches the person: it is a fixed broker guard
  (`companion_unavailable`, `companion_unrecorded`) and an inactive companion.
- The companion stops with the person's listeners (withdrawal, root
  revocation; a separate `systemctl` call, so an installation without the
  templates still stops the daemon). Removal deletes its processes, state and
  account, observing the account first. Host prepare installs both templates,
  host upgrade stops their instances, `verify-release.sh` pins both units and
  the changed broker unit, with negative package cases.

Nothing user-visible changes in this step: no Settings, browser or CLI
action is touched, so no new CLI surface was needed beyond the service role.

### What remains

- **Step 2, gateway control route** (connect, status, disconnect): the
  companion's control socket and status read exist; the gateway client, the
  contract routes and the Settings and CLI surfaces do not. Without step 3
  there is nothing to connect, so steps 2 and 3 should land together.
- **Step 3, Microsoft into the companion:** the native MCP and MSAL cache
  under the companion, the daemon's mux reaching it over a peer-checked use
  socket (the companion has no home access, so file tools stream through the
  daemon), fresh sign-in written write-only through the gateway route, the
  Settings sign-in and an `open-habitat` CLI equivalent, and legacy home
  copies (cache, `.pending`/`.previous`, rclone configs) removed or labelled
  "not isolated".
- **Steps 4 and 5** as in experiment.md; iron-proxy and its release
  packaging, and `/run/oh-egress/<person>`, arrive with step 4.

### Operator changes

An installation whose own preflight inspects the archive and host must learn:

- **Archive inventory:** `systemd/open-habitat-secrets@.socket` and
  `systemd/open-habitat-secrets@.service` are new files; the broker unit's
  second `ReadWritePaths` line gains `-/var/lib/oh-secrets`; the tmpfiles
  policy gains `d /var/lib/oh-secrets 0755 root root -`.
- **Units installed by host prepare:** `/etc/systemd/system/open-habitat-secrets@.socket`
  and `/etc/systemd/system/open-habitat-secrets@.service` (exact policy bytes,
  no drop-ins; the companion's activation check refuses any drop-in).
- **Accounts:** one system account per admitted person, `<person>-secrets`,
  UID and GID in the system range (100–999), own group with no members, home
  `/nonexistent`, shell `/usr/sbin/nologin`, no supplementary groups. A
  preflight that refuses unknown system accounts must allow this pattern.
- **Paths:** `/var/lib/oh-secrets` root:root 0755 (tmpfiles);
  `/var/lib/oh-secrets/<person>` `<person>-secrets` 0700 (systemd
  `StateDirectory`, created at the first start). No ACLs are added anywhere;
  the per-user runtime directory's existing exact ACLs are unchanged.
- **Sockets:** `/run/open-habitat/users/<person>/secrets.sock`,
  `<person>-secrets:open-habitat-gateway` 0660, an extra entry in the per-user
  runtime directory. Instances `open-habitat-secrets@<person>.socket` (and,
  once the gateway connects, `.service`) may be active for each admitted
  person; a check that refuses unexpected active product units must allow
  them.
- **Ledger:** a binding in `bindings.json` may carry `companion_uid`; the
  file's own size bound is now 512 KiB.

### Decisions for later review

- **Iron deferred to step 4** (parent decided): nothing in steps 1–3 uses
  iron; shipping it now would add a release build pipeline for a process with
  no routes. Authority is identical: iron becomes the companion service's
  supervised child under the same UID. `/run/oh-egress/<person>` waits with it.
- **Companion UIDs from the system range** (`useradd --system`), not the
  people's operator-declared pool: a service account, not a person, and the
  pool stays for people. Alternative: a second declared range in
  `broker.json`. Limit: about 900 system UIDs on a default Ubuntu.
- **Control socket in the existing per-user runtime directory**, owned by
  the companion in the gateway's group like `daemon.sock`, rather than a new
  `/run/oh-egress` tree: the gateway already has search there and no ACL had
  to change. The companion itself cannot traverse that directory, so its
  socket owner, mode and directories are verified by the root activation
  check, not by the companion.
- **Companion failure is isolated from the person** rather than refused like
  other drift: a new subsystem must not be able to block every login or the
  broker's start. Security is unaffected because a companion that does not
  verify never binds.
- **Companion stops on withdrawal** with the daemon (the counterpart of the
  restore that starts it), although it serves no web-only function.
- **A leftover unrecorded companion** (crash between `useradd` and the ledger
  write) is refused, not repaired; the operator removes it and the broker
  creates a fresh one. Documented in docs/operations.md.
- **Person names over 24 bytes** have no companion name and keep credentials
  in the home; names ending in `-secrets` need an operator alternative.
- **`bindings.json` bound raised** from the 4 KiB message size to 512 KiB:
  the companion field would otherwise cut capacity from about 80 to about 58
  people. Both ledger parsers now share one validator.

### Checks and review

- Go: `./scripts/test-focused.sh --area go` for `internal/provision`,
  `internal/secrets`, `internal/cli`, `internal/host`, `internal/gateway`;
  `go vet ./...` — passed.
- `./scripts/test-secrets-companion-uids.sh` (networkless rootless container,
  root plays systemd, synthetic UIDs): the person, another person and root
  cannot use the control socket (connect refused, or closed unread even with
  directories and socket widened), cannot read the companion's state,
  `/proc` environ/mem/maps or signal it; the gateway gets the status and no
  route returns the stored synthetic token; real `useradd` creates a system
  companion, an existing `alice-secrets` and a leftover state directory are
  refused, removal deletes state and account and never signals a foreign
  holder of the UID; the companion stops separately — passed. A mutation that
  disabled the peer check made it fail.
- `./scripts/test-host-initialization-uids.sh` — passed.
- Release: `package-release.sh` (stub web assets) then
  `test-package-socket.sh` with eight new companion negative cases — passed.
- `python3 scripts/validate-project-view.py`, `git diff --check` — passed.
- Not run: a QEMU guest boot with the real units (`vm-test.sh`), so systemd's
  actual handling of `ExecStartPre` on the socket and of `%i-secrets` is
  proven only by the unit checks, not by a boot; no gateway client exists yet.
- Review: critical rigor, `/llm-review` (finder GPT-6 Astra, verifier Claude
  Fable 5.2) and `/assess-findings`: five findings, all confirmed and fixed —
  the companion could not traverse its runtime directory (hidden by a
  permissive test fixture), the broker sandbox could not delete companion
  state, removal killed before verifying, an upgrade batch held the ledger
  lock throughout, and drop-ins were not refused.

## Upstream findings rerun on unmodified iron-proxy (2026-12-02)

Outcome in [upstream.md](upstream.md): every finding reproduces on unmodified
iron-proxy at v0.61.0 and at upstream `main`, none depends on our patch, the
OAuth refresh failure is already reported upstream, and nothing was sent or
filed. Product code and the committed lab did not change; the rerun used a
separate throwaway harness with the lab's fixtures.

### Decisions for later review (this run)

- **The stock harness is not committed.** It restates the port finding as a
  working recipe; the committed lab already asserts the same gaps on the
  patched build. Alternative: add stock-TCP groups to
  `scripts/test-secret-egress.sh`, once the security report has been handled.
- **Open upstream fix branches were built and run too** (the two that address
  the port and OAuth findings), to learn what they change. Alternative: read
  them only; running them was cheap and showed how far each one goes.
- **The stale file-source value is treated as a feature request, not a
  vulnerability,** because upstream's source documents it as intended.
  Recommendation only; the disclosure route is the maintainer's decision.


## Product slice plan (2026-12-10)

Proposed ADR 0042 (`docs/decisions/adr-0042-secret-egress-first-slice.md`, removed)
plans the first release paths. This run changed documentation and issue
records only. Human triage can accept the following intake items into the
proposed `secret-egress` lane in this order; the dependency edges are already
recorded. Only the first item is marked prepared. All six are untriaged and
have no lane.

1. [Pin patched iron](../secret-egress-pin-iron/item.md).
2. [Provision the use plane](../secret-egress-provision-use/item.md).
3. [Gateway control and trusted CLI](../secret-egress-gateway-control/item.md).
4. [Microsoft native MCP migration](../secret-egress-microsoft-mcp/item.md).
5. [One static-key route](../secret-egress-static-key/item.md).
6. [Site holder when a shared key is needed](../secret-egress-site-holder/item.md).

### Decisions for later review

- Qualify the pinned source and patch set in the runtime builder first;
  ship only alongside a usable static route rather than installing an idle
  proxy. Extend existing companion units, not a second account per adapter.
- Use one browser-confirmed CLI transaction per operation, rather than a
  saved management session or the agent's CLI socket. Keep parsable progress
  and status separate from submitted keys.
- Preserve guarded Microsoft actions at cutover. The parent chose one-shot
  gateway approval of the exact pending call over turning off guarded actions
  for migrated connections. Existing connections stay explicitly not
  isolated until that workflow is ready. No parent decision used a timeout default.
- Cut over per ready connection instead of globally: keep unmigrated exceptions
  explicit, distinguish previous grant revocation from new credential custody,
  and fix forward after migration rather than restoring home copies.
- Let systemd reserve loopback ports for the front rather than trusting a
  launch-time ownership check. Reject ambiguous overlapping site and personal
  origins instead of selecting an authority using sentinel contents.
- Use binding-based site admission with the broker coordinating fencing before
  UID reuse, rather than managing a long-lived list of bare UIDs. Keep the
  operator in charge of the holder's units and membership policy.
- Defer static provider selection and generalized operation policy; the first
  provider needs one reviewed route, not a new policy language. Treat adapters
  sharing a companion UID as mutually trusted, not as separately sandboxed.

### Planning review and checks

Critical independent review (Claude Fable and GPT Astra) and evidence-based
assessment covered credential custody, authorization, provisioning and
migration. Confirmed design gaps were addressed in the ADR and its delivery
criteria; no review residual needed an issue. Raw review output is under
`/var/tmp/agent-keep/secret-egress-slice-plan/`. Project View, issue DAG and
whitespace checks cover the planning change. Product, browser and live provider
checks belong to the implementation items; this run makes no runtime claim.
