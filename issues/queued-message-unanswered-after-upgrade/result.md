# Restart wake and queued messages

The trial's native branch had the original turn and tool use, then one queued
user message, then the aborted assistant entry. The automatic wake appended
its catch-up after those entries. The assistant responded to the interrupted
work, not the queued request. The old catch-up said the restart happened
“without a message from the person” and told the agent to stop if the old work
was complete.

Before editing, a synthetic replay on pinned Pi 1.11.0 captured both its native
branch and the provider request. The native order was the original request,
tool call/result, queued user message, aborted assistant entry, then the
catch-up (with bookkeeping entries in between). Pi omitted the aborted
assistant entry from the provider request. Both provider payloads contained
one queued user message before the catch-up, which itself went out as user
content. The original trial did not record its provider payload; the replay
establishes that order on the pinned runtime, not the exact request from the
trial. The queued message was not hidden, but the newer instruction could
make checking the old work sound like the entire job.

Changed only the wake's wording: no new message triggered the wake, but a
queued message may already be in the history and its unanswered request still
needs attention. The instruction to check for side effects before repeating a
step stays. Delivery, wake admission and session persistence did not change.

| Model (native API-key route) | Before | After |
| --- | ---: | ---: |
| DeepSeek Flash (`deepseek/deepseek-flash`) | 6/6 | 6/6 |
| GPT-5.4 mini (`openai/gpt-5.4-mini`) | 6/6 | 6/6 |

Each model got identical fresh English and Finnish wordings in each arm:
three requests for a reply marker and three requests for a separate one-line
file write. Each run settled once, had one queue entry and one catch-up, and
left the earlier one-line write unchanged. The new file, where requested,
contained exactly one line. The issue's missed answer did not recur in this
sample, so it shows no measured improvement in reply rate. In one after run,
DeepSeek answered the request but misleadingly said no new message needed a
reply. This was a pinned Pi replay through the real companion wake socket,
not another installed-host upgrade.

Focused Go restart/held-message tests and the pinned Node upgrade-notice and
catch-up tests passed. In particular, the daemon test verifies that it wakes
only the restart-cut conversation and does not wake it twice.
