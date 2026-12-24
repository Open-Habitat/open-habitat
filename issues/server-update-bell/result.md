# Server release notice: verification

**After graduation (f0f82d4fa):** the administrator notice no longer needs
an experiment. Skip the opt-in below. The publication check remains advisory;
it cannot attest to a machine's upgrade readiness.

## Original experiment

As an administrator, turn on **New server releases** in **Settings → Experimental features**. A newer published version appears in the existing bell. **Server administration → General** shows the last check and provides a way back to details and a way to restore a hidden notice. Reminders use the browser's calendar; snoozing or hiding affects only that release in that browser. The experiment is off by default.

The notice compares the running version to a public publication, not to an upgrade manifest. It cannot verify the predecessor or run a host preflight. **Prepare update** offers advice and a link to the named release's operator guide, plus the two follow-up questions from Kello: a sample maintenance message, and what to do if the browser stops responding during an upgrade. The answers are local to the dialog; they cannot send a message, ask a model, approve maintenance or start an upgrade.

## Evidence

- Gateway tests with a synthetic release source and a mapped synthetic daemon exercised authentication, the current role, the confirmed switch, the real v1 HTTP response schema, prerelease ordering, bounded pagination, in-flight coalescing, failures and retry backoff. The release-specific Go race suite and contract checks passed.
- All 12 cases in the focused Chromium run passed (`server-release.spec.ts`, `status-bell.spec.ts`, `settings-experimental.spec.ts`). They cover off and ordinary-user behavior, newer/current/unknown/offline/invalid data, tomorrow in browser time, reload, per-release hiding and restore, and a draft surviving details and preparation. The focused run also checks the bell and dialog with axe; it uses intercepted release replies, not GitHub or a running installation. The eight targeted web unit suites passed (272 tests), as did the web static and type checks.
- Compared the production bell at 1440 and 390 CSS pixels with Kello (variant 1). It keeps the notification in the header and leaves the composer in place. The controls wrap on the phone. The notice links to release notes rather than importing unverified release prose. Checked details and Explain mode in Finnish on a phone and English on desktop. Explain mode identified the bell and blocked snoozing.

The broader gateway suite still hit the checkout fixture's `checkout_unavailable` error, reproduced on the unchanged base. The broader web suite hit a PDF-worker path refusal with linked dependencies and a worker-view timeout; the full gate was not green. UI-reference generation already had unrelated drift on the base, left out of this change. No live release lookup, deployment, host preflight or upgrade was tested.

## Preparation follow-ups

The final `server-release.spec.ts` run passed all 15 Chromium cases across three repeats (two workers, up to 60 ms reply jitter, 60-second test budget). It checks keyboard activation and focus retention, switching answers, and returning to the same release details. It also checks Explain mode, dialog fit and axe at 1440 px in English and 390 px in Finnish. The gateway, daemon and release contract are unchanged.

Biome and TypeScript passed. The first web test run timed out in the existing read-only history-position test; that test passed in isolation and the full Vitest rerun passed all 2,699 tests with three workers. A broader Chromium repeat at the standard 30-second budget passed 32 of 36 runs; the other four timed out in the long bell journey and the unchanged Experimental features and status-bell specs. No clean-gate receipt was attempted.
