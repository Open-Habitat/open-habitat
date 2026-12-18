# View Home links work in Chromium

The gateway now answers an authorized private view root or public-token root with a small sandboxed page instead of an HTTP redirect. The page navigates to the entry's own URL, so relative links still resolve from the entry directory. The entry is read through the normal authorization and file checks; a public view uses the recorded publication entry, not the current export's manifest. The connection allowlist and view sandbox are unchanged. Public reads count the entry, not the landing page as well.

## Verification

- The focused Go gateway package and daemon view/file-offer tests passed under `umask 077`. Coverage includes the recorded public entry after a manifest change, fixed-host token roots with and without a trailing slash, and public read counts that exclude the landing page.
- `view-peer-navigation.spec.ts` and `view-links.spec.ts` passed all 36 runs in Chromium 158.0.8127.18 (`--repeat-each 3`, two workers). An ordinary Home link returns to the entry from the panel, the view's own tab, a standalone view document, and a signed-out public link. Relative resources still load; the existing off-origin refusals and download journeys passed in the same run.
- The adjacent `agent-views.spec.ts` and `view-frames.spec.ts` passed all 18 cases. Web lint and type checking, contract drift, and `git diff --check` passed.

## Review

Astra and Fable checked the root destination, isolation headers and authorization of both requests. Fable's slow-entry concern did not reproduce in Chromium: separately holding the entry response and its image for 4.2 seconds caused no iframe load event or navigation warning during the hold. After release the entry rendered and the frame emitted one normal load. Both reviews are recorded under `2026-12-18-llm-review-view-root-redirect-refused`.

## Installation-side trial

In a supported Chromium browser, open a multi-page view in the panel and in its own tab. Follow an internal page link, then click its Home link to the view root. The entry should come back with its stylesheet and images. Publish the view and repeat from a signed-out browser window. No live installation was changed or tested.
