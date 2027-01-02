# Result: keep 7.2.0

npm still lists 7.2.5 (November 4, 2026) as latest. The [upstream releases](https://github.com/mixmark-io/turndown/releases) and this issue's research cover 7.2.1–7.2.5: better indentation for multi-digit lists, less newline-trimming overhead, better escaping of Markdown links and images, a reverted PRE normalization, and cheaper string assembly.

The current page reader is 0.2.0 (also the latest upstream release), not the 0.1.0 examined in the initial research. Its published dependency, as recorded in the lock, is still exactly 7.2.0. Raising the root pin would install 7.2.5 beside a nested 7.2.0 and leave the browser extractor unchanged. Update and test the reader's dependency before raising the product pins together. No override or user-visible change was made.
