# Result

`open-habitat agent browser frames --tab <id>` lists the tab's documents, and
`text`, `links`, `eval`, `click`, `type` and `upload` take `--frame <selector>`
to work inside one of them, cross-site (out-of-process) iframes included.
Without `--frame` the commands behave as before.

## The listing and the selector

Each row has `index`, `id`, `parent` (an index, `null` for the main
document), `url`, `origin`, `name` and `out_of_process`. The main document is
index 0. `--frame` takes:

- a decimal **index** from the listing;
- a 32-character **frame id** (Chrome's frame id, the same for the life of the
  iframe element, also when the frame navigates to its next step or to
  another site);
- otherwise a case-sensitive **substring of an iframe's URL**, matched against
  the whole URL, never against the main document's.

Zero or several matches refuse with `browser_action_refused` (exit 1) and list
up to 20 candidates (index, id, URL), like `--text`.

## How actions reach the frame

An out-of-process frame is the root of its own auto-attached child session;
Runtime calls go there without a context. An in-process child frame is reached
through its main-world execution context, looked up with a brief
`Runtime.enable`/`Runtime.disable` on the owning session and named by its
`uniqueContextId` (numeric context ids are reused across renderer processes).
`eval` therefore runs in the frame's own page script context. A frame still
loading is waited for (its document's load event), as the main document is.

`click` scrolls the element into view inside the frame, waits until the frame
has presented that (so what the scroll set off, a sticky bar or a lazy block,
is in place), runs the existing selector or `--text` guard there (visibility,
element-under-point hit test), then maps the point up through each iframe to
the tab: at every level the point must lie in
the iframe's visible content box and the iframe itself must be what a press
there hits, so an overlay over the iframe refuses ("the iframe of frame N is
covered by div#veil"), as an overlay inside the frame does. Each parent first
presents a frame (two animation frames, bounded to 250 ms for a background
tab): Chrome routes a press into an out-of-process frame by the compositor's
last picture, and right after a scroll it would hit where the iframe was.
The press itself is the same trusted `Input.dispatchMouseEvent` on the tab's
session as before, so the host's pointer overlay shows it in tab coordinates.
Translation and positive scaling map; an iframe whose rendered box
(`DOM.getContentQuads`) is rotated, mirrored, skewed or in 3D refuses, which
also covers transforms through slots and closed shadow roots. An iframe inside
a shadow root is hit-tested in that root.

`type` uses the existing value setter or native `Input.insertText` for
contenteditable; the input goes to the tab and Chrome delivers it to the
focused frame. `upload --frame` limits the existing all-frames search to one
frame; its isolated worlds are now named by unique context id as well, taken
with Runtime briefly enabled per session. The result's `url` and `title` stay the tab's (so the turn record still
names the page the person sees) and a `frame` object names the frame acted in;
the turn record adds the frame's site to the visited sites.

## Evidence

- Native Chrome (`OH_BROWSER_ACTION_CHROME`, `TestBrowserActionsNative`,
  repeated passing runs): a page at 127.0.0.1 embeds a booking frame from
  localhost (Chrome runs it out of process; the test asserts the iframe target
  exists), which embeds a frame of the first site again, beside a same-origin
  in-process frame. The listing's order, parents and process flags are
  asserted. `eval` by index, id and URL substring in each frame; `text` and
  `links` in the in-process frame; `type` then `click` in the cross-site frame
  fill and submit its form with trusted pointer events and user activation;
  `click --text`; contenteditable `type`; a click needing a scroll inside the
  frame and a click two iframes deep; a click into a scaled iframe; refusals
  for an overlay over the iframe on the page, an overlay inside the frame,
  four rotate/mirror/3D variants, ambiguous, missing and out-of-range frames,
  and a selector absent from the chosen frame; a click into a frame inside a
  closed shadow root and the refusal for one slotted under a rotated element;
  `upload --frame` into the cross-site frame and its refusal in another frame.
- The whole `./internal/cli` package with `-race` and the native Chrome
  fixture passed (the same command `test-focused.sh --area go` runs; its
  host-wide queue timed out twice behind other workers' daemon runs, so it
  was run directly in a private short scratch directory).
- Without the rAF wait the two-deep click landed on the iframe element in its
  parent (pointerdown on `#leaf` in the booking frame), which is what the wait
  fixes.
- Unit: `TestBrowserFrameArguments`, `TestResolveFrame` (all selector forms,
  candidates, ambiguity past the listed URL), and
  `TestBrowserReleaseStopsWhenPersonTookControl`,
  `TestBrowserHeldAfterActingIsUncertain`; web
  `turnBrowserVisits.test.ts`.
- Review: `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) and
  `/assess-findings`. Fixed in this change: a swallowed `PersonTookControl` on
  an object-group release before the press (also present before in `click
  --text`); clicks through rotated or mirrored iframes, including a slotted
  one under a rotated shadow-tree element, hitting another element; numeric
  context id reuse across processes (also present before in `upload`); URL
  matching on the truncated listing URL; an iframe in a shadow root always
  refused as covered by its host; a guard measuring before scroll-triggered
  layout changes, for `--frame` clicks; and a call held through the person's
  turn after the command had acted being reported as "not carried out"
  (exit 1) instead of uncertain, for every action. The last-but-one remains
  for main-document clicks, where behaviour was kept unchanged, and is filed
  as `browser-click-guard-before-scroll-effects`. Dropped: keeping the
  removed `frame_url` field (no consumer, pre-release).

Not evidence of: an installed host, a real Xvnc viewer, or sites that move
frames between processes in the middle of a command.

## Decisions for later review

- **A new `frames` command rather than frames in `browser status`.** Status is
  the daemon's view of all windows and takes no tab; frames belong to one tab
  and need a CDP connection to it, like `text`.
- **Three selector forms.** The id is the stable one and the help and skill
  recommend it for a sequence of actions. The index is convenient for a
  one-off but changes whenever the frames change; out-of-process siblings are
  ordered by id because Chrome reports their sessions in no stable order, so
  the index is not document order across processes. The URL substring is what
  an agent knows before listing. Alternative: id only, at the cost of always
  listing first.
- **URL substrings skip the main document.** The main document is the default
  without `--frame`, and including it would make a frame on the same site
  ambiguous with its parent. Index 0 or the main frame's id still select it.
- **A click inside a frame does not wait for that frame's navigation.** It
  still waits for a main-document navigation as before. A frame navigating
  across sites can lose its session in the middle of a command, which would
  turn a done click into an uncertain error; the next `--frame` read waits for
  the frame's load anyway, and the skill says to read or wait with `eval
  --frame`.
- **Screenshot, goto and download take no `--frame`.** A frame screenshot is
  a crop of the page screenshot, and navigation and downloads are tab-level.
- **`Runtime.enable` only for in-process child frames, disabled at once.**
  Pages can notice an enabled Runtime domain; out-of-process frames and the
  main document need no context lookup.
- **Upload's result names its frame as `frame` instead of `frame_url`.** One
  shape for every frame-aware result; nothing consumed `frame_url`.
- **A held call after the command acted is now uncertain for every action.**
  Before, a click whose follow-up load wait was held through the person's turn
  was reported as never carried out. This changes behaviour without `--frame`
  too, deliberately, because the old answer was wrong.
- **Upload enables Runtime briefly per session** to learn its worlds' unique
  context ids, where it used none before. Disabling Runtime discards the
  session's remote objects, so all worlds of a session are made first.
- **No contract change.** The CLI's result shapes are not in `contracts/v1/`.
