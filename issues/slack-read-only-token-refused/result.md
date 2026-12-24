## Result

The scope comparison ignores exactly Slack's observed `identify` marker. The app still requests only the 14 manifest scopes. Pasted credentials need at least one read scope; the OAuth core still verifies all 14 on its probe, including on status checks and reconnect. The daemon handoff receives only read scopes. Every other extra still causes refusal, even if its name cannot be shown.

Settings (Finnish, US/UK English, Japanese, Simplified Chinese and Traditional Chinese) and `agent slack-key update` name safely reportable extras. The gateway emits at most eight distinct plain names of up to 64 characters, never pasted-token text. The clients recheck the names rather than showing raw upstream error text.

## Evidence and limits

- Before the fix, the synthetic OAuth lifecycle and pasted-token tests failed with `identify` before the complete manifest scope list; the gateway diagnostic regression also failed.
- The synthetic tests cover `identify` with all 14 scopes, an allowed subset, `identify` alone, and no marker; extra names including `chat:write` still cause refusal. They also cover invalid names, a reflected synthetic credential, and diagnostic bounds.
- Focused race-enabled Go checks passed for the grant, read, integration manifest, proxy, CLI and gateway packages. The Slack proxy check also ran the pinned iron binary against a synthetic service. Web type checking and the focused Slack Settings browser spec passed (six desktop/mobile cases). The browser uses a synthetic Settings endpoint; it does not contact Slack.
- An independent permission review found no grant or credential-handling regression. It pointed out that the scope cap can make the displayed list partial; the CLI and Settings now say that the listed scopes are included rather than implying the list is exhaustive.
- No real Slack workspace or token was used. The reported failure is confirmed; `identify` as its cause remains inferred. Verify and save a read-only token from a real manifest-created app before closing this issue.

## Decisions for later review

- Ignore `identify` only in observed Slack scope lists. Adding it to the manifest or read allowlist would misrepresent a marker as agent authority; ignoring other extra scopes would undermine the read-only ceiling.
- Carry the bounded names in the existing error `details` object. Passing the provider's raw names or message to clients would let an upstream response put credential text or arbitrary strings into Settings and terminal output. A contract change was not needed.
