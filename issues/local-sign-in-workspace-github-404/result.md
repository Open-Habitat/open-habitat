# Result

Workspace creation supplies the legacy reconnect action only after the site is known to use GitHub sign-in. Local sign-in and an unresolved site configuration do not offer it. Local directory creation and the existing repository sources remain available. No authentication route, credential flow or GitHub integration was changed.

## Verification

- `./scripts/test-focused.sh --area web`: passed, 286 files / 2,471 tests.
- `./scripts/test-focused.sh --area browser --spec local-sign-in.spec.ts --spec github-card.spec.ts --tag 'workspace creation.*reconnect'`: both cases passed in three consecutive runs with two workers and focused reply jitter.
- Both cases open New Workspace from the workspace list and the navigation rail. The passkey case sees no reconnect action or GitHub authentication request and can open the directory form. The GitHub sign-in case sees the reconnect action and checks that pressing it starts the expected request.

Browser evidence uses disposable synthetic identities and the real gateway/daemon handlers, not a live installation or separate-UID isolation. No release or deployment was performed.

## Decisions for later review

- Keep the existing provider check from `015cdb4ab` rather than rewriting the picker: both entry points use the same page, and the check already keeps the legacy reconnect out of local sign-in. This follow-up expands browser coverage only. GitHub as a code host after local sign-in remains separate and uses the person's own Unix account and native `gh` sign-in.
