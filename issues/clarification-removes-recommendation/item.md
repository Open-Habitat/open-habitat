---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: trial of the installed product
source_ref: taskfleet:01mam2vmyztefnprd3y6zta4sr/trial-finding:clarification-removes-recommendation
originating_run: 01mam8gm9a5jsmfm9t8yvt5w7q
originating_run_kind: spinoff
---

# A neutral clarification removes the recommendation from a question page

## Description

## Description

On an open question page (experiment), a neutral clarification can remove the
agent's recommendation. The agent answers a clarification with the
`open_questions` tool and must give `recommended` when the question has
choices. If it leaves the field out, the tool refuses and shows an example
with `"recommended":null`. The agent copies the example, and null means "no
recommendation".

## Steps

1. Turn on the open question pages experiment.
2. Have the agent open a question with two choices and recommend the first.
3. On the question page, ask something that does not affect the choice.
4. The agent answers without `recommended`; the tool refuses with an example.
5. The agent repeats the call as in the example.

## Expected

The recommendation stays. It goes away only when the agent means to withdraw
it.

## Observed

The page says that the recommendation changed, and no choice is recommended,
although the reply does not mention it. Seen after three of three refusals,
with two different models. When the agent gave the field by itself, it was
right.

## Acceptance Criteria

- [x] The refusal names and shows the question's current recommendation, so
      copying its example keeps it.
- [x] A question without a recommendation still gets null in the example.
- [x] An agent can still withdraw a recommendation with null.
