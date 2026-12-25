# Result

## What changed

- A view stays when a frame in it is refused. The place of the refused frame
  is empty, and a line below the view says *Osaa näkymästä ei voitu näyttää* /
  *Part of the view could not be shown*, in the panel, the view's own tab,
  named shares and offered pages. A public address opens the view alone, so
  there only the place is empty.
- Most of the check inside the page is gone: frames no longer announce
  themselves, nothing is timed or relayed. What is left answers the app's
  challenge (so that a view that navigated itself away is noticed) and passes
  on a refusal the browser reports. It takes `parent` and `top` before the
  page's own script runs.
- `data:` and `blob:` are allowed in `frame-src` and `child-src`. Nothing else
  of the sandbox or the policy changed.
- The agent's guide (`agent view offer --help`), the prototype guide, the
  explain card of the reopen button and ADR 0032 say what holds now.

## Proof

- The cause was confirmed: with the earlier code a page that declares
  `const frames = []` and frames its own file was taken away in Chromium,
  Firefox and WebKit, and so was one with a single refused outside frame. The
  same steps pass now (`web/tests/view-frames.spec.ts`).
- The spec runs against the real gateway in all three engines: panel, own tab,
  public address, 390 px, text typed into the view kept, a refused frame among
  the view's own page, `data:` and `blob:`.
- "A data: or blob: frame is confined as a srcdoc frame is" tries fetch, images,
  socket, beacon, storage, cookies, the parent, the app, popups, a form, an
  outside frame inside and one deeper, and leaving, and counts what the
  browser set out to reach through its proxy: nothing. Each kind fares as a
  `srcdoc` frame does.

## Limits

- WebKit applies the page's `frame-ancestors` to a `blob:` document, so there
  a `blob:` frame of the view's entry page stays empty. From another page of
  the view, which has no such directive in the app's frame, it loads and is
  confined as the others. The agent's guide says to prefer `srcdoc`.
- No line appears for a refusal the view's policy does not see: the view's own
  entry page, a missing file, or a frame inside a `srcdoc`, `data:` or `blob:`
  frame.
- WebKit is Playwright's Linux build; Safari itself was not tried.
- A view that navigates itself away is noticed only in Chromium, as before.
  Filed separately (`starkly-careless-dime`).

## Decisions for later review

- **The line comes from the browser's own refusal report, not from an analysis
  at offer time.** Pages make frames in script, so a scan when the agent offers
  a view would miss most and warn wrongly of others. The agent learns the rule
  from its guide instead.
- **The line stays until the view is opened again**, even if the reader moves
  to another page of the same view. Clearing it at each load would lose
  refusals reported while a page is still loading.
- **`data:` and `blob:` frames on a par with `srcdoc`** (decided with the
  parent run): they are confined exactly as the `srcdoc` frames that views have
  always had.
