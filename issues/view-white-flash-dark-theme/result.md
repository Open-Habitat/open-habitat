# Result

The panel's loading surface, iframe and own tab now use Habitat's theme. The gateway's existing early HTML bootstrap gives the child a matching default color scheme before its own CSS. CSP, sandbox attributes, hand-offs, exported bytes and downloads are unchanged.

## Verification

- Product and regression spec: `d83e397b5`. Focused gateway Go tests, contract validation and web checks passed (2,470 web tests; web checks preceded the final browser-test-only adjustment, which passed targeted Biome).
- With `OH_BROWSER_WORKERS=2`, the full `agent-views.spec.ts` passed (12 tests). The two delayed-view cases each passed three additional focused runs. They hold the hand-off for an 8 MiB synthetic view, compare a composited iframe pixel with the Habitat canvas in each theme and location, then check the streamed HTML renders with a supported color scheme. The unchanged `view-frames.spec.ts` and `view-links.spec.ts` cases passed in the earlier combined run; the new test's intermittent Chromium request-continuation stall in that run was fixed by keeping interception installed through navigation.
- Synthetic screenshots and static HTML of the four held states: `/var/tmp/agent-keep/view-white-flash-dark-theme/`. No live server or other browser engines verified.
- Self-review plus focused browser and gateway checks: the diff changes presentation, not sessions, contract, daemon state or authorization. No independent review required.

## Decisions for later review

- Reuse Habitat's app canvas rather than change the deliberately white shared file-preview token. Use the child's default color scheme rather than overriding root or body backgrounds; authored colors and explicit schemes can still win.
- The gateway's normal hand-off redirects have no rendered wrapper. Keep plain-text gateway failures and browser-owned blank pages before the app document arrives out of the loading fix; neither is an offered view's HTML.
