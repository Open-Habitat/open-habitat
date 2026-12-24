A workspace offers the text editor while the site rule pauses the saved VS Code choice. The editor says why, and Settings show the saved choice as paused. Restoring the rule makes the saved choice available again on desktop without an account preference write or an automatic switch away from a text document already open. Phones keep using the phone editor as before.

The 1440 px and 390 px Chromium regressions did not find the paused choice before the fix. Both pass after rebasing onto main, as does the disconnected-workbench regression: the fallback opens a file, an already open text document stays open when VS Code returns, and the original workbench survives until explicit restart. Live installation testing remains.

## Decisions for later review

- Keep the saved choice; forcing a preference write would lose intent when the rule returns. Keep any disconnected workbench out of sight, not destroyed, while the person opens the fallback. Adopt the restored choice on the next opening, rather than tearing down an open text document.
