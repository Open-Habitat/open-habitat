# Result

`goto` now follows short script redirects after the main document loads. It
returns the settled page’s address, title and tab, or names the tab in the
error once Chrome has reported its ID. It uses the original command deadline
for the entire redirect chain.

## Proof

- Before the fix, local sandboxed Chrome returned the intermediate page for
  a 200 ms redirect, and even reported success on a redirect loop. An
  immediate cross-site redirect could return the destination before its
  title loaded. Holding the metadata probe open across the script navigation
  confirmed that Chrome rejects it with `Inspected target navigated or closed`;
  the CLI surfaced this as `Runtime.evaluate refused`, without the tab ID.
- `TestBrowserGotoRedirectNative` passed with a redirect in the load handler,
  a 200 ms redirect, two 200 ms redirects in a row, and a cross-site renderer
  swap with site isolation enabled. The loop hit the one-second deadline and
  returned an error with the tab ID. All pages were local and used no account.
- The fake Chrome cases cover a lost context while reading, unrelated
  refusals, takeover, failures after creating a tab, and no replay of
  navigation, click or caller-supplied JavaScript. The focused CLI checks,
  including the existing real-Chrome action test, passed under `go test -race`.

## Limits

`goto` looks for another main-frame navigation for 250 ms after load; it
cannot predict later redirects. Only built-in read probes recover from a
lost main-document context. If a click or supplied script may already have
acted, the command never repeats it; if a selected frame disappears, the
command does not switch to a different frame. If Chrome never sends its
create-tab reply, the CLI cannot name the tab. No live sign-in, full suite,
or deployment was tested; `runtime/` was not changed.
