# Result

The optional server-browser step now installs Ubuntu's `fonts-noto-cjk`,
`fonts-noto-core` and `fonts-noto-color-emoji` after Chrome is usable.
`fonts-noto-core` pulls in `fonts-noto-mono`. On Ubuntu 24.04 these total about
85 MB to download and 149 MB installed. The step runs on fresh apply, upgrade
(the successor binary owns the upgrade), a no-change run and `host browser
install`. Missing packages are advisory: the completed result names them and
provides `sudo /opt/open-habitat/current/open-habitat host browser install
--output=jsonl` for a retry without restarting services.

## Proof and limits

- Host regression cases cover fresh apply, upgrade with existing Chrome and
  no-change, including a failed CJK fetch, successful installation of the
  remaining fonts, retry, and no APT calls once installed. The CLI test confirms
  that a font warning is a successful terminal result with the retry command.
- Ubuntu 24.04 amd64 native Chrome/TigerVNC fixture, with Ubuntu's unpacked
  packages and their Fontconfig rules isolated from the host font directories:
  the same Han text used SC, TC and JP faces as declared by its language; Korean
  used KR. The screenshot showed readable glyphs for each, plus Arabic, Hebrew,
  Hindi, Bengali and Thai, and colour emoji.
- The pinned headless page-reader library returned all sample text both before
  and after adding the fonts. Its before screenshot showed boxes (except
  Hebrew); the after screenshot and separate language-tagged pages showed
  glyphs, Arabic shaping and colour emoji. No browser or reader code changed.
- A real v0.1.25-to-successor upgrade and arm64 rendering were not run. The issue
  remains in testing for the release's installed-upgrade trial.

## Decisions for later review

- Use three Ubuntu Noto packages, not the full Noto metapackage or a hand-picked
  collection of regional fonts. These cover the scripts in scope with no new
  repository, and the CJK collection pairs language-specific faces in one
  package. The extra Noto weights and UI families are not needed for fallback.
- Use existing APT trust and optional post-transition provisioning, not the
  release's required package manifest. Each font request downloads before
  configuration and runs separately so one unavailable archive does not block
  Chrome, unrelated fonts or host maintenance.
- Keep Chrome and Fontconfig's language-sensitive fallback rather than force a
  host-wide CJK order. The page's language distinguishes Chinese and Japanese
  forms even in a browser with an English default.
