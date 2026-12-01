# Result

The seven features are ordinary features, not opt-ins. Their catalog entries,
Settings/search switches, feature checks and experimental descriptions are
removed. No authority boundary or dependency changed.

## Defaults and decisions

- The composer's first-model picker uses the single list; the unused `empty`
  picker path is gone. Provider-specific settings still use their own picker.
- Scheduled wakes always use the chip. `PendingWakeBar` remains because it is
  the chip popover's content, not an alternative off-state presentation.
- Replies to messages, views and files are available under the existing control
  rules. Native target resolution, excerpt validation, duplicate handling and
  refusal of agent-originated `reply_to` remain intact.
- Conversation dates, message times and durations are always rendered. Date
  separators are excluded from message-indexed reading/search anchors in both
  live and read-only history; the timestamped native fixture covers this.
- The personal server browser is offered only when its runtime is installed.
  Missing Chrome/TigerVNC still means no rail entry and `browser_unavailable`
  on start. Viewing/control and participant isolation are unchanged.
- SSH-config discovery and saved host choices work by default. An unreadable
  preferences file now refuses a config action with `preferences_unavailable`
  (503), not the removed `feature_off` response.
- Sound arbitration and activity reporting always use the active device;
  the person's existing sound preference remains authoritative.

No preference migration is needed. Valid native preferences retain retired
true-valued keys without affecting behavior; API-level false choices remain
accepted and remove the saved key. Default-path and retired-choice tests cover
this. The synthetic Pi companion now runs without the retired reply opt-in so
view/file notices exercise the native reply path by default.

## Independent review

`llm-review` finder (claude-fable-5-2), followed by `assess-findings`: three
confirmed regular-impact findings, all fixed:

1. Read-only history still counted date separators in three anchor lookups.
   All seven anchor/search sites now share the date-excluding row query;
   continuation rows also identify their kind.
2. The picker lab spec still used the removed picker IDs and audit selector.
3. Schema/operator descriptions and two comments still described removed
   experimental switches. Corrected and regenerated contracts.

Independent verifier (gpt-6-astra) checked the fixes and daemon/contract scope
at `4b32f0477`: no remaining must-fix or unresolved finding. In particular it
verified native reply admission, per-user/session browser authority, runtime
availability, retired-key acceptance and generated schema fingerprints.
Review transcripts and the assessment are retained with the local evidence,
not committed. Performance-corpus logging was omitted because it pushes.

## Verification

Evidence directory: `/var/tmp/agent-keep/graduate-seven-experimental/`.

- Focused web static/type/lint/unit/component checks: 278 files, 2,381 tests
  passed (`web-reviewed.log`).
- Contract generation drift check and validation: 115 schemas, 192 fixture
  files, 45 scenarios passed (`contracts-reviewed.log`).
- Race-enabled CLI package passed (`cli-reviewed.log`); experimental catalog
  and reply-block packages passed (`experimental.log`, `replyblock.log`).
- Changed daemon feature tests passed (`daemon-focused.log`, `reply-final.log`).
  The full daemon package then passed under the race detector in 427.734 s
  after integration (`daemon-final.log`).
- Nine feature/settings browser specs repeated three times: 138/138 passed
  (`browser-final.log`).
- After the review fixes and integration, timestamped history, message/view/file
  replies and context-ring specs repeated three times: 39/39 passed
  (`browser-reviewed.log`).
- Additional model-picker callers: conversation-context and English shell
  coverage passed three times; four selected conversation/model-control cases
  passed three times (12/12, `model-conversation.log`).
- Explain coverage: 36/36 passed across three repetitions (`explain.log`).
- Picker and adaptive-rail lab coverage: 27/27 passed across three repetitions
  (`lab-reviewed.log`). Phone/light and desktop/dark picker screenshots were
  also inspected; they fit without clipping. Selected synthetic captures are
  retained under the evidence directory's `visual/`, outside git.
- Real Chrome/TigerVNC keyboard, frame/close and popup journeys: 5/5 passed
  (`native.log`), without experimental setup.
- Project View validation and `git diff --check` passed.

The initial broad daemon run found the separately repaired scheduler-fixture
race; the additional context-ring run found the separately repaired reconnect
backoff defect. Both fixes were integrated from the source branch. The final
context-ring repetitions and full daemon revalidation above pass.

The whole browser suite, packaging gate, clean gate, deployment and real-account
pilot testing were not run. No push was made. A Finnish seven-feature checklist
entry was committed in the private development repository, explicitly marked as
awaiting release. This issue is ready for product testing once merged.
