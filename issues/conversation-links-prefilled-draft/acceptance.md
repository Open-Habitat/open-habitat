# Conversation link browser acceptance — 2026-12-06

**Result: Pass.** Covers [conversation-links-prefilled-draft](item.md) and [risky-features-settings](../risky-features-settings/item.md).

**Build and environment:** Open Habitat commit `e79191ef824d4cef3b79617e063cb8297c68653f` (tree `cf947e6c04753f3d0e6828c0437ec83730cf1b7e`). Built `web/dist` with the production web build and served it with `test/browser-host` built from the same checkout. No authorized isolated packaged instance was identified, so this pass used the loopback synthetic host, fake Pi, and synthetic account Alice Example. Playwright drove headless Chrome 158.0.8127.107 in a fresh desktop browser context under the `TESTING.md` host-wide browser lock.

| Normal UI action | Observation |
| --- | --- |
| Open Settings → Risky features, choose to enable conversation links, then cancel the confirmation. | The dialog closed, the setting stayed off after reload, and the browser made no account-preferences write. |
| Open the confirmation again, choose Enable, and reload Settings. | The setting remained on and the Disable control was available. |
| Open a supported conversation link for the synthetic `ordinary-dir` workspace. | A new conversation opened with `Synthetic acceptance draft 42.` in the composer, marked as coming from the link. The text did not appear in the transcript. Send was not pressed, and no send request or request carrying the draft in its URL or body was observed during the pass. |
| Disable the setting, reload Settings, and open the same link afresh. | The setting remained off. The link opened a different new conversation with a notice and an empty composer, without the linked-draft marker. |

**Limits:** One desktop browser journey with one synthetic account and one ordinary link. This was not an installed-package or Linux user-isolation check, a security test, or a full release gate. No production service or live account was used, and no product or test code was changed.
