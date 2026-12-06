# Microsoft and Google account Connect openings

Rank 2 of the dialog inventory for the December 4, 2026 cleanup. Run `01m96bm7rmv7z47crhdfs4c0d8`.

The existing integration modal keeps the access choices, per-service read/write details, and selected-level warning before Continue. The warning now distinguishes the access Habitat requests from the access the provider grants. Microsoft still names the chosen organisation where applicable and keeps the guest sign-in guidance.

The opening no longer walks through the sign-in handoff. Microsoft shows the work-account approval hint at the device-code step; Google already explains the handoff and return address at the provider-tab and paste steps. The existing grant summaries and refusals still report the result. Authentication, scopes, consent behavior, server configuration and other providers are unchanged.

## Verification

- `scripts/test-focused.sh --area web`: Biome, TypeScript and all 2,466 Vitest tests passed.
- `scripts/test-focused.sh --area browser` with `integrations.spec.ts`, `google-personal-accounts.spec.ts` and `microsoft-organisations.spec.ts`: all 20 passed in isolated Chromium under the browser lock with two workers. This included level selection and changes, the Microsoft device-code and organisation flows, and Google’s opening at 390 and 1440 px in Finnish and US English, followed by its simulated provider handoff and return. The first attempts stopped before exercising the UI because the Pi SDK fixture and pinned Chromium were missing from their default locations; the passing run used the locked SDK dependencies and an existing pinned Chromium cache.
- Locked Chromium repeat (`--repeat-each 3`): all 9 repetitions of the three changed cases passed.

No prototype, live provider interactions, push or deployment. The parent issue remains open for the other dialog work.
