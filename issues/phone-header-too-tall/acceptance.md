# Phone conversation header acceptance — December 7, 2026

The five-row header did not recur in the tested phone layouts. The header was
56.375 CSS px tall at all four sizes, and the transcript had more than half of
the viewport height. One action interaction failed at 360 × 640: an open
Details popover blocked the terminal's Back button. That defect was reproduced
and filed separately as `phone-details-blocks-terminal-back` (untriaged, no lane).

## Setup and measurements

Tested `d1628eeaf64c29be43a77c075d05aaf646608f03` with Playwright 1.63.0 and
headless Chromium 153.0.8010.12. The lab served a fresh production web build
(entry assets `index-JbQBgDX2.js` and `index-C2PX_WYj.css`), backed by the local
synthetic host with fake GitHub sign-in and fake Pi. All runs used
`./scripts/test-focused.sh --area browser` and the repository's shared lock
(`/var/tmp/open-habitat-browser-suite.lock`). The measurement cases used touch
and mobile emulation, device scale factor 2 and reduced motion.

Measured bounding boxes after sending one synthetic message and receiving its
reply, with the menus closed and no keyboard. Percentages use viewport height.

| Viewport (CSS px) | Header height | Transcript height | Transcript share | Composer height |
| --- | ---: | ---: | ---: | ---: |
| 360 × 640 portrait | 56.375 (8.8%) | 483.625 | 75.6% | 88 |
| 390 × 844 portrait | 56.375 (6.7%) | 687.625 | 81.5% | 88 |
| 640 × 360 landscape | 56.375 (15.7%) | 207.625 | 57.7% | 84 |
| 740 × 390 landscape | 56.375 (14.5%) | 237.625 | 60.9% | 84 |

At all four sizes the title, facts trigger, actions trigger, latest reply and
message input were fully in view. The document had no horizontal overflow;
the header, transcript and composer did not overlap. These are measurements
of the current build, not a before/after comparison against the reported pilot.

## Actions and regressions

- **Existing tests: 9 passed.** `lab-phone-header.spec.ts` (2) checks the
  ≤64 px header at 360 and 390 px, the facts and actions menus, dismissal and
  focus return, and scoped axe checks in light and dark.
  `lab-phone-header-content-peeks.spec.ts` (2) checks that scrolling content
  does not show through the header. `phone-composer-keyboard.spec.ts` (4)
  checks swipe regions, emulated keyboard/viewport changes and the latest turn
  in two Chromium device profiles. `browser-conversation.spec.ts` filtered by
  `phone archives directly` (1) verifies that archiving returns to the workspace.
- **Supplemental lab check: 4 passed on the final run.** At each size, taps
  opened Git, Context, the model picker, Details and the terminal, and the
  workspace shortcut returned to the workspace. The action menu entries for
  workspace, editor, terminal, recap, retitle, archive and details could be
  scrolled fully into view and passed center-point hit-testing. This does not
  assert that every action ran: editor, recap and retitle were not invoked.
- **360 × 640 exception.** Opening the terminal while Details was still open
  made the Back tap time out. A separate run confirmed browser hit-testing
  reached Details instead of Back. Reopening the actions menu and toggling
  Details off made Back tappable. The final run explicitly checked both the
  interception and the workaround at 360 × 640; it closed Details before
  opening the terminal at the other sizes. The first supplemental attempt
  also had two portrait setup failures when it read the snapshot before the
  fake sign-in completed; subsequent runs waited for an authenticated snapshot.

## Limits

Landscape used fresh emulated viewports within the phone breakpoint, not a
physical rotation or wider desktop-mode landscape. No iPhone/Brave or Safari
engine, real browser chrome, safe-area insets, or native keyboard was tested.
The scratch spec was not committed. No full gate, live accounts, product edits,
deployment or push. The original issue remains in `testing`.
