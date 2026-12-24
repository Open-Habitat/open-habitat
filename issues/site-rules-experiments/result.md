# Result: experiments

`experiments` is `"all"` (default) or the list of experiments people may turn on, in `site.json` or as switches on the Rules page. An empty list allows none.

A person's saved switches are never written by the rule. Their daemon reports what is in effect, and for each experiment left out, what they had chosen. Turning an excluded one on is refused with `capability_off` in the browser and in the agent's command; turning one off is possible. After the rule, everyone has exactly the choices they made. Settings › Experimental features shows a paused experiment with the reason, and leaves out those the person never chose.

What stops, and where:

| Experiment | Under the rule |
| --- | --- |
| Following shares | Recipients keep the version they see. Lifting the rule takes up the newest |
| Sharing within the server | Shares can't be opened or made. Grants stay and can be withdrawn. Public links go on |
| Site API keys | The key proxy refuses the next call before counting it, and agents are no longer told of the keys. Keys, limits and counts stay. New keys can't be saved, old ones can be deleted |
| Protected Microsoft connections | The person's secrets companion refuses the next call, and sign-ins are neither started nor completed. Connections can be disconnected |
| Microsoft folder on the server | A pass in progress finishes and no new one begins, so nothing is uploaded on the way out. A first copy stops and continues from what it had verified |
| Other people in a conversation | As `shared_conversations` off |
| Antigravity | The turn in progress ends as its person decides, then the session closes |
| Worktree advice, private Pi trial, handoff, usage, reply hint, line comments, site text editor | Off as with the person's own switch. Published site text stays |

An experiment that ends in a later release is dropped from a stored list instead of making the rules unreadable. In `site.json` and in new edits an unknown ID is refused by name.

## Trial

1. As a second person, turn on a few experiments. Leave some of them out under **Rules** and look at their Experimental features page. Restore the default and look again.
2. With a synced Microsoft folder, leave its experiment out, change a local file, wait 20 minutes and check that nothing was uploaded. Allow it again.
3. With a site API key in use, leave its experiment out and let an agent call the service.

## Limits

- The daemon notices a change within 15 to 30 seconds. The gateway, the key proxy and the companion read the rule at each use.
- A key proxy or secrets companion that has not restarted since the upgrade does not know the rule.
- A download from protected Microsoft files that has begun finishes.
- The browser switches of an open page follow when the page reads the person's settings again, usually on focus. The server refuses in the meantime.
- An experiment that ended has to be removed from a list in `site.json` before the next apply.
- Real Microsoft, Antigravity and key proxy services were not used; their tests are synthetic.

## Evidence

The review is described in the result of @site-rules-sharing; it covered both. The daemon's tests now bring their own site rules, so they say the same on a machine without an installation; that is the subject of @faintly-sneaky-knee.

No installation was changed and no live trial has been run.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| The experiment that shows the Rules page can't be left out and is not offered | Let the list exclude it | An administrator who did so in the browser could not undo it there |
| The rule stops work that a person's own switch only hides (folder sync, shares, site keys, Microsoft connections) | Hide the controls only | ADR 0050 asks for the work to stop, and an administrator who leaves an experiment out expects it not to run |
| Stopping a synced folder for good is refused while paused; removing the Microsoft account ends it | Allow it | A stop uploads local changes first, which the rule forbids |
| A list never covers experiments added later | Store what is left out | Same as for AI services, and ADR 0050 defines a set of allowed IDs |
| Unreadable rules pause every experiment except the Rules page | Leave them on | ADR 0050: a missing fact is not permission |
