# Multiplayer provider and web search

The gateway remains the only holder of the server key. The daemon selects the
holder's configured provider and allowlisted model, launches isolated Pi
settings for that provider, and forwards only requests for the selected model
to the Unix socket. No real site or provider credential was used.

## Decisions for later review

- Require an explicit `multiplayer.provider` rather than guessing from a
  secret or model ID. Existing OpenAI site files can retain the same key and
  models by adding `"provider": "openai"`. A provider or model that is not
  available does not cause a fallback to personal credentials.
- Advertise hosted search in multiplayer Pi requests, because Pi does not
  normally declare these provider tools. OpenAI admits `web_search` and the
  legacy `web_search_preview` declaration; Anthropic admits basic
  `web_search_20250305`. Dynamic filtering, web fetch, code execution, file
  search, external tool connectors, and provider-stored inputs are not needed
  for this workflow and remain refused. OpenAI still forces `store: false`;
  Anthropic receives neither cache directives nor caller-supplied beta headers.
- The parent chose to leave previously written hidden histories in place and
  keep their Habitat access, rather than automatically move native session
  files. Newly created multiplayer histories go into Pi's ordinary catalog.
  The owner can resume one alone; this is not a way to inherit the site key.
  No decision was taken by timeout.
