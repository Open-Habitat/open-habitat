# Asking one's own administrator: prototype round 1

Waiting for the maintainer's choice. Round: `design-system/prototypes/rounds/2027-01-01-ask-admin-1/`. Its `NOTES.md` has the comparison, what is known about Microsoft's answer, and the implementation list.

The question is when and where the person gets the message for their administrator:

1. **Koodin alla** (recommended): one line under the sign-in code, in place of today's line about approval, and the same line after a sign-in that ended.
2. **Sivun kortti**: the unfinished connection stays on the page as a card with the message and a way to continue.
3. **Tason alla**: the message unfolds under the access levels before signing in and follows the chosen level.

Recommended because the person comes back from Microsoft's page to the dialog that still shows the code, and only this direction answers there without adding anything to the dialog. It has no reminder on the page; choose 2 if one is wanted.

## What the device-code sign-in tells

- Microsoft documents four polling answers, none of them about a missing administrator approval. The likely course is that Habitat sees the code waiting and then expiring after 15 minutes. This was not tried with a real tenant, so the first acceptance criterion is only partly met.
- Habitat already gives a link on codes 65001, 65004 and 90094. A declined sign-in is shown only as a failure.
- The sign-in asks for everything configured for the level's application, and every level has `ChannelMessage.Read.All`, which always needs an administrator. An organisation that has not approved the application is therefore likely to stop every ordinary user.
- The dialog preselects the broadest level. Someone who returns after approval of a narrower level would ask for the wrong one, so every direction remembers the level.

## Checks

The shared build and round check pass (92 captures). The round's own check passes in a sandboxed frame with Habitat's content policy, in both themes at 390, 760, 900, 1280 and 1920 px: every moment in each direction, each way through by hand, keyboard and focus, and every visible control in seven moments. No product code changed.

Found on the way: `basically-beautiful-engine`, the warning under the access levels has lost its box.

## Changelog

None for the prototype.
