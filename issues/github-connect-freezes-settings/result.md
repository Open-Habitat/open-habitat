# Result

## Reproduction

A synthetic passkey site reproduced the reported symptom in Chromium on both `v0.3.0` and `c6ca27dd4`: the Settings pane stayed visible and inert, with no dialog in the viewport. The invisible dialog was in the DOM and held modal focus. Its portal used an overlay class with no stylesheet rule; the dialog had no dialog surface class either. Ten consecutive animation frames still ran with the start reply held or unanswered. This was an invisible modal, not a blocked main thread, and the same markup could hide consent before any start request. We did not reproduce on the original Mac or installation.

Holding the start reply kept the old Cancel button disabled and Escape ineffective; allowing the reply through eventually produced a code. Dropping the reply after admission recovered the existing code, but still left it outside the viewport. Leaving the request unanswered gave the old client no exit. Reloading while the native attempt was still `starting` brought the invisible modal back. A slow synthetic `gh` eventually offered a code; a missing executable or a process that tried reading noninteractive stdin reached the old error dialog, also outside the viewport.

## Repair

The dialog now uses the shared visible modal. Every phase has a way back to Settings. The start gives immediate feedback, bounds the wait, checks for an admitted attempt after a lost reply and offers an explicit retry. The daemon also releases a native login that does not reach a code, without shortening the time the person has to approve a displayed code.

The local conversation used the GitHub OAuth handoff state, which always says disconnected for local identities. It now rechecks the same native code-host account as Settings on entry and return, even if a read from before the terminal sign-in is still in flight. This does not start GitHub OAuth or add a network probe to each conversation snapshot. The existing native account checks still apply; this does not add support for keyring-only, ambiguous or differently configured `gh` accounts.

## Verification

The synthetic PNGs and static HTML twins are under `~/.local/state/oh-conductor/proto/github-freeze/` (`v0.3.0/`, `main/`, `fixed/`). Twenty-three focused Chromium cases passed. The regressions check that the dialog is in the viewport and receives hits, not just that it exists. Nineteen repeats passed with `OH_CPU_THROTTLE=4` and `OH_REPLY_DELAY_MS=250`: four each for held start, reload, and the two approval reads, plus three for a terminal sign-in overtaking a stale account read. The focused Go integration checks and the fast web checks passed; the latter used two Vitest workers after the known, unrelated read-only history return test failed under parallel load.

## Changelog

- On local sign-in sites, GitHub's connection dialog is visible and can always be closed or retried. Settings and conversations recognize a supported GitHub CLI sign-in made in the terminal when you return to them.
