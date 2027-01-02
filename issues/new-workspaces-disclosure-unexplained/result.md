# Explain card for the New workspaces disclosure

## Changes

- Added Explain card S47 for `rail-new-more` in Finnish, US and UK English, Japanese, Simplified Chinese and Traditional Chinese. It says the control shows the other new workspaces or hides them again and that new workspaces have no conversation yet.
- Added S47 to `explainParts.ts` and refreshed the generated UI reference.
- Extended the synthetic lab Explain coverage to open the card on the disclosure at 1440 and 390 CSS pixels in Finnish and English, check that it belongs to the disclosure and fits the viewport, and expand the list while Explain mode stays on.

## Verification

- `python3 scripts/generate-ui-reference.py --check` and `git diff --check` passed.
- `./scripts/test-web-fast.sh` passed: static checks, TypeScript and 3,315 unit/component tests, including catalog parity and locale shape.
- Focused lab coverage passed: the six new-disclosure and settings-survey cases at 1440 and 390; the four disclosure cases then passed three repeats under 4× CPU throttling and seeded 0–250 ms reply jitter (12/12).
- Inspected synthetic lab captures at 1440 and 390 in Finnish and US English: the card opens on the disclosure, not a neighbouring control, and fits the viewport. The same disclosure in the phone drawer is covered.

## Changelog

Explain mode now explains the New workspaces disclosure that expands and collapses the list in the sidebar.
