# Advisory v0.1.26 upgrade checks

Use the single invocation in [TESTING.md](../../TESTING.md#advisory-upgrade-regressions-before-the-v0126-cut). It reports each regression group independently and does not change packages, published manifests, installed behaviour or the release gate.

## Proof and limits

- Linux amd64, synthetic candidate checkout based on `80a62f1d5`: selector **PASS**; iron **SKIP** (no disposable isolated root fixture used); released Taskfleet probes and gates **PASS**, including null policy and receipt; named-source authentication and edge **PASS**. No installed homes were read and no runner was elevated.
- `python3 scripts/test-test-focused.py` passed. Its fake Go stream exercised the same entrypoint with pass, skip, missing and fail outcomes, checking nonzero exit on missing or fail and group-specific rerun commands.
- Repeat on the exact cut candidate. A skip does not demonstrate distinct-UID coverage, and the captured Taskfleet replies do not replace a trial with live writers. This check is not release acceptance.

## Decisions for later review

- Report from Go's individual test events, not package exit status alone: a renamed or skipped test can otherwise make a rehearsal look like a pass.
- Keep named-source proof as a separate group: successful selector or writer fixtures do not authorize any other source. Report iron as skipped rather than elevating the development runner.
