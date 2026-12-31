---
created: 2026-12-31
updated: 2026-12-31
type: improvement
reporter: jari
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# Microsoft setup guide: gaps found in two real setups

_Source: chat:2026-12-31/first-own-site-setup_

## Description

Gaps in the Microsoft setup guidance found in the guided setup of one site and the consent round of another; the Entra part took about 25 minutes.

- *Assignment required* is under Enterprise applications and *API permissions* under App registrations. The guide does not say that they are two places for one app.
- Entra's new *Authentication (Preview)* view does not match the steps in `docs/operations.md`: adding the *Mobile and desktop applications* platform needed the old view.
- Outlook blocked the server's public certificate as a `.cer` attachment; zipped it went through. The certificate could be downloaded from Habitat's own settings by the administrator who needs it.
- After an administrator consents, Microsoft shows its `nativeclient` page with a phishing warning and "This is not the right page". The administrator thought the consent had failed. The text beside the consent link should say what they will see and that it is normal.
- Pressing the Microsoft 365 card gave no sign for a moment, and it looked stuck before it opened.

## Acceptance Criteria

- [ ] The guide and the setup wizard cover the first four, checked against Entra as it is now
- [ ] The card shows at once that it is opening
