# ADR 0058: Keep a workspace on one named AI sign-in

**Status: Accepted** · @subscription-per-workspace

The model does not tell Habitat whose allowance should pay or which provider
account may receive a contractor’s work.

In **Settings → AI → Subscriptions**, list workspaces under the personal or
added sign-in. Show the sign-in’s name near the composer and unknown usage
behind it. Existing personal workspaces do not change. With two sign-ins, ask
once for each new workspace or clone. A registered linked worktree follows
its Git common directory, not its remote.

The daemon selects the pinned Pi agent directory before it starts a child.
The personal login stays where it is. Pi owns device login, tokens, refresh,
locking and inference. On add or reconnect, compare only Pi’s account ID;
reject a duplicate or a wrong-account reconnect before publishing the new
native directory. This is not payer verification. Never fall back. If the
personal login later matches the added account, only the assigned route stops.

Stop managed work before changing an assignment. Keep earlier conversations
readable, not continuable. Habitat transfers text only between conversations
with proven, matching sign-ins. A person sending a draft prepared by a link
is not an automatic transfer. Turning off the experiment does not remove an
assignment. Downgrading is unsupported.

Assigned Pi has ordinary tools. Its shell children inherit the same native Pi
directory and private Claude and Codex configuration. Unsupported helpers,
schedules, workers, side answers and guest sharing refuse only there. This is
mistake prevention, not isolation: the same Unix user can change their
environment or read other files deliberately. Trial the hidden experiment with
two real, authorized sign-ins before offering it.
