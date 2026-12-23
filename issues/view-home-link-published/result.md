# Home links in a published view open its front page

A published view's pages carry a small script from Habitat already. In a view that sits below a secret path it now also sends a pressed link to the host's bare `/` to the view's own root. Query and fragment stay. No other address is changed, a press that the page handles itself is left alone, and the gateway's routing and checks are untouched, so the link gets nothing that the view's address did not already give. Private views and views shared inside the server have a host of their own, and nothing changes there.

## Proof

`view-links.spec.ts` opens a published view signed out and follows `href="/"` from a subpage by pointer and by keyboard. It failed before the change (the page went to the host's bare root) and passes after it. The focused `view-peer-navigation`, `view-frames` and `view-shares` specs and the gateway package pass.

## Limits

Chromium only. A script that navigates to `/` itself is not helped, and neither is another root address such as `/page.html`.

## Decisions for later review

- Only the bare `/` is changed, not every root-relative address. The alternative was to map `/page.html` below the view too; its images and styles would still not load, so relative addresses stay the rule for agents.
- The link is changed in the page, not redirected by the gateway. Views send no referrer, so the gateway cannot know which view a request for `/` came from, and guessing would cross from one view to another.
