# Published site guidance in native Pi

Terminal sessions and Taskfleet Pi workers that resolve to Habitat’s shipped `pi` launcher now read the same validated site-rules publication as browser Pi. No personal Pi settings are changed. A personal `pi` earlier on `PATH`, an explicit path to another Pi binary, or another harness does not get the guidance automatically. The text is guidance, not an access check or a way to detect or block material. Editing it does not push an update to running Pi processes.

## Verification

- Built the host archive and verified it with `scripts/verify-release.sh`. Built the separate Linux amd64 core archive and checked the launcher and extension against its inventory, including digest, component and mode.
- `scripts/test-native-site-text.py` used the packaged host executable and extracted core runtime in private mount and network namespaces. Real Pi sent Habitat → published text → personal addendum and instructions → workspace `AGENTS.md` to a loopback model. The first launch used the Taskfleet-shaped `--session` argument; the second was an ordinary terminal launch under a distinct UID that could not read the first workspace. The second request had the shared site text but no first-user instructions. Pi still worked when the snapshot became writable, without including its text. This did not run Taskfleet orchestration or deploy to a site.
- Focused race-enabled Go checks passed for the installed reader and the daemon’s native Pi and launcher/trust tests. The broader daemon suite was stopped in favor of those targeted cases; no full-suite pass is claimed. TypeScript checking passed. The site text and experimental settings browser specs passed with two Chromium workers and request jitter, including three repeats (18 cases).
- Independent Astra review, with one continuation for the exact diff, found no defects to fix. One finder was proportionate because the change reuses the already-public snapshot under the caller’s UID, without changing publication authority, workspace trust, or access. The findings assessment was empty. Verified receipt: `2026-12-21-llm-review-site-text-native-agents`.

## Decisions for later review

- Do not override personal binaries or configure other harnesses for the person. Revisit coverage for a named harness only if its supported launcher can add prompt guidance without taking over the person’s configuration.
- The standalone launcher uses a short Habitat guide, not the browser-owned guide’s conversation controls. Keep the published text common; add native instructions only when they describe a capability the native session actually has.

## Live trial for the conductor (not run)

On an approved disposable site with the matching host and core builds, publish a synthetic sentence in **Settings › Onboarding**. In a terminal, confirm `command -v pi` resolves to the shipped launcher, then start a fresh Pi and a Taskfleet Pi worker whose profile also resolves to that launcher. Check the actual model requests against a synthetic provider, then edit the sentence and repeat with fresh launches. Clear the publication afterward. Keep the deployment trial separate from the already-passing core-launcher proof.
