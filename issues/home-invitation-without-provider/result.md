Onboarding lists incoming shared conversations before AI setup. The same incoming list remains in the workspace rail with the experiment off. Joining still goes through the invitation and explicit Join action; the site's required introduction and the shared-conversation rule still apply.

The 1440 px and 390 px Chromium regressions could not find the invitation before the fix. Both pass after rebasing onto main: the recipient can read and send after joining, reload without an AI account, and leave the experiment off. Live installation testing remains.

## Decisions for later review

- Treat accepting an invitation as a choice about that conversation only, not as permission to enable the experiment or start other shared conversations. Reuse the existing list and access checks rather than creating a second invitation source.
