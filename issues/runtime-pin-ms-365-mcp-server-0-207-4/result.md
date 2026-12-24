# Result: Microsoft 365 MCP server 0.207.4

Agents can resume Outlook mail and calendar change checks from a saved delta cursor; they do not get new tools or permissions. The same verified npm bytes serve both targets. The lock changed only the server pin and integrity; its MIT licence is still packaged. The integration builder applied all 16 existing scope changes unchanged.

The packaged stdio server offered the same 120 tool names before and after the bump for the compared grant and Habitat filter. Only the three Outlook delta input schemas changed: paging still takes `skiptoken`, resuming takes `token`, calendar resume does not require dates, and mail delta no longer advertises unused `search`, `skip` or `count`. Mail `top` sets page size. All three nextLink/deltaLink round trips passed against a synthetic Graph adapter. To Do delta is available upstream with `Tasks.ReadWrite` but is not exposed by Habitat's exact allow-list; the pinned-server test also tries to call it and expects refusal. The native single-grant Node fixture used synthetic Entra only.

AMD64 `integrations` was 196,018,633 bytes compressed, up 1,120 bytes over the gog-only rebuild (156,119 bytes over baseline); SHA-256 `5ca3c140aadb1f29cf39a7f9ddf2700bcd60da9602866025e6dc2f6fd501b1ed`. The release needs a native ARM64 `integrations` rebuild; no live consent or native ARM64 build was attempted here.

Post-rebase focused Google/Microsoft integration tests passed with the synthetic fixture files in a disposable copy of the built payload. That included `TestMicrosoftMCPToolsPinnedServer` and `TestMicrosoftSingleGrantNativeRuntime`. The opt-in single-grant check needs the two fixture modules copied beside the adapter; pointing it at the sealed payload directly does not exercise sign-in successfully. The AMD64 archive passed the payload smoke and the combined manifest writer's closure check.

## Decisions for later review

- Use assessed 0.207.4, still npm `latest` at qualification. Keep the product's exact allow-list and scope rewrites rather than taking newly available upstream tools or widening consent. The product discovers the updated schemas and does not send the removed parameters.
