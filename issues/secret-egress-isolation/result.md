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
