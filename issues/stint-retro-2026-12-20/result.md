# Session 20.–21.12.2026

**Released:** v0.1.22 (`5ea9e5497`), installed on both pilot installations. Main contents: organisational sign-in (OIDC/Entra), Taskfleet 0.29.1 with per-home cutover, iron-proxy v0.65.0, permanent fixes for the two hand-repaired v0.1.21 upgrade defects, and experimental site text and file offer size limit.

**Landed in the product this session:** iron-proxy v0.65.0; site text in onboarding (chosen direction "Lopussa"); configurable file offer limit with a pre-copy storage check and no extra apply after upgrade; out-of-workspace file links open in the editor pane; repository-relative links never open a 404 tab; Pi usage entries hidden from history; cache warming no longer hides a worker failure; view isolation banner removed; two Taskfleet upgrade decoding defects (documented nulls); stale return route when opening a place during conversation creation; harness-adapter issues for the product side of Taskfleet ADR 0007. Website: protections page without release-specific sections.

**Taskfleet (main, unreleased):** conversation state, Claude/Pi/Codex/Antigravity conversation adapters (all off), opt-in terminal-free Pi workers, nested run creation fix.

**What cost time:**
- Four release-driver attempts. Causes: a toolchain download failing only on the release VMs, missing installation-side rehearsal coverage for the Taskfleet cutover, a changelog found incomplete after freezing (twice), and one real UI ordering defect that only the full suite under load revealed.
- Strict JSON decoding in the upgrade path rejected documented nulls from the released Taskfleet binary; found only by a lab upgrade, not by fixtures.
- Workers could not create child runs (fixed in Taskfleet main, needs a release).

**Decisions for later review:** the site API key custody boundary is still open; a better Finnish word for "file offer" was requested.
