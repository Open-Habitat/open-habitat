# Result

The working turn shows one 18 px line below its status, outside the work disclosure. It shows the latest thinking sentence (or just “Ajattelee…” if no thinking text is available), the command, or the latest visible line of output. Long output fades at the start rather than losing its ending. After five seconds without output the line shows the time since the call started or last printed. A phase must persist for 800 ms before it takes the line and status label; new text within that phase does not wait. The line leaves with the working status. Running tool cards stay closed unless the reader opens them.

## Verification

- Focused web checks passed: Biome, TypeScript, and 2,595 tests. The new cases cover the cleaner, sentence fallback, delay and retention, the silence boundary, and expansion across the live-to-saved card handoff.
- Host-backed Chromium with synthetic Pi covers the live command and silence clock across reload, the latest output past 4 KiB, an 18 px row with work open and closed on desktop and phone, the visible end of a clipped output line, and removal at settlement. Both changed specs passed three focused runs with reply jitter and two workers. The related activity, work-row, file-card and tool-header specs also passed.
- Built the Storybook catalog with the `LiveWorkLine` story. It shows thinking, a quiet command, and long output using the production turn component.
- Focused self-review and a targeted Claude Fable review checked phase identity, output clipping and timing, the native history handoff, and the status region. The review caught a scope reset on steering and Stop; the preview now follows continuous active work in the conversation, not the latest command ID. The daemon, wire contract and authorization are unchanged.

## Live check

Checked live updates in the synthetic browser lab at 1440 px in Finnish and 390 px in English. A held thought appeared, the silence note appeared after five seconds and cleared on new output, the long output kept its ending with work hidden and open, and the strip left at settlement. Paired screenshots and offline HTML are in `/var/tmp/agent-keep/live-work-line/`. No deployed installation was tested.

After deployment, ask the agent to run a quick command followed by a longer one that prints a long line, pauses for at least six seconds and prints again. The quick command should not flash in the status; the long line should keep its end visible, show how long the call has been quiet, and clear the silence note on new output. Toggle the work while the call runs and check that the preview stays below the status. The line should disappear when the reply finishes.

## Decisions for later review

- Measure the 800 ms grace from when the browser sees a candidate phase, including the first phase it sees after opening a running conversation. Showing that first phase immediately would also show a short first call. The silence clock instead uses the existing daemon timestamps, so reloading does not restart it; the same host/browser clock difference applies as for the tool card.
- While the answer streams, retain the last qualified thought or tool line, but do not keep counting silence on a finished call. With nothing to retain, keep the 18 px slot empty rather than say “Thinking” under “Replying.” No line is saved to history. Before a call actually starts, keep the previous preview instead of presenting streamed arguments as a running command.
- In parallel calls pick the newest observed start by journal order, not the order of the argument blocks, and keep the preview separate from the full tool card. A tool without shell arguments shows its name rather than a made-up command.
- Keep the preview in reduced-motion mode: it contains requested work information, does not animate, and is not announced on each update. The existing reduced-motion treatment of the separate status row is unchanged.
