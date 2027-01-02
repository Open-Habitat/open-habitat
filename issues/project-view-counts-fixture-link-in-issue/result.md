# Result

`scripts/validate-project-view.py` now ignores fenced code blocks and inline
backtick code spans before finding Markdown links, so an example such as
`` `[parent](../top.md)` `` is not checked as a navigation link. Real links
outside code still resolve and still fail when their target is missing.

## Proof

`scripts/test-project-scripts.py` adds inline and fenced missing-link examples
alongside a real missing link; the examples pass and the real link fails.
`python3 scripts/test-project-scripts.py` passed all 5 tests, and
`python3 scripts/validate-project-view.py` reported `Project View valid: 32 pages`.

## Limits

The lightweight parser skips fenced blocks and backtick code spans, not
indented code blocks. It is a repository navigation check, not a full Markdown
renderer.
