# Result: public links and shared conversations

Two rules, in `site.json` or on the default-off Rules page.

**`public_links`** is checked on each public view and file-offer read. A positive maximum applies to existing publications, whether set on the Rules page or in `site.json` (including `views.link_max_days`). The earlier of the owner's end and the current maximum from publication start wins. An old address without a start uses its creation time; a move to a newer output version keeps its start.

- Turning public links off pauses otherwise-current links. Whoever opens one reads why (HTTP 403, not cached). A link past a positive time limit behaves like any expired link to the public; the owner sees why on the card, in the opened output and in Outputs.
- The owner can still open the output privately, withdraw the link, or publish again at the same address once a positive maximum allows it. A higher maximum may reopen an unwithdrawn link still within its original term; a rule change never resets the publication clock.
- `host plan` and the plan returned by `host upgrade` report only the number of recorded publications beyond a positive configured maximum but still within their chosen term, when the gateway's store provides that count. No home or export is read; the count is advisory, not a check that those files are still available.

**`shared_conversations`** is new: `full` (default), `talk` or `off`, available where the operator has configured the `multiplayer` key. The gateway and the owner's daemon both check it, and the membership record is never edited.

- `off`: every participant operation is refused with `capability_off`, open streams end within about a second and the page says why. Inviting and starting a new shared conversation are refused. The owner goes on alone, sees who is kept and can remove people.
- `talk`: people read and write. Full rights can't be given, and those already given act as a participant's, from the next tool call of a run in progress.
- A message accepted before the rule waits for it without holding up the owner's own messages. When it is delivered the agent answers it without tools, also for a person with full rights, because it may be days old. The owner can let it continue.

**Named sharing is another permission.** Turning public links off leaves shares with named people readable and following, and the reverse. A test covers each direction.

## Found on the way

Moving a public link to a newer version left an address record that the gateway refused at its next start, which disabled every view and file address. The fix is on main already. This branch adds that a store left in that state is read again.

## Trial

1. Publish a view for a week, open the link in a private window, and turn public links off under **Rules**. Reload the private window and look at the card and **Outputs**. Turn the rule back on and open the link again.
2. Repeat with the link withdrawn while paused. It should stay closed. For a publication older than a new positive maximum, check that the owner sees expiry rather than a pause and can publish at the same address again.
3. With a second person in a shared conversation, set the rule to off while their page is open. Then set it to talking only, with a person who has full rights.

## Limits

- A download that has begun finishes.
- A pause is told to anyone who has the exact link, so they learn that it exists. They could open it before.
- Messages that wait for the rule live in the owner's running daemon, like other queued messages, and a restart loses them. A host upgrade does not count them as work, so it does not warn of them.
- The two people of the browser tests share one Unix user. Separate accounts and a live installation are untried.

## Evidence

The expiry tests use a controlled clock for a view and a file offer. They exercise both rule sources, check anonymous GET and HEAD at the deadline, verify that the daemon does not receive an expired request, and publish at the same address again. The forecast test counts both a publication with a start and an older one without it, but not a private or already naturally expired address. The owner UI tests cover the explanation and action in Outputs and the explanation on the offer card. Race-enabled gateway and host tests, contract checks, web type checking and 55 focused client tests passed after rebasing. All eight `site-rules-sharing.spec.ts` browser cases passed with one worker, in Finnish and US or UK English at 1440 and 390 px. Both Chinese catalogs report no missing or stale messages. A broad client run was stopped after timeouts; the focused client tests passed with one worker and a longer timeout.

For the earlier pause and shared-conversation work, GPT-6 Astra reported seven defects across both rules and an independent verifier, Claude Fable 5.2, confirmed all seven fixes and reported two more. One of those is fixed (old requests running with tools); the other is the upgrade limit above. The verifier did not see the last fix. Race-enabled Go suites, the web suite and the browser specs named in the commits pass, in Finnish and US or UK English at 1440 and 390 px.

No installation was changed and no live trial has been run.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| Under `talk`, the owner can still let the agent act on a participant's request | Refuse that too | It is the owner's own decision for one request, and writing "do it" would have the same effect |
| Waiting messages are not counted as work in an upgrade | Count them, or store them on disk | Counting would hold every upgrade for as long as the rule lasts; storing them is a new store |
| Unreadable rules close shared conversations | Leave them open | ADR 0050: a missing fact is not permission |
| `capability_off` for a paused shared conversation only to people the invitation names | The same answer to everyone | Others must not learn that the conversation exists |
| A paused public link answers 403; a link past the cap expires | Use the pause page for both | Turning sharing off is temporary; the current deadline ending a link has the same public behavior as the owner's own deadline |
| Derive the deadline on each request without shortening the stored term | Permanently end or rewrite publications when the maximum changes | The decision uses the current maximum and the owner's original term; rewriting either would lose the ability to raise the maximum without starting the clock over |
| Count eligible records in the gateway's store | Inspect owners' files, or provide no count | The records answer the policy-impact question without expanding access; unreadable stores remain unknown and content availability is not claimed |
| `shared_conversations` can't be declared without the `multiplayer` key | Accept it silently | A rule without the feature would look enforced |
