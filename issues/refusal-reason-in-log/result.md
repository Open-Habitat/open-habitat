# Refusal reason in the request log

The existing single `http_request` record now carries the fixed error code of
Habitat's own error reply as `reason`, in both the gateway and the daemon. A
more specific named refusal (for example `quota_cut_record` for a history read)
keeps its reason, and the daemon sends that same reason to the gateway so both
lines agree. Slack's scope refusal also logs its bounded `excess_scopes` names
once in the same record; tokens, messages, file names and other person text
never enter it. Fixed route segments now stay named through a broader allowlist,
except an offered file's own tail, which collapses to `{path}`. The operations
guide tells an administrator how to find a refusal by request id or by person
and time.

## Proof

- `scripts/test-focused.sh --area go --go-package ./internal/diagnostic` passed.
- `scripts/test-focused.sh --area go --go-package ./internal/gateway` passed in
  110.7 s; `scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`
  passed in 71.5 s.
- Focused daemon tests for request records, snapshot phases, history refusal
  reasons, Slack refusal facts and the agent-message buffered reply passed.
- Without the change, the updated Slack journey test in a detached worktree at
  the base commit failed: its 422 line had `route:"/api/v1/{id}"`, no `reason`
  and no `excess_scopes`. With the change it passes with `route:"/api/v1/slack"`,
  `reason:"slack_excess_scopes"` and `excess_scopes:["chat:write","files:write"]`.
- Independent review used Claude Fable 5.2. The first call
  (`56928600779a4501a364c8cc20a14bc9`, receipt
  `2026-12-25-llm-review-refusal-reason-in-log`) found six concrete issues:
  file-offer path tail masking, missing fixed route words, daemon/gateway
  reason disagreement for named refusals, the internal header reaching the
  editor relay, the body-parse fallback, and the buffered agent-reply refusal.
  All six were confirmed locally and fixed, with focused tests for the affected
  paths. A final spot-check call (`1f7bbc93a31249e9ad1edb27353f8140`, receipt
  `2026-12-25-llm-review-refusal-reason-in-log-final-spot-check`) found two more
  route-naming gaps (remaining fixed words and the file-offer `{path}`
  placeholder being masked to `{id}`); both were fixed and the route test now
  covers the representative paths and file-offer tails.

## Limits

- The full `./internal/daemon` package check was started but stopped under
  shared-runner contention and is not claimed as complete; focused daemon
  tests on the affected paths are recorded above.
- No browser spec was needed: no UI, contract or translation changed. The only
  documentation change is `docs/operations.md`.
- The logs still contain the route template and fixed facts, not the HTTP
  status text or any upstream text; a new refusal that needs a cause fact needs
  its own validated fact mapping.

## Decisions for later review

- **In-process response handoff:** error reply writers call
  `diagnostic.Refusal` before writing, and the request middleware reads the
  code from its response-writer record through `Unwrap`. Alternative: parse
  the written JSON error body in the logger. Chosen because a refusal code is
  known at the writer, the reply body is never re-parsed, and each request
  still has one record.
- **Daemon-to-gateway header:** the daemon puts its effective reason in an
  internal `X-Agent-Host-Error-Code` response header; the gateway reads it into
  its own record and strips it from proxied replies, including the editor
  relay. Alternative: parse the daemon body in the gateway proxy. Chosen to
  follow the no-body-parse constraint and mirror the existing internal request
  id header. The header is not browser wire output.
- **Reason precedence:** an explicit `diagnostic.Reason` wins over the shared
  wire code and is what travels to the gateway, so history and search lines
  match on both sides. Alternative: log the wire code separately. Chosen
  because existing history diagnostics already depend on the specific check
  name and the issue asks for the same code on both lines.
- **Closed shapes:** reason codes are lowercase identifiers up to 64 characters;
  Slack scope facts are at most eight lowercase scope names of the Settings
  shape and never `xoxp-` text. Alternative: trust every caller of the helper.
  Chosen as the privacy boundary that keeps person text and tokens out.
- **Route naming:** fixed route words were expanded, and the file-offer tail is
  always `{path}` rather than matching its names against route words.
  Alternative: a full route pattern table. Chosen as the smallest change that
  keeps fixed places named without logging a person's file names.
- **Fast read logging:** a fast GET/HEAD 4xx with a Habitat error reply now
  writes its normal `http_request` record, which raises volume slightly (for
  example anonymous `/auth/session` 401s). Alternative: keep fast reads
  unlogged. Chosen because the issue asks for the request line of every 4xx/5xx
  refusal, without adding a level or second event.
