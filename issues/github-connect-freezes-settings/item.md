---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: testing
priority: high
preparation: ready
lane: unlaned
---

# Connecting GitHub can freeze the Settings page on a local sign-in site

_Source: chat:2026-12-31/first-own-site-setup_

## Description

Reported from the guided setup of a site with local sign-in (0.3.0, a Mac browser). *Settings › Code hosts › Connect to GitHub* froze the whole Settings page. No window appeared and reloading the page did not help. The daemon and the gateway logged neither a GitHub request nor an error. The person got on by running `gh auth login` in the terminal. The report's guess, that the dialog waits for a GitHub sign-in which such a site does not have, is unverified. The browser code of the dialog has not changed since 0.3.0.

Not reproduced yet. Two things in `web/src/app/LocalGitHubSettings.tsx` are worth checking first: while the flow is `starting` the modal cannot be dismissed and nothing limits how long it stays so; and on load an attempt the server still calls `starting` puts the same modal back, which would explain why a reload does not help.

In the same setup, after `gh` was signed in from the terminal, the conversation view went on saying that GitHub is not connected although `git` and `gh` worked.

## Acceptance Criteria

- [ ] The freeze is reproduced and its cause named, on a local sign-in site, with the reply to the start held, lost and never sent, and with an old attempt left on the server
- [ ] The page can always be left and used: every state of the dialog has a way out, and a start that gets no answer ends with an explanation and a retry
- [ ] Reloading never brings back a dialog the person cannot close
- [ ] A person sees what is happening within a second of the press
- [ ] A `gh` sign-in made in the terminal is recognised in the conversation view and in Settings without a new sign-in, at the latest when the page is opened or returned to
