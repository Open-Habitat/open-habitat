# Result

Kimi Code and Qwen Token Plan are shown as subscriptions with a key in AI Settings, as personal choices in onboarding, and as connected routes in the model picker. Each route says it is for the person's own interactive use. Qwen shows the plan and region together, and a second plan in the same region requires removing the current key first.

Shared site keys, administrator-selected onboarding suggestions and Habitat's title, icon and recap helpers keep their existing exclusions. Saving one of these keys does not automatically change Pi's default. No new limit on scheduled runs or delegated workers is enforced here.

## Checks

- Web lint, TypeScript, unit and component checks passed (2,568 tests).
- Four focused Chromium specs passed three times with reply jitter and two workers (18 browser and two lab cases per run). They cover connecting both subscriptions, Qwen's same-region conflict and distinct-region connection, both providers in the ordinary picker and the personal AI step, and their absence from shared-key and recap choices.
- Checked the updated Explain cards at 1440 and 390 CSS pixels in Finnish and US English; the lab also confirms Save waits without writing. Synthetic captures: `/var/tmp/agent-keep/expose-interactive-only-routes/explain/`. The generated UI guide check and its tests passed.
- The gateway package passed, including rejection of subscription keys on the shared site-key write path. Focused native daemon tests checked the pinned Pi registry, key saves and normal model availability, the shared background-model policy, and recap settings. The queued full daemon run was stopped before it started in favor of these focused tests.

No whole browser suite, clean gate, live provider accounts, or actual provider calls were used.

## Decisions for later review

- **Qwen regions:** offer both personal and team editions in both regions, rather than hide Singapore Team based on the earlier Beijing-only documentation. Alibaba documents [Singapore Team](https://www.alibabacloud.com/help/en/model-studio/token-plan-team-overview) and [Beijing Team](https://help.aliyun.com/zh/model-studio/token-plan-team-overview) separately, as it does [Singapore Personal](https://www.alibabacloud.com/help/en/model-studio/token-plan-personal-overview) and [Beijing Personal](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview). The links follow the selected region and plan; the Pi endpoints are unchanged.
- **Starting choice:** prefer Beijing on a mainland China server and Singapore elsewhere, with the personal plan first when both are available. Settings starts on a non-conflicting plan when there is one, rather than opening on a blocked plan after a successful connection. The person can still inspect either region and see why a conflicting plan is blocked.
- **Site suggestion:** retain the existing administrator choices rather than widen the site configuration to recommend subscriptions restricted to personal interactive use. People can choose either plan themselves in the onboarding list when their server's model world offers Chinese routes.

## Review

Focused self-review of route visibility, key validation against the existing registry, the Qwen conflict path, and the difference between interactive and recap pickers. No changes to the API contract, sessions, daemon state ownership, credential writes or authorization boundaries. The native registry and helper rules are unchanged.
