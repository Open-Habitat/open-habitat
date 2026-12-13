# Live tool output keeps advancing past 4 KiB

The running card now shows the latest lines instead of the first 4 KiB of the latest snapshot. The leading ellipsis marks omitted output. The 4 KiB limit includes the marker. Completed output still comes from native history.

## Decisions for later review

- Use a tail for `tool.updated` text, including Bash and other non-`process` tools. The browser replaces the previous snapshot for that call; preserving the head, or doing this only for Bash, would leave other cumulative previews liable to freeze the same way. Pi's pinned Bash tool is the native producer of cumulative command output. The same projection still accepts only text blocks, not details or images.
- Keep the existing head for start and finish previews. They are not advancing snapshots, and changing the finish preview would alter what people see before native history takes over. Keep the existing head for serialized arguments, tool-call argument deltas, marker text, and extension UI text: these are not command output, and their opening context is useful. Leave `process` on its separate allowlisted projection and `!` commands on their separate delta path.
- Start at the first whole line that fits. When the latest line alone exceeds the budget, show its UTF-8-safe suffix instead of hiding that line until a newline arrives. Leave short text untouched.

## Verification

- The Go regression checks the actual journal preview: line-aligned cuts, a multibyte cut inside an oversized line, exact-limit output, and the unchanged finish preview.
- The host-backed `lab-turn-stages.spec.ts` observes the first output before releasing the next cumulative snapshot, then sees the new line while the same Bash card is still running. All three cases passed, then passed all three repeats with two workers. This uses synthetic Pi output, not a live installation.
- Contract generation and validation, the web checks (2,583 tests), and the browser-host Go package passed.
- The full daemon race suite passed with a temporary test-only overlay setting `ironRunDir` to an empty fixture directory. The ordinary run on a host with an installed proxy hit the pre-existing coupling recorded in @immoderately-ambiguous-lace. The overlay changed neither the production code nor the installed proxy, and the proxy-positive tests still supplied their own fixture.
- Focused self-review covered the byte bound, UTF-8 boundary, tool scope, and final-result path. Only the text preview changes; there are no session, persistence, contract, or authorization changes.
