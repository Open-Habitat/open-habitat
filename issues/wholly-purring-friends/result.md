# Result

The browser case now waits for the opened view to show the saved conversation
and it scrolls the transcript with trusted pointer wheel input. No product
change was needed; the browser's follow logic was not at fault.

## Cause

With reply jitter 60 ms and seed `53120a0380f6cd85`, the old case reproduced
1 in 10 repeats and again 1 in 30. The host status endpoint answered `idle`
with `native_history: "present"` before the browser had settled the opened
conversation, so the injected synthetic wheel and `scrollTop = 0` raced with
the arriving view and layout. Adding a wait for the opened browser view,
the saved reply and the end of history positioning alone still failed 1 in 20
under concurrent lab and ordinary load: the synthetic write put the feed at
the top, then a later layout put it back at the tail before the scroll event
was handled, so `jump-latest` never appeared. Trusted pointer scrolling after
the same browser-state wait passed every repeat, establishing that the
product leaves follow mode; the synthetic fixture write was the race.

## Fix

After the host poll, wait for `.ah-conversation-frame[data-view="opened"]`,
the saved synthetic reply rendered in the page, and no
`data-positioning-history` attribute on the stream. Replace the synthetic
wheel/`scrollTop` up and return writes with `page.mouse.wheel` over the stream.
The setup growth check, return-to-end check, and every `jump-latest`
assertion are kept.

## Proof

- Before the fix, 1 of 10 and then 1 of 30 repeats failed at
  `jump-latest` visible with seed `53120a0380f6cd85` and 60 ms jitter.
- With the browser-state wait alone, 1 of 20 target repeats still failed
  under concurrent ordinary and lab load at the same assertion.
- With this fix, 20 target repeats and 20 `thread-fill.spec.ts` repeats passed
  in one ordinary run (4 workers, same seed and jitter) while the lab phone
  case also ran 20 repeats concurrently: ordinary 40 of 40 and lab 20 of 20
  passed (ordinary 2.4 m, lab 1.7 m).

## Limits

- Synthetic Chromium host-backed evidence only; no live installation or real
  browser was used. Scheduling-dependent races are probabilistic evidence;
  20 repeats under concurrent suite load is the recorded evidence.

## Changelog

None; test-only fixture synchronization.
