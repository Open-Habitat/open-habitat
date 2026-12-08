# Result: Gemini through a Google API key

A person can save, replace, or remove their Google Gemini key in Settings › AI models or through `open-habitat agent credential --help`. Gemini models appear in the model picker after saving. The credential uses Pi's existing private store; Habitat returns presence and at most a four-character suffix. This does not add site keys, subscriptions, OAuth, Vertex, or Antigravity for Google.

## Verification

- Focused contracts and generated-code drift checks; web static, unit and component checks; focused daemon credential, catalog, agent-route and refusal tests; full CLI and gateway package tests.
- `account-settings.spec.ts`: all 18 cases passed on each of three focused Chromium runs with two workers. The Google case uses a synthetic key and the browser host's synthetic catalog. The daemon test separately checks storage and the pinned offline catalog. No Google API request or live deployment was tested.
- Built the Linux amd64 package. No full clean gate or whole browser suite was run.
- Critical `/llm-review` (changed credential handling and wire contracts), followed by `/assess-findings`: fixed six findings in this change, including the model catalog row limit and Google error classification. No follow-up issue. Evidence: `/var/tmp/agent-keep/google-api-key-provider/`.

## Decisions for later review

- Accept literal `AQ.` authorization keys and `AIza` standard keys instead of just one format. AI Studio issues authorization keys, and an existing restricted standard key may still work. Format validation is offline; saving does not verify acceptance, quota, or billing.
- Keep the existing first-key default behavior rather than adding a separate Gemini selection step. The first saved Google key selects Pi's default for its Google route; replacing the key does not reset that choice.
- Raise the catalog cap to 200 rather than truncating individual providers. The pinned catalog can exceed 100 with several connections, and the response still has a separate byte limit.
