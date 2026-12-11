# Offline first send chunk crash: result

## Cause

A message in the outbox renders as a user bubble through `Markdown`, whose renderer is a lazy chunk (with the YAML and frontmatter chunks behind it). The installed shell precaches only the entry files named by `index.html`; hashed lazy chunks are cached when first used (a decision of the app shell). A conversation with no reply has never used the renderer, so offline its fetch fails, `React.lazy` rejects, and the app-wide `ChunkLoadBoundary` replaces the whole app. Replies loading the chunk earlier explain why the earlier pass varied.

## Change

`Markdown.tsx` now has a local boundary: a failed chunk load (recognised by `isFailedImport`, newly exported from `ChunkLoadBoundary`) shows the plain words, the same as the Suspense fallback, and a new `lazy` is made so a later mount retries. Other render errors still propagate; a failed load of any other chunk still reaches the app-wide boundary, so `stale-tab-chunk-load.spec.ts` is unchanged and passes.

Precaching the Markdown chunks was the alternative; rejected as the sole fix because the chunk names are not in `index.html` (the plugin would need the bundle graph), it would not cover any other offline-rendered lazy part, and the person's words must show whatever the cache holds. The outbox and the offline landing page were not affected (the landing page does not use Markdown).

## Verification

- New `app-shell.spec.ts` case, 2 sizes (390x844, 1280x800) x light/dark: fails before the change (the "Part of the page did not load" notice replaces the app; seen for both 1280x800 cells, the 390 cells then stopped earlier in setup, since fixed), passes after in all four. The whole `app-shell.spec.ts` (11) and `stale-tab-chunk-load.spec.ts` pass with `OH_BROWSER_WORKERS=2`.
- `--area web`: 298 files, 2555 tests pass, biome and tsc clean. The run reports 5 unhandled `/auth/session` URL errors from `App.test.tsx`; they appear identically on main without this change.
- Not run: the whole browser suite, `--repeat-each 3`, WebKit.

## Review

Small client-only change, no session, contract, daemon or authorization surface; self-review only (no independent `/llm-review`). Checked together with the precache list and the outbox: the outbox bubble is the first renderer of a person's own text offline, nothing else in the precache list or outbox depends on a lazy chunk.

## Decisions for later review

- **Plain text instead of precaching the chunks.** Alternative: add the renderer's chunks to the worker's list. Why: see Change; costs a bundle-graph reader and a larger install download, and still leaves the failure mode.
- **Offline, an agent reply's Markdown also shows plain text until the chunk has been loaded once.** Alternative: keep the app-wide notice. Why: the words readable beat a blocked page.
