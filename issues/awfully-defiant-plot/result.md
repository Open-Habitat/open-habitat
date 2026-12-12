A VS Code file-open reply could arrive after the person had opened Path or moved up a folder. The reply moved focus into the editor frame, dismissing the Path popover on blur and canceling any folder read still in flight. A late reply now updates the file shown in Path without taking focus from a control the person reached while waiting.

### Decisions for later review

- **Keep the editor focus handoff when no newer control has focus.** Removing automatic focus would also prevent typing immediately after opening a file. The guard preserves that handoff, including when hiding the conversation has left focus on the page body. It does not change Path’s normal outside dismissal or CodeMirror’s focus handling.

### Review and evidence

Focused self-review covered the VS Code reply’s focus handoff and existing stale-reply checks. The change is browser-only; no session, contract, daemon state or authorization boundary changed.

The 390 CSS-pixel browser case opens a file at desktop width, chooses Keep VS Code after narrowing, and holds a subsequent file-open reply until Path has reopened and moved up. Before the fix the file updated but the parent list disappeared. Afterward the case passed with both the VS Code stand-in and native code-server in the synthetic host.

The three Path journeys passed three times each (desktop VS Code, narrow CodeMirror, and narrow VS Code). The focused browser run passed 48 ordinary and four lab cases, with two opt-in native cases skipped in that run. Static, type and web unit/component checks passed (2,566 tests). No physical phone or deployed host was used.
