---
created: 2026-12-01
updated: 2026-12-01
type: improvement
status: wontfix
priority: normal
provenance: other
source_ref: taskfleet:01m8r3ke1j92wz6myj11768xfj/production-side-stripes
originating_run: 01m8r3ke1j92wz6myj11768xfj
originating_run_kind: spinoff
closed: 2026-12-01
---

# Replace the remaining side stripes in production

Replace the eight temporary side-stripe exceptions with the agreed soft background and full 1 px state border. Preserve state recognition and multiplayer author recognition without relying on colour alone.

Paths below are relative to `web/src/`:

| File | Selector | Existing purpose |
| --- | --- | --- |
| `components/Settings.css` | `[data-settings-row][data-hit]` | Search hit |
| `components/Switcher.css` | `.ah-switcher [role="option"][aria-selected="true"]` | Switcher selection |
| `components/ServerBrowser.css` | `.sb-card[data-state="control"]` | Browser control state |
| `components/Multiplayer.css` | `.ah-mp-message` | Message author colour |
| `components/RiskyFeatures.css` | `.rk-member[data-on] .rk-allows` | Risk marker |
| `components/InstructionsEditor.css` | `.ie-added` | Added instruction |
| `app/StorageBreakdown.css` | `.ah-sb-tag-live` | Storage source |
| `components/AgentNoteStep.css` | `.an-thread blockquote` | Accent-coloured quotation |

Remove each named exception in `scripts/side-stripes.mjs` as its replacement lands. Verify affected views in all themes and run their focused checks. Neutral quotation guides, meter ticks and disclosure icons are not part of this replacement work.

## Decisions

### 2026-12-01T06:39:38Z · @jari

(via conductor) Jari 1.12.2026: the multiplayer message keeps its author-colour stripe for now; prototype how the author is presented.

## Resolution

### 2026-12-01T06:45:44Z · @issuectl

No mechanical side-stripe replacement campaign: decorative stripes remain discouraged as design guidance, while stripes that carry information are acceptable. Multiplayer author presentation is being prototyped separately.
