# Image opening result

## Outcome

Implemented in `3b4238fd2` and `7d05a5fb7`; generated agent references refreshed in `24b401391`. The tested source after integration is `7d05a5fb7` (subsequent changes record this result only). The original pre-rebase implementation hashes in the issue metadata are retained as the initial test record.

The workspace file tree routed every file through the UTF-8 editor reader. PNG, JPEG, WebP and AVIF therefore reached a binary-content refusal, not an image preview. SVG had a separate preview, but its CSS constrained width only, so tall pictures did not fit the panel height. Offered images and attachment dialogs lacked the same in-place full-size inspection control.

- A GET-only image read now uses the existing editor's trusted peer, session-selected daemon, confined path/UID checks and workspace lease. Raster signatures determine the MIME type. All three readers—daemon, gateway and browser—cap image bytes at 32 MiB. The route is no-store and nosniff; the gateway supplies a sandbox CSP. Raw SVG is excluded.
- PNG, JPEG, GIF, WebP and AVIF open read-only. SVG continues through the text reader and an inert data-URL image. Text placeholders and Git LFS pointers with image extensions still open as text, through a fallback only on an unsupported-image reply.
- A shared viewer fits both dimensions without enlarging tiny images. Full size exposes natural pixels with scrolling; Fit restores the whole picture. The workspace preview, offered-file panel, offered-file tab and attachment dialog use it. Images are not rounded off inside the viewer.
- Opening an image retains the existing save-before-switch behavior. Failed saves keep the text. Superseded image reads are cancelled, late results cannot replace a newer selection, object URLs are revoked, and the existing focus/tool observation path refreshes an open raster image.

`DocumentPreviewFrame` still selects text-backed editor previews; document/Office renderers do not handle raw raster file selection and needed no new decoding path.

## Verification

All commands ran with private synthetic data, `umask 077`, bounded execution and two browser workers. No whole browser suite or clean gate ran. Initial whole-package results below precede the integration rebase; the post-rebase checks are listed separately.

- `./scripts/test-focused.sh --area web`: passed; 274 files, 2,345 unit/component tests, plus static/type/catalog checks.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`: passed, including new raster-read path, signature, active-content, oversize and write-refusal tests.
- `./scripts/test-focused.sh --area go --go-package ./internal/gateway`: passed, including authenticated image routing and unauthenticated/write refusal.
- `./scripts/test-focused.sh --area contracts`: passed; generated contract fingerprints clean, 114 schemas, 189 fixtures and 45 scenarios validated.
- Focused browser entrypoint for `editor-images.spec.ts`: passed. It opens PNG, JPEG, WebP, AVIF and SVG, a 2400×1600 photo-sized image, a 200×4000 screenshot and an 8×8 icon, at 1366×844 and 390×844, light and dark. It checks decoded dimensions, complete fit, full-size dimensions and scrolling, actual MIME/CSP headers, an image above the old 8 MiB relay cap, inert SVG, and the bilingual Explain card.
- The same matrix opens every sample from an offered folder in the conversation panel and its own tab, then checks a tall uploaded image in the attachment dialog. It verifies fit and full size there too. The large JPEG contains synthetic trailing padding to test transfer size, not a real photograph.
- Final targeted Playwright run: `editor-images.spec.ts`, the table/picture/page cases in `browser-editor.spec.ts`, three relevant `agent-file-offers.spec.ts` cases, and the picker/paste/drop case in `attachments.spec.ts`, using `--repeat-each 3`: **30/30 passed**. It ran under the scratch lease with a private TMPDIR and 0–60 ms reply jitter. Axe checks passed for the new viewer/dialog and affected existing interactions.
- `python3 scripts/generate-ui-reference.py --check`, `python3 scripts/validate-project-view.py`, `issuectl doctor --json`, and `git diff --check`: passed.

The generator also refreshed pre-existing server-access reference drift from already committed source, isolated in its generated-reference commit; no server-access implementation changed.

### Integration revalidation

Rebased onto `964ef5de8`. The old intake commit duplicated an already sanitized intake on main and was dropped; the final issue body retains the completed result. Contract fingerprints were regenerated against the combined schemas. Range-diff confirms the image implementation replayed unchanged; no runtime source conflict was resolved by choosing one implementation over another.

After rebase: web static/type/unit checks passed (275 files, 2,350 tests); `GOFLAGS='-run=TestEditor'` through the focused Go entrypoint passed for both daemon and gateway; contracts passed (115 schemas, 192 fixtures, 45 scenarios); the same **30 focused browser executions across three repeats passed**. Generated UI references and project/issue validators were checked again.

### Visual evidence

Paired synthetic-lab screenshots and offline HTML are outside git at:

`/var/tmp/agent-keep/file-browser-image-open/`

For each of `1366-light`, `1366-dark`, `390-light`, `390-dark`, the suffixes are `-fit`, `-explain`, `-offer` and `-attachment` (`.png` and `.html`). Captures are opt-in through `OH_VISUAL_CAPTURE=1` in `web/tests/editor-images.spec.ts`. Finnish is shown in light captures and English in dark captures. Layout, whole-picture fit and both language cards were inspected. Test and review logs are in the same directory.

## Review

An independent `/llm-review` used `claude-fable-5-2` as finder and `gpt-6-astra` as verifier because the new file-read surface warranted a security/lifecycle review. Local assessment confirmed and fixed cancellation, image-named text fallback, an accidentally passing mock test, and image refresh observations. No concrete authority bypass was found. `/assess-findings` artifacts are local `history/review-file-browser-image-open.md` and `history/assessment-file-browser-image-open.{json,md}`. No speculative follow-up issue was filed.

The later sharing of the viewer with offers and attachments changed presentation only and was self-reviewed, then exercised in the final repeated browser matrix; it was not a third model review.

## Decisions for later review

- **Parent decided:** add the bounded GET image operation under the existing editor authority rather than defer the wire extension. No authority moved between components and no image write operation was added. No unanswered question or timeout default was used.
- **32 MiB image limit:** enough for ordinary large photos/screenshots while keeping each buffered read bounded. Alternatives were the text reader's 1 MiB limit or an unbounded/streaming route. The limit appears only when exceeded.
- **Fit / Full size rather than a zoom toolbar:** the whole image is immediately visible; one control exposes natural pixels and native scrolling in all preview surfaces. Continuous zoom and rotation were not added.
- **Keep SVG's existing inert path:** do not serve workspace SVG as an active same-origin document or SVG blob. Its source remains editable, unlike raster images.

## Limits and live check

This is Chromium with desktop and phone-width layouts on isolated same-UID synthetic hosts, not physical-device Safari/Firefox, distinct-UID kernel qualification, or an installed-server deployment. Those were not claimed. No required focused check remains blocked. The worker did not deploy or push.

After deployment, open each supported image type from the file browser. A tall screenshot must be wholly visible; Full size must reveal detail and allow scrolling; Fit must return to the whole picture. Repeat from an offered-file panel and its own tab, and an attachment dialog, on desktop and phone. Edit a text file before opening an image and verify that the text is saved, or retained if saving is refused. Regenerate an open image and return to the window to see the new version.
