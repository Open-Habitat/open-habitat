# Result

The browser remembers both identities of a refusal: its live command and its saved failed reply. When the saved refusal arrived before status, the native user entry, the submitted text and the last native entry before that send tie it back to this tab's command. Native history proves that send reached Pi; the waiting draft owns any retry. The saved reply's provider can update the waiting marker but never change an edited or cleared field.

The temporary regression probe confirmed that the pre-freeze browser submitted the removed paragraph and the replacement together, and that both reached native history. The same journey passed 3/3 on v0.4.0 with the fixture's status gate corrected. The repaired case asserts the exact native messages from the still-closed conversation before revisiting it, and that the reopen does not show the wrong provider; it passed 3/3 with two workers and jitter and 3/3 at 2× and jitter. Unit coverage exercises the two observation orders.

## Recheck

The implementation is already on main in `fd074bb5a`; no new product change was made. The existing Chromium regression passed three times with one worker, `OH_CPU_THROTTLE=4` and `OH_REPLY_DELAY_MS=250`. It checks the closed conversation's exact original and edited user entries before reopening, and that reopening leaves the field empty without showing a ChatGPT success notice. This is a synthetic sign-in, not a live Claude account check.

## Changelog

- Retrying after Claude sign-in sends the draft as you edited it, without restoring words you removed or crediting the resend to ChatGPT.
