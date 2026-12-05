# Result

Workspace creation supplies the legacy reconnect action only after the site is known to use GitHub sign-in. Local sign-in and an unresolved site configuration do not offer it. Local directory creation and the existing repository sources remain available. No authentication route, credential flow or GitHub integration was changed.

## Verification

- `./scripts/test-focused.sh --area web`: passed, 286 files / 2,465 tests.
- `./scripts/test-focused.sh --area browser --spec agent-instructions.spec.ts --spec local-sign-in.spec.ts --spec github-card.spec.ts --tag '@first-login|@agent-instructions'`: eight cases passed, three consecutive runs with two workers and focused reply jitter.
- The local-mode case observes no GitHub authentication request, checks the absent reconnect action and retains directory creation. The GitHub-mode case presses the reconnect action and observes the expected reconnect request.

Browser evidence uses disposable synthetic identities and the real gateway/daemon handlers, not a live installation or separate-UID isolation. No release or deployment was performed.
