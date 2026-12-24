# Result: Google and Dropbox access limits

**Rules › Google access limit** offers Full (default), Read only and Off. **Rules › Dropbox access limit** adds App folder only: it can write in that folder but cannot read the rest of Dropbox, so it is an alternative to whole-account Read only. The same values can be declared in `site.json`. Registration is still required; an App folder-only Dropbox installation needs no Full application.

Habitat pauses an incompatible account as a whole, including its managed sync. It does not change the stored grant, remove files or perform a last upload. Settings keeps the account visible, gives the reason and allows removal and explicit sign-in if a permitted mode is available. Raising the rule resumes an otherwise valid login. On explicit sign-in Dropbox keeps unrelated roots apart, including the roots of different App folder registrations.

## Evidence

- Go race checks cover both rule catalogs and transitions, Dropbox registration and reach, actual Google and Dropbox scopes, pending sign-in and commit, an existing agent's integration endpoint, paused folder calls, restoration, and explicit sign-in without a last write. Tests cover a replaced Dropbox app during a managed pass, Google accounts that remain bound to different apps, and a first mirror that resumes after a site pause including after daemon restart. The rules reader, rule publication, gateway, and integration packages passed their focused checks. An isolated smoke test exercised `gog`'s actual named-client and token layout with a synthetic token and the pinned binary; it made no provider call.
- Type checking and 309 focused web unit and component tests passed. Generated contracts and both complete Chinese catalogs passed validation.
- Independent review by GPT-6 Astra and Claude Fable 5.2 confirmed the issuing-app and mirror-resume gaps and verified their fixes. An explicit decision to leave files out now retires a paused first mirror; the Google regression passed. Review receipt: `2026-12-24-llm-review-site-rules-cloud`. The pre-existing risk of overwriting backup versions in repeated new first syncs of the same root was verified with the pinned rclone and filed separately as `@really-grieving-value`, unlaned.
- Four Chromium Rules cases passed at desktop and phone widths in Finnish and US/UK English. The paused Dropbox card case initially mismatched one word in its assertion; the corrected case passed in a one-worker rerun. It verifies removal, explicit reauthorization, separate-root wording and no final upload.
- The exploratory whole-daemon test run reached its time limit. Its relevant applied-rule reader tests passed separately; no full daemon pass is claimed.

## Limits and trial

No real provider account or installation was used. The rule covers what Habitat manages; it does not prevent a native shell command from using a sign-in or enforce an upstream consent limit. A trial should compare a whole-account Dropbox login with an App folder login, switch between the two site modes, and confirm the paused connection is still removable and local-only edits were not uploaded. Repeat with a Full and a Read Google grant and restore Full without reauthorizing first.

## Decisions for later review

- **Treat Dropbox reach as distinct from the ability to write.** A rank would let one of Read and App folder imply the other. Compare the issuing application and root as well as actual scopes; do not treat an unrecognized permission as read-only.
- **Retain grants at pause and require an explicit sign-in to change one.** Relabeling the old token would misstate permissions. If a valid new login is requested, the ordinary provider-specific revocation applies, but a paused old connection never runs a last upload.
- **Authorize managed work at dispatch and reuse the catalog owner for longer-lived sync.** A new watcher service or credential store is not needed. A transfer checks for rule or app changes while it runs; the catalog also reconciles without a browser visit. A mirror paused during copying can resume the approved choice; a refusal before size and quota admission needs another choice rather than starting an unmeasured copy. A native command an agent already knows remains a shell command, not a mediated integration call.
- **Keep distinct Dropbox roots and backups.** Reuse the old root only for the same app; the unqualified legacy directory is not assumed to belong to a new app when it already holds files. Keep the person's earlier files rather than moving them into a new sync. A retried initial mirror writes new backups alongside the earlier ones instead of overwriting them.
- **Bind Google Read sign-ins to native gog clients.** A shared credentials file alone cannot prove who issued each token. Reuse gog's existing named-client association instead of keeping a second connection record. A legacy grant without verifiable binding needs explicit sign-in before it can continue under Read.
- **Use the existing default-off Rules settings experiment.** It controls the editor, not compliance with an applied rule. A site with no rule keeps Full, and the change preview does not guess an account count.
