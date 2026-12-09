# Result

Classification: **test defect**.

The gate reporters put all 52 failures (49 ordinary, 3 lab) at the same stale assertion. `confirmGitIdentity` waited for a nested heading removed by `f67f5a39b`. It now waits for the onboarding step’s own level-one heading and the panel, then uses the existing button and email checks.

Focused self-review: the stable test ID and heading role check the title without pinning its wording. No other stale onboarding heading or landmark selectors remained. The Git identity region assertions in `github-first-onboarding.spec.ts` are for Settings, which retains its region. No product, session, contract, daemon, or authorization change.

## Verification

- `./scripts/test-focused.sh --area web`: passed (287 files, 2,473 tests).
- Two complete focused browser runs with `OH_BROWSER_WORKERS=2`: each passed 73 ordinary and 18 lab tests. The default Vite port was occupied on the initial attempts; both complete reruns used an alternate `OH_PORT_BASE`. No full gate was run.
- Local verification logs: `/var/tmp/agent-keep/gate-r3-stale-git-identity-helper/`.

### Ordinary specs (`web/tests/`)

- `agent-instructions.spec.ts`
- `first-use-ux.spec.ts`
- `github-denied.spec.ts`
- `github-first-onboarding.spec.ts`
- `github-observation.spec.ts`
- `github-session.spec.ts`
- `github-slow.spec.ts`
- `github-stream.spec.ts`
- `integrations-apple.spec.ts`
- `onboarding-default-repos.spec.ts`
- `onboarding-google-drive.spec.ts`
- `onboarding-notices.spec.ts`
- `onboarding-route-map.spec.ts`
- `pi-onboarding-cancel-race.spec.ts`
- `pi-onboarding-host.spec.ts`
- `pi-onboarding-race.spec.ts`
- `pi-onboarding-restart.spec.ts`
- `pi-onboarding-session.spec.ts`
- `pi-onboarding-slow.spec.ts`
- `provider-login-layout.spec.ts`
- `round4-polish.spec.ts`
- `settings-close.spec.ts`
- `shell-accessibility.spec.ts`
- `site-ai-key.spec.ts`

### Lab specs (`web/tests/`)

- `lab-onboarding-abort.spec.ts`
- `lab-onboarding.spec.ts`
- `lab-outage-account.spec.ts`
- `lab-workspace-icon-setting.spec.ts`
- `lab-workspace-icon-suggestions.spec.ts`

## Decisions for later review

None.
