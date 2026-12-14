# Server release notice: verification

As an administrator, turn on **New server releases** in **Settings → Experimental features**. A newer published version appears in the existing bell. **Server administration → General** shows the last check and provides a way back to details and a way to restore a hidden notice. Reminders use the browser's calendar; snoozing or hiding affects only that release in that browser. The experiment is off by default.

The notice compares the running version to a public publication, not to an upgrade manifest. It cannot verify the predecessor or run a host preflight. **Prepare update** offers advice and a link to the named release's operator guide; it cannot start an upgrade, approve maintenance, or ask a model.

## Evidence

- Gateway tests with a synthetic release source and a mapped synthetic daemon exercised authentication, the current role, the confirmed switch, the real v1 HTTP response schema, prerelease ordering, bounded pagination, in-flight coalescing, failures and retry backoff. The release-specific Go race suite and contract checks passed.
- All 12 cases in the focused Chromium run passed (`server-release.spec.ts`, `status-bell.spec.ts`, `settings-experimental.spec.ts`). They cover off and ordinary-user behavior, newer/current/unknown/offline/invalid data, tomorrow in browser time, reload, per-release hiding and restore, and a draft surviving details and preparation. The focused run also checks the bell and dialog with axe; it uses intercepted release replies, not GitHub or a running installation. The eight targeted web unit suites passed (272 tests), as did the web static and type checks.
- Compared the production bell at 1440 and 390 CSS pixels with Kello (variant 1). It keeps the notification in the header and leaves the composer in place. The controls wrap on the phone. The notice links to release notes rather than importing unverified release prose. Checked details and Explain mode in Finnish on a phone and English on desktop. Explain mode identified the bell and blocked snoozing.

The broader gateway suite still hit the checkout fixture's `checkout_unavailable` error, reproduced on the unchanged base. The broader web suite hit a PDF-worker path refusal with linked dependencies and a worker-view timeout; the full gate was not green. UI-reference generation already had unrelated drift on the base, left out of this change. No live release lookup, deployment, host preflight or upgrade was tested.
