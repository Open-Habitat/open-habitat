# Result: public links and shared conversations

Two rules, in `site.json` or on the default-off Rules page.

**`public_links`** was already enforced on each read, with the difference between a declared maximum and one chosen in the browser. What is new is that the pause is visible:

- Whoever opens a link that only the rule keeps closed reads that the administrator has paused public links (HTTP 403, not cached). Expired, withdrawn, deleted and unknown links still answer alike and say nothing of the rule.
- The owner's address has the state `paused`, with the end date they chose. The card, the opened output and Outputs show it, with a button that makes the link private. The owner can still open their own address.
- When the rule allows, the link works again to its original end. A link that ended or was withdrawn meanwhile does not come back.
- A link moved to a newer version keeps the start of its term, so a site maximum is counted from there.

**`shared_conversations`** is new: `full` (default), `talk` or `off`, available where the operator has configured the `multiplayer` key. The gateway and the owner's daemon both check it, and the membership record is never edited.

- `off`: every participant operation is refused with `capability_off`, open streams end within about a second and the page says why. Inviting and starting a new shared conversation are refused. The owner goes on alone, sees who is kept and can remove people.
- `talk`: people read and write. Full rights can't be given, and those already given act as a participant's, from the next tool call of a run in progress.
- A message accepted before the rule waits for it without holding up the owner's own messages. When it is delivered the agent answers it without tools, also for a person with full rights, because it may be days old. The owner can let it continue.

**Named sharing is another permission.** Turning public links off leaves shares with named people readable and following, and the reverse. A test covers each direction.

## Found on the way

Moving a public link to a newer version left an address record that the gateway refused at its next start, which disabled every view and file address. The fix is on main already. This branch adds that a store left in that state is read again.

## Trial

1. Publish a view for a week, open the link in a private window, and turn public links off under **Rules**. Reload the private window and look at the card and **Outputs**. Turn the rule back on and open the link again.
2. Repeat with the link withdrawn while paused. It should stay closed.
3. With a second person in a shared conversation, set the rule to off while their page is open. Then set it to talking only, with a person who has full rights.

## Limits

- A download that has begun finishes.
- A pause is told to anyone who has the exact link, so they learn that it exists. They could open it before.
- Messages that wait for the rule live in the owner's running daemon, like other queued messages, and a restart loses them. A host upgrade does not count them as work, so it does not warn of them.
- The two people of the browser tests share one Unix user. Separate accounts and a live installation are untried.

## Evidence

GPT-6 Astra reported seven defects across both rules and an independent verifier, Claude Fable 5.2, confirmed all seven fixes and reported two more. One of those is fixed (old requests running with tools); the other is the upgrade limit above. The verifier did not see the last fix. Race-enabled Go suites, the web suite and the browser specs named in the commits pass, in Finnish and US or UK English at 1440 and 390 px.

No installation was changed and no live trial has been run.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| Under `talk`, the owner can still let the agent act on a participant's request | Refuse that too | It is the owner's own decision for one request, and writing "do it" would have the same effect |
| Waiting messages are not counted as work in an upgrade | Count them, or store them on disk | Counting would hold every upgrade for as long as the rule lasts; storing them is a new store |
| Unreadable rules close shared conversations | Leave them open | ADR 0050: a missing fact is not permission |
| `capability_off` for a paused shared conversation only to people the invitation names | The same answer to everyone | Others must not learn that the conversation exists |
| A paused public link answers 403 | 404, or 503 | It exists and is refused; the text says it is not removed |
| `shared_conversations` can't be declared without the `multiplayer` key | Accept it silently | A rule without the feature would look enforced |
