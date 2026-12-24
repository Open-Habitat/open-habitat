# Result

The organization sign-in button uses the same browser return-path filter as GitHub. From `/workspaces/new` it requests `/workspaces`; the gateway allowlist and the conversation-link handoff are unchanged.

**Evidence.** The new browser case failed before the fix: the browser stopped at `/auth/oidc/start?return_to=%2Fworkspaces%2Fnew` instead of reaching the workspace list. Both cases in `oidc-sign-in.spec.ts` passed after rebasing, including signing in again to the existing account. Web static checks, type checking, and all 2,810 unit and component tests passed. The browser test uses the synthetic OIDC provider, not a live organization account.

**Decisions for later review.** Reuse `safeRoute` rather than maintain another list or add the form to the gateway allowlist. The workspace list is an existing valid landing and the two providers now choose it the same way.
