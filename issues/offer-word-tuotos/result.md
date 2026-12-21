# Result

Finnish file and view cards now use **Tiedostotuotos** and **Näkymätuotos** in their accessible labels. Explain mode calls the card **Tuotoskortti**, and the storage breakdown uses **Tiedostotuotokset**. The shipped `open-habitat-ui` skill and its regenerated references use the same terminology, including **Tuotosten kokoraja** for the server’s file-output limit. The current Settings UI has no production row for that limit (`site-rules-settings` is separate work); the editable site-rules text is administrator-authored and contains no shipped Finnish wording for it. No Settings behavior or site policy changed.

English UI copy, CLI verbs, wire identifiers, issue history, and design prototypes are unchanged. The English changelog does not need an entry for the Finnish wording change.

## Verification

- Focused web checks passed: Biome, TypeScript, 2,723 tests. The UI-reference generator tests passed; the five touched references match generated output. Unrelated pre-existing reference drift was left alone.
- Focused Playwright passed all 28 cases in `agent-file-offers.spec.ts`, `agent-views.spec.ts`, and `ui-language-views.spec.ts` with two workers. This includes the Finnish accessible labels and the unchanged English label.
- Checked the “Reopen the view” Explain card in Finnish and US English at 390 and 1440 px in the synthetic lab. Paired screenshots and HTML are retained outside git under `/var/tmp/agent-keep/offer-word-tuotos/`. Other Explain changes were checked in source, not visually.
- The three `TestReplyToOffer` Go tests passed with `-race`. The full focused daemon run reported a separate worker-selection failure in `TestHandoffMovesWorkersEvenIfSourceCannotArchive` and was stopped while running `TestPiHistoryNativePagesChunksAndReopen`; it did not pass.
