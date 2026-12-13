# Result: 1 · Perässä

The recap is a single row in the message stream after the latest message it describes. At the end it follows the conversation; when reading higher up it scrolls out of view. The card still has refresh, settings and dismissal, with the same pending, failed, uncertain and outdated states. The recap does not count as a message or as new content since being away. Generation, native history and the wire contract did not change.

## Verification

- `./scripts/test-focused.sh --area web` passed: 300 files, 2,602 tests, plus static checks, on the chat-only model UI base. The production-component Storybook build passed.
- The view test places a recap after a grouped reply with trailing tool output, before a later non-message row. It checks that reading anchors ignore the recap and that dismissal survives reopening but does not suppress a newer recap.
- The selected Playwright runs passed with two workers and 0–60 ms reply jitter: 78 ordinary and 15 lab results over three repeats. They covered recap settings and failure/restart paths, conversation return, since-away, phone keyboard layout and the tall-reply regression. Five selected recap and scroll checks passed again after rebasing onto the workspace snapshot fix.
- The browser scroll case delivers the same late recap to two views of a long conversation: one window keeps the same visible message and offset; the other follows the growing tail. The keyboard cases keep a long recap in the stream above the focused composer without taking space from the composer itself. The lab case checks desktop and phone, light and dark, plus the read-only conversation. Inspected all four synthetic captures of a reopened conversation at 1440 and 390 CSS pixels in `/var/tmp/agent-keep/recap-card-in-stream/`.
- Focused self-review and a targeted independent review (Claude Fable 5.2) traced the resize observers, native message anchors, and since-away boundaries. Two reachable gaps were fixed: a request/status card now follows the live turn instead of slipping between a prompt and its streaming reply, and a late recap above the saved row of a read-only history reapplies that anchor. No authority, session or daemon behavior changed.

## Decisions for later review

- Read-only history uses the same placement. Leaving its recap fixed was possible, but the same card should not become fixed or take away reading room just because the composer is read-only. Its read-only wording, action availability and local dismissal are unchanged.
- An idle placeholder uses the latest message; when that message has no drawn row yet or a turn is live, the recap status goes to the tail. Pinning the placeholder to the latest *saved* prompt could split it from its live reply. The existing top alignment of a newly started short conversation is unchanged; reopening an existing conversation follows its usual reading position.

## Live check

After deployment, reopen a conversation with a fresh recap. At the end, find the card just after the latest reply; scroll up and check that it leaves with the messages, not the composer. Let a new recap arrive while reading higher up, then return to the bottom. Open Settings from the card and close it to come back, then dismiss the recap and check that only a newer one can bring it back. Repeat on a phone. The worker checked the running synthetic host only; the deployed check belongs to the conductor.
