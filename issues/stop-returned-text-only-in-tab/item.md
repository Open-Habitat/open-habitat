---
created: 2026-12-24
updated: 2026-12-25
type: bug
status: in-progress
priority: low
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01mam2vmyztefnprd3y6zta4sr/trial-finding:stop-returned-text-only-in-tab
originating_run: 01mam8gm9a5jsmfm9t8yvt5w7q
originating_run_kind: spinoff
lane: stop-returned-text
lane_seq: 10
preparation: ready
---

# Queued messages that Stop returns to the field are lost when the tab closes

## Description

## Description

Stop takes queued messages back to the message field. The text then lives only
in that browser tab. If the tab closes, messages the person had already sent
are gone. An ordinary unsent draft behaves the same way, but these messages
had been sent.

## Steps

1. While the agent works, queue a message to follow the turn.
2. Press Stop. The text returns to the message field.
3. Close the tab and open the conversation in a new one.

A second case: close the tab at the very moment Stop is pressed.

## Expected

Text a person has sent is not lost by closing a tab.

## Observed

The field is empty in the new tab and the text is not in the conversation:
three of three tries, closed 0.4, 1.5 and 6 seconds after Stop. After a reload
of the same tab the text is still there.

When a script closed the tab immediately after the press, the message was gone
too, and in two of three tries the turn also went on.
