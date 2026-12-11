# Result: the hostile-agent egress slice is removed

The tree now carries what ADR 0044 keeps: the companion with its control and
messaging use listeners (ADR 0043), the pinned upstream iron-proxy build and
its shipping, and the ordinary Microsoft connection and web search key.

## Removed

- **Companion key holding and iron supervision** (`internal/secrets/egress_*`,
  the `/v1/egress` control routes, `CallEgressControl`), the Brave sentinel in
  `internal/egress`, and the broker's boot start of a key-holding companion.
- **The Microsoft move to the companion**: sign-in, store, status and
  disconnect in the companion (`internal/secrets/microsoft_*`), the holder side
  of `internal/msmcp` (ledger, held relay, transfer, `ServeHolder`; the package
  is back to the state before the approval work), the gateway routes (companion,
  approvals, trusted CLI transactions), `agent microsoft-protected`, the Settings
  move flow and approval question, the daemon's hold/unhold and held skill, the
  Pi permission hook's `--held` case, `integrationapps/microsoft.go`, the
  `microsoft-protected` switch, and the `open-habitat-secrets-use@.socket`
  template with its policy, verification and broker start.
- **Web search protected path**: the gateway route, `agent web-search-protected`,
  the daemon's sentinel handling, the Settings section, the switch.
- **Patches and the lab**: `runtime/iron-proxy/patches/`, `test/secret-egress/`,
  `scripts/test-secret-egress.sh`, the iron and Microsoft parts of
  `scripts/test-secrets-companion-uids.sh`, the browser host's companion
  fixtures, the contract schemas and examples of the removed routes.
- ADR 0042 (file and index row).

There was no `internal/egressfront` on `main`, as the brief said.

## Kept, simplified

- Companion `Activated` takes exactly one descriptor (the control socket);
  `Handler` has two routes' worth of arguments instead of four.
- `/run/oh-egress/<person>` (the use directory, its UID pin and activation
  reconcile) stays because messaging's use socket lives there. The name is
  historic; renaming it is a tmpfiles, unit and broker change for no behaviour.
- `bin/iron-proxy` still ships exactly as before (packager, verifier,
  `host apply`/`upgrade` authentication); only its bytes changed, to the
  unpatched build. Both digests were rebuilt in the pinned builder and
  recorded in `artifacts.sha256`; the module list in `THIRD-PARTY-NOTICES`
  still matches both binaries (`go-binary-notices.py check`).

## Existing installations

- Experimental switch values for the two removed features stay in
  `preferences.json`, are syntax-checked only and ignored: they are in no
  catalog. Nothing reads them.
- The retired unit template: a predecessor generation that saved
  `open-habitat-secrets-use@.socket` among its policies still upgrades
  (`retiredPolicies`, `dropRetiredPolicies`; test `TestPredecessorMayListARetiredUnit`),
  and nothing verifies or starts it. The file may remain; the operator guide says
  it can be deleted.
- A use directory holding `microsoft.sock`, `proxy.sock` or `egress.json` from an
  earlier build passes activation and `host check` (`leftoverUse`) and the files go
  with the directory at retirement.
- A web search key file holding the protected placeholder reads as no key, so
  Settings shows none and a save or site key replaces it
  (`TestWebSearchRetiredPlaceholderIsNoKey`).
- A Microsoft connection already moved into the companion cannot come back: its
  grant lived only there. It must be connected again in Settings; its stale
  `--held` entries in the person's `~/.pi/agent/mcp.json` fail to start and may be
  deleted by that person. The companion's `microsoft/` and `egress/` state
  directories are left (operator guide says what may be deleted).

## Decisions for later review

- **Keep the `/run/oh-egress` name.** Alternative: rename to something like
  `oh-use`. Why not: it touches tmpfiles, three units, the verifier and the broker
  allowlist for no behaviour, and an upgrade would have to move live sockets.
- **Tolerate leftovers instead of migrating.** Alternative: a broker or daemon
  sweep that removes the use-socket template, `microsoft/` and `egress/` state and
  stale `--held` entries. Why not: the brief prefers tolerance, only unreleased
  builds ever carried any of it, and a sweep is new code that would outlive the
  need.
- **Iron stays in `productCompanions` and the release archive.** Per the brief;
  the next issue decides how it ships.
- **ADR 0044's link to ADR 0042 became plain text** (the file is gone and a
  Markdown link must point at an existing file); ADR 0043's references now point at
  ADR 0040 for the use/control substrate and ADR 0044 for what stays.
- **CHANGELOG**: the experimental features were never in a release, so their
  `Added` bullets are deleted and one `Removed` bullet says what went, rather than
  keeping bullets for features that no longer exist.
- **`scripts/go-binary-notices.py generate` was not rerun**: it needs go >= 1.27.3
  and this host has 1.27.1. The notice's only change is the removed phrase "with
  carried patches", edited in both the script and the file; `check` passes for
  both architectures.
- **`scripts/generate-ui-reference.py` was rerun**; `main`'s reference was already
  stale (messaging and other cards), so the regenerated files carry that drift too.

## Not run

See the run report; any step that could not run is listed there.
