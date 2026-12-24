# Result

The person search in **Selected people** now matches each typed word the same way as the settings search: a word in Japanese, Chinese or another unspaced script may appear anywhere in a person's name (山田花子 finds 花子, 林晓雨 finds 晓雨), while Latin names still match only at the beginning of a word, including hyphenated names. The folding, unspaced-script detection and word-start matching moved from `web/src/app/settingsIndex.ts` to `web/src/app/searchText.ts`, and both settings search and `sharePersonMatches` use it. Settings keeps its rule that a term of four letters may sit inside a word.

## Proof

The new `ViewSharingMenu.test.tsx` cases for Japanese and Chinese given names (and a Japanese query inside a name) failed before the change and passed after it. The same unit suite also covers Latin, hyphenated, mixed and login names and requires every query word. `./scripts/test-focused.sh --area web` passed: 329 files, 2876 tests, plus biome check and typecheck.

## Limits

Only the matching function and its unit/component tests changed. No browser spec was run for this pure search-logic fix, and no live installation was touched.

## Decisions for later review

- Shared `wordHits` takes the inside-word threshold as an argument: settings passes 4 so Finnish compounds stay searchable inside words, and sharing passes `Infinity` so Latin names match only at word starts. Alternative: copy the unspaced regex and boundary check into the sharing component. Chosen to keep one definition of unspaced scripts and word boundaries.
- Query words still split on whitespace and hyphens, with empty parts filtered after folding, so a blank query still shows the full directory. Alternative: reuse settings' whitespace-only split. Chosen to keep hyphenated name queries working as they did.
- Review level: self-review only; pure client-side search matching with focused unit coverage, no authority, contract or session change.
