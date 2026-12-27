# Result

A Claude credential file that still contains an OAuth record but no access or refresh token now produces the refused-sign-in mark (`!`) in the account menu. Usage explains that the sign-in has ended and links to the Claude row in Settings › AI models. That row offers signing in again; a site rule that pauses Claude still blocks renewal without hiding the state.

Habitat observes the native file without modifying it. It does not interpret expiry metadata or second-guess Claude Code when either token remains. A removed file leaves no Usage row; unreadable credentials and other probe failures do not become an ended sign-in. Picker readiness and conversation and schedule model checks use the corrected native login observation. The first-message model choice now uses the same availability check as other conversation starts.

## Verification

- Focused Go race tests passed for credential shapes and unsafe files, completed-attempt reobservation, Usage, and relevant model and schedule callers. Refreshable credentials were synthetic; no provider sign-in or refresh was attempted.
- The synthetic Playwright journey verified the menu badge, Usage explanation, and the link to the enabled renewal control. Focused web tests also cover the paused route. Type checking, contract validation and generated-reference checks passed.
- The wider web run hit the separately tracked editor preview test failure. No editor code or installation was changed.
- An independent Astra review found a Settings visibility issue that was corrected and verified in the continuation. It found no case where the patch would classify a token-bearing login as ended.

## Changelog

- Usage now tells you when your Claude sign-in has ended and takes you to the setting where you can sign in again.
