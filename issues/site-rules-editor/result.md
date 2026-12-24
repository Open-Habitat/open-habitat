# Result: pause workspace VS Code without removing files

**Rules › Workspace VS Code** controls the installed server editor. Off refuses new handoffs, relays and launches; it closes active managed relays and stops code-server. Saved files and personal extensions stay in place. The independent text editor is unaffected. **Editor extensions** reads the effective rule on the next start. Built-in only uses the shipped extensions and a separate empty extensions directory; restoring Gallery lets VS Code load the person's extensions again.

## Evidence

- Go fixtures cover a stale handoff and session, live relay cancellation, a refused native start, missing/unreadable facts and the effective extension mode at restart. The native-editor stand-in reopens first with Built-in only, then Gallery, proving the temporary extensions-directory argument is applied and then removed without changing the saved file or the personal extension marker. Host rule tests also exercise the editor profile prerequisite and conflicting declarations.
- The selected Chromium case uses the synthetic editor origin and its daemon relay. It verifies the open pane closes on Off, the disconnected frame remains mounted, restoration exposes it without silently reloading, and only explicit restart replaces it. The focused React test checks the same frame identity across Off and On.
- Independent loss review by GPT-6 Astra and Claude Fable 5.2 confirmed why removing or covering the disconnected iframe could sacrifice unsaved client-side text. The resumed pane keeps its underlying workbench visible and asks the person to copy any text still there before restarting. Review receipt: `2026-12-24-llm-review-site-tool-rules`.

## Limits and trial

Saved files and personal extension directories are not removed. Habitat cannot promise recovery of in-memory changes that VS Code did not back up before disconnecting. The preview asks people to save before the rule is changed; the recovery pane does not forcibly reload their old frame. A live trial should start with a saved file and a personal extension in an isolated editor profile, turn VS Code Off and On, and verify both still open. Switch Gallery → Built-in only → Gallery and restart each time to verify the installed extension does not load in the middle mode but returns afterwards.

## Decisions for later review

- **Stop the managed process and leave the native data alone.** The gateway denies handoffs and closes relays; the person's daemon stops only its own editor. Do not remove personal extensions, touch workspace files, or change the saved editor engine preference. Returning from a pause is an explicit reopen.
- **Retain a disconnected frame until an explicit restart.** Leaving an editor connected would defeat Off, and immediately removing the frame can discard text still visible in it. A disconnected frame is kept without authorization to the relay, and is readable again if access returns before the person chooses a restart.
- **Read extension mode once at startup.** Changing the gallery doesn't require stopping everyone's current editor. `site.json` declarations retain precedence; an older installation with no published facts still uses its existing operator setting.
