# Result: the history interceptor parsed a bodiless 304

The failure was in the Playwright fixture, not in history delivery. The browser sends `if_revision` when it holds a native tail page. On a matching revision the daemon deliberately returns 304 with no body, and the production pager keeps its held page. The preview interceptor forwarded that conditional request to the daemon and tried to parse every response before injecting its own history projection.

## Evidence

An instrumented run of the original interceptor repeated the long-reply case 20 times on the synthetic host with six browser workers on six shared cores, bounded CPU load, 4× Chromium CPU throttling, and seeded 0–250 ms API reply jitter. It recorded `status=304 conditional=true elapsed_ms=249 body_bytes=0`, immediately followed by `SyntaxError: Unexpected end of JSON input` at `response.json()` and `page.reload: Test ended`. This reproduced the gate's failure signature after three ordinary focused reruns on the gate host had passed. The stress baseline also had 16 assertion deadline failures under the unscaled five-second expect budget; those were not JSON failures. The release gate's original HTTP status was not recorded.

Synthetic logs: `/var/tmp/agent-keep/long-reply-history-interceptor-empty/`.

## Fix and review

The long-reply and turn-work interceptors now remove only `if_revision` from the upstream read so they can rewrite the response even when the browser already holds that native revision. The model-rows interceptor reuses the same helper without changing its behavior. The two Markdown specs and the reasoning-title spec install their fixed rewrites before the first history read, so they forward a 304 unchanged and keep the already-rewritten page. Already guarded routes and routes that only intercept an unconditional URL need no change.

Focused self-review checked the route matchers, upstream URL changes and unchanged assertions for the full saved opening reply, the two tools and the final reply. Production delivery and reconnection behavior are unchanged.

## Verification

- `lab-long-reply-preview.spec.ts`: 20/20 passed in 2.3 minutes with the same six workers, CPU contention and seeded reply jitter, using the repository stress runner's 4× default timeout scale. No spec timeout or assertion changed.
- The other five touched browser specs passed three repeats each (15/15) with two workers.
- `./scripts/test-focused.sh --area web` passed lint and type checking, and 2,571 unit and component tests passed.

## Decisions for later review

No unresolved product decisions. For late or mutable fixture rewrites, forwarding 304 would keep a projection the native revision cannot distinguish from the new one; request a full page instead. For fixed rewrites installed before the first read, preserve conditional revalidation.
