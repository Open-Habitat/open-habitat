# Result

The Mac terminal hints now show **⌃⇧Return** to open or focus the terminal, **⌘C** to copy, and **⌘V** to paste. The existing Shift-drag hint still works when tmux owns the mouse. No new controls. Ctrl+C now interrupts on Mac even with a selection; the other platforms' copy and interrupt behavior is unchanged.

## What the page receives

- The old terminal hint advertised Ctrl+Option+T, but the shared matcher already used `code === "KeyT"`. A changed `event.key` does not break it once the event reaches the page. [VoiceOver also uses that chord](https://support.apple.com/guide/voiceover/text-commands-cpvokys06/mac), so the page now advertises the existing Ctrl+Shift+Enter binding on Mac instead. The old chord still works if delivered. We do not know what intercepted it in the original report.
- The other advertised printable Alt/Option shortcuts (new conversation, editor toggle and preview) already match `KeyN`, `KeyK` and `KeyP`. The rail matches the physical arrow codes; the composer's Alt+Enter uses the non-printing Enter key. No other character-sensitive Option binding was found among the displayed shortcuts.
- xterm already supported Option-drag for local selection on Mac; the terminal forwards Shift-drag to that same path. Plain tmux drag is separate: tmux can report its own selection, and ⌘C also copies that text. Both copy paths worked before the change; the dock had still told Mac users to copy with Ctrl+C.

## Proof and limit

Pinned Playwright 1.65.0: two focused tests each passed in Chromium and WebKit on Linux with `navigator.platform = "MacIntel"`, a synthetic host and real tmux/bash. Browser-driven Control+Shift+Enter opened, reopened and focused the terminal without sending the draft; the Explain card and dock showed the new keys. A separate DOM keydown with `key: "†"`, `code: "KeyT"` and Ctrl+Alt verified layout independence, not OS delivery. Both engines verified successful native clipboard writes for Shift-drag, Option-drag and plain tmux selection, and that ⌘C without a selection left the command line intact. Chromium also read the clipboard back for the local selections. With a selection active, the old code failed to interrupt `sleep`; the new code returned status 130 in both engines.

Focused keyboard and catalog tests (292), TypeScript, generated UI-reference drift and diff whitespace checks passed. The browser check covered the Finnish desktop card and dock, not responsive visual inspection. Linux browser engines do not qualify macOS shortcut delivery, trackpad behavior or pasting into another Mac app.

## Try on a Mac

Repeat in Safari and Chrome with the Finnish keyboard layout:

1. In a workspace conversation, type a draft and press **Ctrl+Shift+Return**. The terminal should open without sending the draft.
2. Press **Ctrl+Shift+Return** twice more. Focus should go to the terminal tab, then back to the terminal.
3. Run `printf 'plain copy\n'`. Shift-drag over `plain copy`, press **⌘C**, and paste into TextEdit. Expect `plain copy`.
4. Run `tmux set mouse on; printf 'mouse copy\n'`. Repeat the copy and paste with **Shift-drag**, then **Option-drag**. Both should give `mouse copy`.
5. Run `sleep 60`, Shift-drag over some earlier output, then press **Ctrl+C**. The prompt should return immediately; `echo $?` should print `130`.
