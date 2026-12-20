# Relative file links in conversations

## Reproduction on a synthetic host

| Reply syntax | File in the conversation workspace | File only in another workspace |
| --- | --- | --- |
| Backticked `reports/example.md:3` or `reports/example.md` | Opens in the editor; the numbered form selects line 3. | The editor cannot open it. CodeMirror had a generic bottom-row warning, with a discard/reload button that did not retry the linked path. |
| Markdown link to `reports/example.md:3` or `reports/example.md` | Same editor behavior as the backticked path. | Same warning as the backticked path; this is an editor API failure, not browser navigation. |
| Markdown link to `./reports/example.md#summary` or `../reports/example.md#summary` | Before the fix, the unsupported destination could navigate instead of opening the file. The result does not depend on which workspace contains the file. | In the synthetic conversation, `./` opened a new tab at `/workspaces/reports/example.md#summary` (the workspace shell, HTTP 200). `../` opened `/reports/example.md#summary`, which returned HTTP 404. |

The supported Markdown forms and backticked paths both produce file references. `WorkspaceEditor` sends an unrooted reference to the conversation's workspace. `fileLinkPlaces.ts` maps only paths rooted at `~/` or `/`; it does not search for a relative file. The workspace editor endpoint correctly refused the read in the second workspace.

The new-tab bug is separate. A destination outside the file-reference grammar (here a named section rather than a supported `#L…` line marker) could survive URL sanitization and fall through to a browser link with `target="_blank"`. The browser resolved it against the conversation URL, not a checkout. The plain documented Markdown forms did not reproduce a new tab; the exact original destination was not established.

## Fix

Recognized workspace links still use the selected editor and line. If CodeMirror cannot open a path, its in-place message names the attempted path, without offering to discard and reload the current document. VS Code already names a refused path. Unrecognized local Markdown destinations stay as text; web and mail links, attachment downloads, and same-page fragments remain usable. The file-reference grammar and the editor's filesystem scope are unchanged, including the read-only editor-pane viewer for rooted links outside all workspaces.

## Verification

- `scripts/test-web-fast.sh` passed Biome, TypeScript and all 2,717 Vitest tests with `OH_WEB_WORKERS=2`. At the default worker count, the read-only history return test in `useReadingPosition.test.tsx` timed out; it passed in isolation and in the two-worker run. The targeted Markdown, file references, workspace placement, editor host, read-only viewer and catalog tests also passed (319 tests).
- All 27 focused Chromium executions passed with two workers, reply jitter and three repetitions. `relative-file-links.spec.ts` checks both conversations, both link forms with and without a line, and no new tab. Cases from `browser-editor.spec.ts` and `workspace-editor.spec.ts` cover cross-workspace links, folder browsing and the read-only editor-pane viewer.
- Browser runs used synthetic workspaces, synthetic Pi replies and a VS Code stand-in. No native VS Code, live host or clean-gate verification was run.

## Decisions for later review

Keep relative paths local to the conversation. Finding a unique match elsewhere would require probing workspaces, which the existing rooted-path resolver does not do. It could also open a different checkout after the intended file was moved or deleted. Write an explicit `~/src/<workspace>/…:line` link for another workspace, as the agent guide already recommends.

**Live trial after deployment:** Click `:line` links in both forms from the containing workspace, repeat from a different workspace, and check that a rejected local Markdown destination does not open a tab.
