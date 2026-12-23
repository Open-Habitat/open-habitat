---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: cannot-reproduce
priority: normal
provenance: test-run
source_ref: taskfleet:01maj65mhh3zaxgg5tg1zbyqa3/test-observation:fast-web-timeouts
originating_run: 01maj65mhh3zaxgg5tg1zbyqa3
originating_run_kind: spinoff
closed: 2026-12-23
---

# Fast web suite times out in unrelated specs under concurrent verification

## Description

## Problem

The fast web check can report failures in unrelated component and conversation tests when other verification jobs share the host. This blocks using the check as a release signal until someone reruns the failing tests. No production failure was observed.

## Observed

On a loaded Linux test host, run `scripts/test-focused.sh --area web`. Two runs reported timeouts in `DocumentPreviewFrame.test.tsx`, `Integrations.test.tsx`, and `IntegrationsSettings.test.tsx`. Which other tests failed changed between runs. In the preview spec, the failure was a wait for the lazily rendered preview or Markdown after the check was already mocked; the integrations runs included tests hitting the five-second Vitest test limit. The source change under verification did not modify those features or tests. A targeted Vitest rerun with two workers from an exported copy of unchanged `main` (`94ecb4b55`) failed in all four selected files: those three and `useReadingPosition.test.tsx`.

## Expected

The fast check should distinguish a stalled interaction from a slow fixture or runner under normal concurrent verification. Establish which waits need deterministic fixture boundaries and whether the suite's worker default is appropriate under that load; do not infer a production preview or sign-in bug from these results alone.

## Resolution

### 2026-12-23T21:16:05Z · @issuectl

The affected spec passed all three two-worker reruns under normal load. See result.md for scope and limits.
