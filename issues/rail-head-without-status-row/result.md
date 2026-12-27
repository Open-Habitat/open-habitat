# Result: one sidebar action row

- New conversation and the fold control share one row. Folding keeps both within reach. The phone drawer uses the same pairing with its own close button.
- The sidebar no longer repeats the connection state. The existing page warning has the same grace, hold, and retry action, and stays visible above an open phone drawer. Recovery from a visible outage is announced to assistive technology without adding a visible success row. Missing or partial catalogue data keeps its specific retry in the status bell, even on the folded desktop rail.
- Home moved into the account menu with the server name. It still opens the arrival destination without marking the remembered conversation read. The tab title includes the server name, including when a conversation asks for attention.

## Verification

- The focused synthetic lab run passed all 13 cases. `/var/tmp/agent-keep/rail-head-without-status-row/` has 96 screenshot/HTML pairs at 1440, 1280, 900 and 390 px: light and dark, open and folded (closed drawer on phone), connected, broken and reconnecting, in Finnish and English. `actions-*.png` are the contact sheets. The actions line up and the full labels fit at every width; the phone warning and retry stay above the drawer. Four `home-explain-*` pairs verify the matching card and its action at desktop and phone widths.
- Early captures exposed the pre-existing clipping of folded place names, filed as `@folded-sidebar-clips-place-labels`. The places and the unrelated English Workspaces heading on the phone were fixed independently before the final captures (`c0dd608fb` and `13e817961`).
- Ordinary browser: 255 passed, six existing opt-in native-editor and capture cases skipped. This covered all changed ordinary specs, rail journeys, reconnect and catalogue recovery. The two Home cases and the editor spec (20 passed, three native-editor opt-ins skipped) also passed after rebasing over related changes.
- Lab browser: 93 passed on the first broader run. The two failures were addressed by preserving the Settings → Server administration keyboard order and exercising real overflow in the short phone drawer without relaxing its room checks. Both passed in the 21-case rerun, which also captured the final visual matrix. The rail-head and ordinary Explain-mode specs passed together after rebase (23 passed, two opt-in cases skipped).
- Focused web: Biome, TypeScript, 3,131 unit/component tests and generated-reference check passed.

## Changelog

- New conversation and the sidebar fold button now share one row. Connection problems appear once in the page warning, and Home is in the account menu.
