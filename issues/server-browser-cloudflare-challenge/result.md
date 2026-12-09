# Research result

See [research](research.md) for sources, ranked leads, and the Finnish recommendation. The browser-host fixtures passed with native Chrome and TigerVNC. The production failure was not reproduced or attributed to a specific Cloudflare rule. No product behavior changed; the bug remains open.

## Decisions for later review

- Treat the full-page report as a likely Challenge Page, not a confirmed Managed Challenge or failed Turnstile token. Those alternatives require a response marker or evidence from the site operator.
- Keep handoff and a local-browser fallback ahead of changing launch flags, CDP session lifetime or cookie policy. The alternatives have broader effects and there is no matched comparison yet to justify them.
- Leave the optional live comparison to a person on a site-owner-approved test page. The alternative, trying an uncontrolled third-party page from the worker, would not reliably reproduce the production conditions or distinguish challenge issuance from a manual solve.
