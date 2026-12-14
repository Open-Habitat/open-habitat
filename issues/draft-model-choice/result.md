## Result

The composer keeps an explicit model, provider, and thinking level in the same tab, scoped to the identity, workspace, and draft. No text is required. An allocated conversation carries the choice on its first send and stops using the draft choice once native history establishes the conversation. A worktree draft carries it on the create request; the allocated worktree then reads its startup choice from the host. A later draft does not inherit it, and workspace and account defaults are unchanged.

## Verification

- The host-backed Chromium regression for the allocated draft failed before the fix: the picker lost Nova when returning from another conversation. It passed after the fix and checked `first_choice` on the first POST and Nova with high thinking in the conversation afterward.
- Both cases in `lab-worktree-agent.spec.ts` passed. The new one checked the empty draft after navigation, the model fields on the worktree create POST and in the host reply, and the absence of the old choice on the next worktree draft.
- The four selected Chromium specs (`browser-conversation`, `model-picker-one-list`, `new-conversation-placeholder`, `refresh-identity`) had 109 passes and two failures. The restart/send case passed on a focused rerun. The warm controlled return case made an extra handoff read; that same failure reproduced on the unchanged browser bundle.
- TypeScript, Biome on the changed files, 41 focused Vitest tests, and project-view validation passed. Browser evidence is synthetic; no production host, live provider, or cross-device behavior was tested.
