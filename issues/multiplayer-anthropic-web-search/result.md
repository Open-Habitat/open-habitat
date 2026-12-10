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

## Verification and review

Focused contracts passed. A standalone pinned-Pi probe reached a synthetic
Unix socket with an Anthropic Messages search request and no credential
header. That is not a substitute for the Go suites. The initial focused Go
and browser invocations timed out acquiring test locks. A browser retry also
found port 4183 occupied; the alternate-port browser retry and the Go retry
had not completed at handoff. No live site was configured or tested.

Critical independent review and finding assessment covered key custody,
provider capabilities and native session reuse. Pi's Anthropic overrides now
disable fallback models and deferred tools without widening the holder's
allowlist. The pinned Pi adapter drops Anthropic citations; tracked separately
as `nearly-careful-jelly`. A synthetic paused search also ended as a normal
stop; the occurrence rate with basic search and the three-use cap is unverified,
so the holder was not widened to accept replay of server tool blocks.

The harvest completed the focused gateway, host and daemon Go suites with
race detection, the generated contracts and fixtures check, and all four
cases in `multiplayer.spec.ts` with two workers and `OH_PORT_BASE=14900`.
All five focused invocations passed again after rebasing onto `50bdc10c8`.
The host suite initially caught the release verifier's whole-file source pin.
A scoped review confirmed that only multiplayer site parsing changed in
`site.go`, not the shared JSON decoder or release verification behavior. The
pin was refreshed without changing `runtime-release-v1`; the host suite then
passed. The reviewed implementation was adopted unchanged, so the prior
critical independent review and assessment still cover it.

The browser suite uses synthetic hosts and does not exercise a live provider.
No live site, credentials, or distinct-UID deployment were verified in the
harvest.

Logs: `/var/tmp/agent-keep/multiplayer-anthropic-web-search/harvest/`.
Prior review and handoff logs are in its parent directory.
