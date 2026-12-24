# Result

A header names a model from Pi's catalog when it has one, and otherwise reads the name from the model's id. The second way knew only the newest families and spelled the rest differently. It now follows Pi's own spelling for all of OpenAI's models: `GPT-5.4 mini`, `GPT-5.5 Pro`, `GPT-4o (2024-08-06)`. A model that is listed by its bare id gets the same name.

## Proof

`modelPresentation.test.ts` compares names with a catalog entry, without one, and with an entry that carries only the id. It failed before the fix. The expected names are those of the pinned Pi catalog.

## Limits

- Pi's catalogs of other services write some names a little differently (`Mini` for `mini`, `(latest)` after a Claude name). Habitat shows a listed name as the catalog gives it.
