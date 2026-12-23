# A view offer names the files its page lacks

The reply to `agent view offer` has a new list, `missing_files`: the files that the entry page refers to with a relative `src`, `href` or `poster` but the view does not hold. The command turns it into a warning that tells the agent to offer the directory or inline the files. A dry run and a repeated offer give the same list. The offer still succeeds.

## Proof

`TestViewOfferNamesFilesThePageLacks` offers one file and then its directory, and covers fragments, outside addresses, `data:`, comments and script text. `TestViewOfferWarnsOfMissingFiles` covers the warning.

## Limits

Only the entry page's own markup is read, up to 8 MiB, and at most 20 files are named. `srcset`, addresses in CSS and addresses built by a script are not seen.

## Decisions for later review

- A warning, not a refusal: a page can work well enough without one linked file, and the agent can judge that.
- A directory offer is checked the same way, since a link out of the directory breaks alike.
