---
created: 2026-12-07
updated: 2026-12-07
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Reproduced in isolated browser acceptance
source_ref: taskfleet:01m981kmpdbnhqtfj8mc5a5661/browser-acceptance:phone-details-blocks-terminal-back
originating_run: 01m981kmpdbnhqtfj8mc5a5661
originating_run_kind: spinoff
closed: 2026-12-07
---

# Phone: conversation Details blocks the terminal Back button

## Description

In a 360 × 640 CSS-pixel touch-enabled viewport, the conversation Details popover can intercept taps on the terminal panel's Back button. The button is visible in the viewport but cannot take the user back to their conversation by touch.

## Reproduction

1. In the synthetic browser lab, at 360 × 640, start a conversation in `aurinkokello` and send a message. Wait for the fake Pi reply.
2. Open the conversation actions menu and tap **Tiedot** (Details).
3. Without closing Details, reopen the actions menu and tap the terminal action.
4. Tap the terminal's **Takaisin keskusteluun** (Back to conversation) button.

**Actual:** The Details popover stays open over Back. Playwright timed out tapping Back because the popover intercepted pointer events. A separate run confirmed that browser hit-testing at the center of the fully in-viewport Back button targets the Details popover. Toggling Details off from the conversation actions menu lets Back work again.

**Expected:** Opening the terminal leaves its Back button tappable without needing to dismiss conversation Details separately.

Observed on `d1628eeaf64c29be43a77c075d05aaf646608f03`, headless Chromium 153.0.8010.12 via Playwright 1.63.0 under the repository browser lock. Synthetic fixture only; not verified on real devices. Found while verifying `phone-header-too-tall`.

## Acceptance Criteria

- [x] On a phone, opening the terminal with Details already open leaves Back tappable. Back returns to the same conversation, where Details can be opened again.
