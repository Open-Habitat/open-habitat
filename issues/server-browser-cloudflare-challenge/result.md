# Research result

See [research](research.md) for sources, ranked leads, and the Finnish recommendation. The browser-host fixtures passed with native Chrome and TigerVNC. The production failure was not reproduced or attributed to a specific Cloudflare rule. No product behavior changed; the bug remains open.

## Follow-up: same-egress issuance comparison

Lumme issued the check in all six trials, including both plain Chrome runs without CDP. Cloudflare’s homepage showed no interstitial in any of its six trials. The check was not answered, so the cause of the reported manual failure remains open. See the [trial table](research.md#same-egress-comparison-challenge-issuance-only). Private screenshots and observation records are under `/var/tmp/agent-keep/server-browser-cloudflare-challenge/compare/`.

## Decisions for later review

- Treat the full-page report as a likely Challenge Page, not a confirmed Managed Challenge or failed Turnstile token. Those alternatives require a response marker or evidence from the site operator.
- Keep handoff and a local-browser fallback ahead of changing launch flags, CDP session lifetime or cookie policy. The issuance comparison gives no reason to change those settings, and it did not test a manual solve.
- Use Cloudflare’s public homepage as a Cloudflare-fronted comparison rather than add more uncontrolled sites. It shows whether the interstitial appeared there, not whether the sites use the same policy.
- Suppress Chrome’s first-run UI for A after the bare-profile preflight stopped at a first-run dialog. This let the command-line URL load without accepting a prompt or enabling debugging. Measure `navigator.webdriver` on a local tab instead of attaching a debugger to A or running scripts on the challenge.
