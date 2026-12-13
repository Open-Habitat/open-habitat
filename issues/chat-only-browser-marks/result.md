## Delivered from round 1

- Settings › AI shows the consequences before saving a chat-only default. The preview names the person's schedules and distinguishes an explicit schedule model, a workspace model and a schedule that might inherit the new default. The existing default is not written until confirmation. After saving, the Settings row retains a link to each potentially affected schedule.
- The shared model list, model chip and AI connection surfaces mark chat-only routes from the registry metadata. A chat-only model stays selectable for chat; the conversation picker explains that choosing it there does not change the default or move work already running. Settings shows the plan's allowed and excluded uses before connecting. Model recovery stays conversation-only for a restricted replacement rather than making it the default without a forecast.

## Remaining (issue in progress)

- **Viestissä:** render the refusal in the owning conversation and offer eligible models as replies for that one worker or helper round, not as writes to any default.
- **Helper's blocked round:** give it the distinct mark and link back to its refusal, keeping the previous report and work visible.
- **Agent guidance:** ship the instructions to branch on `model_interactive_only`, say what did not start and what still runs, and ask before choosing another billing route.

**Step 1 delivered:** the core pins Taskfleet 0.28.0 (state schema 3). The resolver records the refused pair, chat-only reason, model source and eligible alternatives alongside the unchanged refusal code and sentence. The worker inventory exposes the structured refusal, Taskfleet's selected harness/profile and launch occurrence, and recent refused helper rounds after a successful retry. A refused create has refusal facts but no worker row. The next step can use those facts without parsing localized output, guessing from today's default, or storing a second copy.

## Decisions for later review

- **Name the model source only as precisely as the launch tells us.** Workspace and account defaults are distinct. Taskfleet's resolver request merges a bare, qualified profile flag and a caller-supplied fallback into identical argv; the browser gets `profile_or_explicit` rather than a guess. A resumed Pi round reports the model seen in the session. A Claude Code gateway refusal does not suggest Pi models or imply that another Claude alias changes the gateway.
- **Treat alternatives as observations, not promises.** Offer only a bounded set that the native offline catalog and the worker's policy accept at refusal time. If the read fails or times out, retain the refusal with no suggestions. A later selection still needs a fresh launch check.
- **Keep refusal history out of the worker count.** Use a separate optional field in the same conversation-scoped inventory, with Taskfleet's existing history window. Initial refusals must not masquerade as runs the person can adopt or open. Existing nested-run attribution is unchanged.
- **Forecast conditionally.** Pi's workspace-native project settings can still override the account default. Neither the schedule list nor the resolved `pi_native` source says whether a project overrides it. The preview therefore names potentially affected schedules without declaring they have already paused. The daemon remains responsible for checking each actual launch.
- **Keep the controls' existing scopes.** The conversation picker explains its conversation-only choice; the deliberate account-default change lives in Settings. The prototype's additional “Also make default” action is not part of this picker-mark delivery. Adding that action should reuse the confirmation rather than make ordinary picker dismissal change the default.
- **Allow an explicit choice after a read failure.** If the schedule list or workspace preferences cannot be read, explain that the impact is unknown instead of reporting no affected schedules. Saving a valid chat default does not depend on schedules being reachable.

## Independent review and assessment

Routine review with a finder and independent verifier: this delivery changes default-choice consent and presentation, not launch policy or authority. Three findings were fixed: recovery could bypass the preview, a closed chooser hid a refused save, and the preview could appear below the visible list. The existing workspace-specific default is outside the account forecast; its picker now warns of the restriction. No review finding was filed. Evidence: `/var/tmp/agent-keep/chat-only-browser-marks/`.

## Verification

- Focused web static, unit and component checks passed (2,593 tests before rebasing, 2,601 afterward). An untouched worker-view test timed out in initial runs; it passed in isolation on the source branch and the full focused reruns at lower concurrency passed.
- Five selected browser specs passed (28 tests) with two workers. The two touched ordinary specs passed two further runs with different reply seeds (15 tests per run) and passed again after rebasing. The touched Explain cases passed three focused runs (four cases per run).
- Storybook build, scoped UI-reference generation, UI-reference packaging fixture, and Project View validation passed. No Go code or wire contract changed. Neither the full browser suite nor a clean gate was run.

## Taskfleet 0.28.0 handoff (step 1)

- Upstream release verification matched all four publication targets. Both Linux release archive digests and the regenerated Taskfleet lock record matched. The amd64 core build passed runtime closure verification, and the product packages passed `verify-release.sh` for amd64 and arm64. The amd64 verifier cannot run the arm64 binary to check its embedded identity.
- The released Taskfleet exercised a refused create, a refused child inheriting its parent's resolver, and a refused resident round. After a successful retry, the resident's history still contains the original refusal and the current refusal is clear. The focused Go race run, contract validation, browser type and unit checks, and named-workers browser spec passed. No live installation or subscription was changed.
- Critical independent review and assessment covered the runtime pin, resolver protocol and browser attribution. It confirmed the manual schema-transition risk. The operator guide now explicitly says that `host upgrade` does not enforce the drain and that older binaries must stop writing before the switch. No host upgrade or worker admission authority moved. Evidence: `/var/tmp/agent-keep/chat-only-browser-marks/taskfleet-028/`.

## Live check

On the synthetic browser host, pick a chat-only model in Settings › AI with both an inheriting schedule and one with an explicit model. Dismissing the preview leaves the old default intact. A refused save remains visible outside the chooser. A successful save returns focus to the control and shows the inheriting schedule's link. In the conversation picker, Kimi Code and Qwen Token Plan remain selectable without writing the account default. No installed account or live subscription was changed. After deployment, try the preview without saving on an account that already has a chat-only plan connected.

Storybook was built and its new surfaces were inspected in Finnish at 1440 px and English at 390 px, light and dark respectively. The synthetic lab checked that the chat-only Explain card targets the badge and fits in both languages at both widths. Synthetic visual material: `/var/tmp/agent-keep/chat-only-browser-marks/storybook/` and `/var/tmp/agent-keep/chat-only-browser-marks/explain/`.
