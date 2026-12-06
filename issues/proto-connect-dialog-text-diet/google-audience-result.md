# Google server app audience opening (rank 3)

The two radio cards now give account eligibility and practical tradeoffs in one paragraph each. The organization choice still describes the Workspace boundary and the absence of a warning or cap. The personal choice still shows the warning, lifetime cap, privacy and domain requirements, and possible blocks on work accounts. The opening explicitly says that Habitat neither saves the choice nor changes Google's settings.

The exact Console settings remain where the admin uses them: Internal or External under Branding, and In production under Publishing. The small-group example stays under Publishing rather than appearing twice. For an existing app, the check link is still available before choosing. The Internal check stays on the organization branch because that branch ends at Done without another step.

No change to the choices, navigation, consent, confirmation, credential writes, or sign-in. No prototype, live provider, or shared generated files changed.

## Verification

- `scripts/test-focused.sh --area web`: passed, 2,466 tests.
- `scripts/test-focused.sh --area browser --spec google-personal-accounts.spec.ts --spec server-integrations.spec.ts`: passed, 8 cases using synthetic providers.
- `google-personal-accounts.spec.ts` with `--repeat-each 3` under the browser-suite lock: 12 passed. Covers Finnish and US English, desktop and phone layouts, keyboard choice, axe, the later setup guidance, and no integration writes from the existing-app guide.
