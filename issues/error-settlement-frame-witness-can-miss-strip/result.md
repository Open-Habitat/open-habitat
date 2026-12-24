# Result

The synthetic Pi now releases the failed assistant message and native turn settlement separately. The Chromium spec releases settlement only after its existing frame probe has measured a positive-height work strip below the current reply. The same probe runs from before the error through the strip's disappearance and still requires less than 2 CSS px of downward motion between adjacent frames. No production code or provider behavior changed.

## Proof and limits

- The unchanged spec missed the strip in the local zero-jitter run at 1440 px; the 390 px case passed in that run. A separate frozen-baseline replay missed the strip in 8 of 20 runs at each width (16 of 40), all at the strip assertion rather than the movement threshold.
- After rebase, the final fixture passed three local Chromium repetitions at each width with no reply jitter. All six traces measured a 41 CSS px strip below the reply, then no strip and zero downward movement. The two-stage fixture also passed the provider-error and adjacent direct-reply cases at both widths with seeded reply jitter. Biome and TypeScript passed.
- The evidence is from a synthetic host. The frozen replay covered only the old fixture; verification of the patched fixture in the release-candidate environment is still open.

## Decisions for later review

- **Gate the fixture between the failed `message_end` and `turn_end`.** A fixed delay would still make observation depend on scheduling. The handshake keeps the actual intermediate layout available until a frame measures it, without inserting a DOM row or changing the product.
- **Keep one continuous frame trace and the original movement limit.** A separate locator check could see a strip that the movement probe never sampled; a before-and-after measurement could hide a fall following an earlier lift.
