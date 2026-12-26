# Result: the server keeps a person's own list of models

## Contract for the browser

The wire authority is `contracts/v1/pi-model-list.schema.json` (example
`contracts/v1/examples/pi-model-list.json`) and the schedule additions in
`contracts/v1/agent-schedule.schema.json`. A browser of the previous version
receives the old shapes unchanged.

### `GET /api/v1/pi/model-list`

Returns ordered entries, the models used by schedules or personal workspace
defaults, newer-version offers, and kept-old answers.

- `chosen`: `true` when Pi's `enabledModels` holds the person's list; `false`
  when this is the starting list computed from the catalog. A read never
  writes Pi's settings or the account preferences.
- `entries[]`: `provider`, `model`, `thinking` (one of `off`, `minimal`, `low`,
  `medium`, `high`, `xhigh`, `max`), `used_by.schedules[]`
  (`{id,name}`), `used_by.workspaces[]` (`{id,name}`).
- `entries[].update` (optional): `{provider, model, name, thinking_levels?}`
  for a newer model of the same family as a listed old model, unless that
  newer model is already listed or the old pair is in `kept_old`. Taking it
  replaces the entry in place, keeping its `thinking` (and its index).
- `kept_old[]`: old pairs (`provider/model`) for which the person chose to keep
  the old version. A missing or older preferences file reads as `[]`.

### `PUT /api/v1/pi/model-list`

Body: `{"entries":[{"provider":"…","model":"…","thinking":"high"}, …]}`.
Replaces the complete ordered list in Pi's `enabledModels` and the entries'
default levels in Pi's `modelThinkingLevels`; everything else in the person's
Pi settings is preserved and Pi's own concurrent changes are not lost. The
first write also writes the starting list; nothing is written before it.

- Limits: 1–200 entries, no duplicate pair, at most 64 KiB body, one change
  per request; the reply is bounded by 200 entries, 120 schedules and 32
  workspaces and the browser reads up to 4 MiB.
- Errors: `400 invalid_request` (empty/malformed/duplicate list or bad level),
  `503 native_unavailable` (Pi settings unreadable/unwritable).
- Reply: the same `GET` shape, as read back from Pi.

### `POST /api/v1/pi/model-list`

Body: `{"action":"keep_old","provider":"…","model":"…"}` or
`{"action":"forget_old","provider":"…","model":"…"}`. Stores/removes the
answer in the account preferences (`model_updates_kept`), so another device
no longer receives that `update`. Limits: at most 64 kept pairs; errors:
`400 invalid_request`, `409 model_updates_full`, `503 preferences_unavailable`
or `native_unavailable`. Reply: the same `GET` shape.

### Schedules and their own thinking level

New schedule responses carry `thinking` (own model's level) and
`fallback_thinking` only when the request has header
`X-Open-Habitat-Schedule-Thinking: 1`; `GET /api/v1/schedules/<id>` then also
carries `thinking` in `default_selection`. A browser of the previous version
sends no header and continues to validate the closed old schema.

`POST /api/v1/schedules/<id>` with header `X-Open-Habitat-Schedule-Thinking: 1`
accepts `{"action":"set_model","model":"provider/model","thinking":"high"}`
and `{"action":"set_fallback_model","fallback_model":"provider/model","fallback_thinking":"low"}`.
An empty model clears both its model and level. When a schedule has its own
`thinking`, its runs launch with that level even if the model's default level
or `default_thinking` later changes.

### Browser types and client functions

`web/src/app/modelList.ts` mirrors the new types and client functions
(`loadModelList`, `writeModelList`, `keepModelUpdate`, `forgetModelUpdate`).
`web/src/app/schedules.ts` mirrors the optional schedule thinking fields and
sends the opt-in header on its schedule requests. No browser page or picker is
built here; that is @quick-model-choice.

Example reply:

```json
{
  "schema_version": 1,
  "chosen": true,
  "entries": [
    {
      "provider": "openai-codex",
      "model": "gpt-6.1-sol",
      "thinking": "high",
      "used_by": {
        "schedules": [{"id": "sch_0123456789abcdef", "name": "Weekly review"}],
        "workspaces": [{"id": "ws_example123", "name": "project"}]
      }
    }
  ],
  "kept_old": ["openai-codex/gpt-5.5"]
}
```

## What changed

(written as the implementation lands)

## Proof

(pending)

## Decisions for later review

(pending)
