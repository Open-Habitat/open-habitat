# Result

The Japanese review page is now linked wherever the Chinese review pages are
linked publicly:

- `.github/ISSUE_TEMPLATE/translation-review.yml` links 日本語 to
  `https://open-habitat.ai/translate/ja.html` beside the two Chinese links.
- `README.md` asks readers of Chinese or Japanese, links all three pages, and
  carries the Japanese request beside the Chinese spans.
- `CONTRIBUTING.md` lists all three pages and has a Japanese paragraph beside
  the Chinese ones.
- `web/src/text/TRANSLATING.md` no longer says Japanese waits to be announced
  in the README and `CONTRIBUTING.md`; both now ask for readers of each Beta
  language.

## Proof

- `yaml.safe_load` parsed the issue form YAML after the change and confirmed
  the Japanese link is present.
- `curl` followed redirects and got HTTP 200 for the `zh-CN`, `zh-TW` and `ja`
  review pages and for the GitHub translation review form.
- `git diff --check` reported nothing.

## Limits

No browser or live GitHub form rendering was checked; the form change is a
link edit in its Markdown body. No automated test was added for a link.

## Decisions for later review

- **Updated the README and CONTRIBUTING requests now**, although
  `japanese-interface` had deferred announcing Japanese until Chinese feedback.
  The issue explicitly asks for the Japanese page in every public place that
  links the Chinese review pages, and the page is published. The alternative
  was to update only the form and leave the README and CONTRIBUTING waiting.
- **Updated `TRANSLATING.md`'s statement about those files** so it no longer
  describes the old deferral. The alternative was to leave a stale statement
  in the public guide.
- **Left historical issue records and the changelog alone.** Past issue notes
  describe their run; this link-only documentation change adds no product
  behaviour for the changelog.
