# One continued run on the real Claude subscription

**The person with the Claude subscription must sign in once in the disposable home. The conductor cannot run this alone.** No safe existing-sign-in shortcut is assumed: pointing Claude Code at an existing home lets the SDK refresh that login and write its session state there; copying its credentials is not part of this test. The worker did not run it.

This qualifies the real SDK / Claude Code resume path after Pi replaces an old tool result. It does not qualify a host, schedule admission, automatic compaction on Claude, or a cache hit rate. Use a Linux x86-64 glibc development checkout and a subscription with included allowance (Extra Usage off). No API key, metered gateway, existing agent home, or real workspace is needed. The first, synthetic day seeds a native mirror; the second is the only continued run. Do not retry on quota or an auth failure.

Budget about **3 model responses** (seed tool call and seed reply, then the continued reply), roughly **5,000–30,000 aggregate input tokens** including Claude's system/tool loadout and cache accounting, and **under 500 output tokens**. This is a planning estimate, not a subscription billing guarantee; the data payload is under 500 tokens and no summary model call is made. The second Pi process is bounded to 90 seconds; compare the measured time with the proposed unattended-start budget, not just exit status.

Run at the repo root in Bash. Sign in once in the disposable home when prompted. Keep that home's credentials and output private and remove the home when done.

```bash
set -euo pipefail
umask 077
repo=$PWD
scratch=$(mktemp -d /var/tmp/agent-scratch/oh-claude-continue.XXXXXXXX)
authome=$(mktemp -d "$HOME/.oh-claude-proof.XXXXXXXX")
trap 'rm -rf -- "$authome"' EXIT
export TMPDIR="$scratch"
timeout 180 bash scripts/prepare-pi-test-deps.sh
modules="$repo/internal/daemon/pi-device-test/node_modules"
claude="$modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude"
cli="$modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"
bridge="$modules/pi-claude-bridge/src/index.ts"
fixture="$repo/internal/daemon/pi-device-test/fixtures/schedule-memory.mjs"
mkdir -p "$authome/claude" "$scratch"/{work,agent,sessions,seed-trace,continue-trace}
clean=(env -i "HOME=$authome" "CLAUDE_CONFIG_DIR=$authome/claude"
       "TMPDIR=$scratch" 'PATH=/usr/local/bin:/usr/bin:/bin' "TERM=${TERM:-xterm}")
(cd "$scratch/work"; timeout 600 "${clean[@]}" "$claude" auth login)
(cd "$scratch/work"; timeout 30 "${clean[@]}" "$claude" auth status) \
  | jq -e '.loggedIn == true and .authMethod == "claude.ai"'
printf '%s\n' '{"provider":{"longContextExtraUsage":false,"forceTwoHundredK":["claude-haiku-5-5"]}}' \
  > "$scratch/agent/claude-bridge.json"

cd "$scratch/work"
pi=("$(command -v node)" "$cli" --mode json -p --no-extensions --no-skills
    --no-prompt-templates --no-themes --extension "$bridge" --extension "$fixture"
    --provider claude-bridge --model claude-haiku-5-5 --thinking off --tools mark
    --session-dir "$scratch/sessions")
run=("${clean[@]}" "PI_CODING_AGENT_DIR=$scratch/agent" PI_OFFLINE=1)
timeout 90 "${run[@]}" "CLAUDE_BRIDGE_TRACE_DIR=$scratch/seed-trace" "${pi[@]}" \
  'Synthetic day 1. Call mark exactly once with no arguments, then reply only SEED_READY.' \
  > "$scratch/seed.events"
mapfile -t sessions < <(find "$scratch/sessions" -maxdepth 1 -name '*.jsonl' -type f)
[[ ${#sessions[@]} == 1 ]]
session=${sessions[0]}
jq -s -e 'any(.[]; .message.role == "toolResult" and (.message.content | any(.text == "OLD_SPOKE_DATA: red rim")))' "$session"
jq -s -e 'any(.[]; .message.role == "assistant" and .message.stopReason == "stop" and (.message.content | any(.text | strings | contains("SEED_READY"))))' "$session"

time -p timeout 90 "${run[@]}" "CLAUDE_BRIDGE_TRACE_DIR=$scratch/continue-trace" \
  MEMORY_CLEAN=1 "${pi[@]}" --session "$session" \
  'Synthetic day 2. Do not call a tool. If the earlier mark result is a placeholder, reply only CONTINUED_WITH_PLACEHOLDER; otherwise reply OLD_RESULT_VISIBLE.' \
  > "$scratch/continued.events"
jq -s -e 'any(.[]; .message.role == "assistant" and .message.stopReason == "stop" and (.message.content | any(.text | strings | contains("CONTINUED_WITH_PLACEHOLDER")))) and
  ([.[] | select(.message.role == "toolResult")] | length == 1) and
  any(.[]; .message.role == "toolResult" and (.message.content | any(.text == "OLD_SPOKE_DATA: red rim")))' "$session"
mirror=$(jq -er 'select(.type == "decision" and .reason == "history-difference" and
  (.path == "prefix-write" or .path == "rebuild") and .ccSessionBefore != .ccSessionAfter) |
  .ccSessionAfter' "$scratch"/continue-trace/run-*/events.jsonl)
mapfile -t mirrored < <(find "$authome/claude/projects" -name "$mirror.jsonl" -type f)
[[ ${#mirrored[@]} == 1 ]]
grep -qF 'Earlier tool output omitted' "${mirrored[0]}"
if grep -qF 'OLD_SPOKE_DATA' "${mirrored[0]}"; then
  echo 'The rebuilt Claude mirror still contains old output.' >&2
  exit 1
fi
jq -c 'select(.type == "message_end" and .message.role == "assistant") | .message.usage' \
  "$scratch/seed.events" "$scratch/continued.events"
printf 'Synthetic evidence: %s\n' "$scratch"
```

Expected: the same Pi JSONL contains both prompts and the original tool
result; the bridge compares with a real earlier mirror, selects a new mirror,
imports the placeholder rather than the result, and the continued reply
arrives without a tool call. All checks matter: the reply alone is not proof
of what the bridge read. Report elapsed time, token counters (including cache
reads/writes) and the bridge decision shape. If the bridge falls back to
`no-state`, `missing-transcript`, or `prompt-changed`, that does not qualify
the history-difference case; report it without claiming a pass. Do not commit
trace files, transcripts or credentials.
