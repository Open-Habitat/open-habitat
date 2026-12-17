# Investigation result

The missing notice was reproduced twice in 20 runs of the original case with six Chromium workers on four CPUs and the original 20× renderer throttle. Both traces show the intended POST receiving and finishing its synthetic 409. The address bar already named the workspace, but the conversation was still on screen when the notice assertion timed out. Both traces show the refusal in the workspace once the throttle was removed; one also shows it briefly in the old view before the workspace-scoped result was applied. The notice was delayed, not discarded or lost in transport.

The archive starts a route transition and sends the write in the same turn. React can still be rendering the old location when the reply is processed. The refusal is correctly scoped to the destination by the address bar, but App hides it until the rendered route matches. Under load that left the user looking at the old conversation without the refusal even though the workspace URL had already changed.

The archive action now commits the departure before dispatching the write. App still owns the feedback, and refusal scope, persistence, dismissal and the test deadlines are unchanged. The new browser case samples the rendered view at dispatch and holds the 409 until the workspace is reached. It failed before the change (the workspace had not rendered at dispatch) and passed afterward, without relying on CPU load to establish the ordering.

The 0.1.21 release candidate applies this archive change to `1dc7fb9a0` without taking the intervening branch changes. Both archive tests, including their transport diagnostics, are identical to the fixed main version. The focused results below do not replace the clean gate on that candidate.

## Verification

- On the integration branch and separately on release candidate `1dc7fb9a0` with only the diagnostics and this patch applied, both cases in `archive-uncertain-refusal.spec.ts` passed 20 times each (40/40 on each tree). Both runs used six workers pinned to four CPUs and the locked Playwright 1.65.0 / Chromium 158. The original case still throttles the renderer 20× and checks the refusal within 15 seconds.
- On the patched candidate, the neighbouring archive and native-history batch passed 27/28, including every archive case. The one miss was the unmodified read-only warm-return case (2.14 s against its 2 s budget); it passed 3/3 in isolation with the same budget.
- The patched candidate passed all 2,704 web unit and component tests with the locked dependencies. The integration baseline also has unrelated red checks in the organizational sign-in catalogs and server access test; those were reproduced on the unchanged branch and are outside the candidate patch.
- The production web build, TypeScript and Biome on the changed files passed. These checks are focused, synthetic evidence, not a clean release gate.
