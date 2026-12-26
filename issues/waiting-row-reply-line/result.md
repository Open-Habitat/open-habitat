# How the last reply begins, for a waiting row

## Contract for the browser

- Route: `GET /api/v1/snapshot`. The browser sends the header
  `X-Open-Habitat-Reply-Line: 1` on the snapshot request. Without that exact
  header the response keeps its older shape and omits the new field, so a
  browser built against the previous closed schema still validates it.
- Fields: `agents[].last_reply.first_line`, an optional string. It is plain
  text: the first line of the last finished reply that has something to say,
  with Markdown markup removed (heading, list and quote marks, inline code and
  link targets, emphasis, code fences), whitespace collapsed to single spaces,
  cut by characters (not bytes) to at most 120 characters, ending in `…` when
  cut. It is absent when the reply has no such line (for example one that
  begins with a code block or a table), when `last_reply` is absent, or when
  the request did not send the header.
- Limits: `first_line` is 1–120 characters (JSON Schema `maxLength`, Unicode
  code points). The rest of `last_reply` is unchanged (`id`, `at`).
- Errors: no new error. The existing snapshot refusals (`cross_user_denied`
  403, `native_source_unavailable` 503, `daemon_unavailable` 503) apply
  unchanged. The field is only in the owner's authenticated snapshot; a
  participant's guest state/history and the administrator's limits view do not
  carry it.
- Example, opt-in request:
  `GET /api/v1/snapshot` with `X-Open-Habitat-Reply-Line: 1`, giving in
  `agents[]`:
  ```json
  {
    "agent_id": "pi:11111111-1111-4111-8111-111111111111",
    "last_reply": {
      "id": "a1",
      "at": "2026-12-26T12:00:00Z",
      "first_line": "The build passed and the branch is ready."
    }
  }
  ```

## What changed

Pending implementation.

## Decisions for later review

Pending implementation.
