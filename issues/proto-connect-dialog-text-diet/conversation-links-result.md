# Allow conversation links: rank 5 result

The Finnish and English dialogs now use one warning paragraph: someone else’s link can prefill a prompt in a new conversation, and that prompt can ask the agent to do anything it has permission to do. The dialog still says that nothing is sent unless you press Send and that links work only while signed in to your own Habitat. Before confirming, you can still see that the setting applies to your account on all devices and that you can turn it off on the same settings page.

Only the dialog copy and its presentation changed. The settings row, consent controls, permissions and link behavior are unchanged.

## Verification

- `./scripts/test-focused.sh --area web` passed Biome, TypeScript and all 2,466 Vitest tests. Reviewed the Finnish and English copy in source.
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec settings-risky.spec.ts --spec conversation-links.spec.ts` passed all 13 isolated Chromium cases. These cover dismissal without enabling, explicit confirmation, immediate turn-off, account persistence, phone layout and accessibility, and a prefilled draft that remains unsent until the user presses Send.

The browser checks used synthetic accounts; no live installation was tested.
