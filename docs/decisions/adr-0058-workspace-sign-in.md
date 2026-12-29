# ADR 0058: Keep a workspace on one named AI sign-in

**Status: Accepted in scope · 2026-12-29** · @subscription-per-workspace

A contractor can use the same model for their own work and a customer's.
The model does not tell Habitat whose allowance should pay or whose provider
account may receive the work.

## Decision

Assign workspaces in **Settings → AI → Subscriptions**, with workspace lists
side by side. Show the sign-in's name beside the message field and usage
behind the name. Unmeasured usage is unknown, not zero or a spending cap.
Existing personal workspaces and their tools, schedules and workers do not
change when another sign-in is added. With multiple sign-ins, ask once for
new workspaces and clones; personal is one press. A linked worktree follows
its verified Git common directory, not the remote URL.

The person's daemon owns the choice. One private native store and refresh
lock belong to each sign-in; keep the personal login where it is. A named
sign-in refers to a verified provider principal and payer, not a model,
label or email. A reconnect may repair only that pair. No fallback on error,
expiry or quota, even to a site key. Disconnect leaves a blocked assignment.

Check the actual checkout and the stored assignment before dispatch and the
payer after refresh. A change waits for affected work to stop. Older history
stays readable but cannot continue or seed a fresh conversation. Any managed
transfer of text between conversations must check both sign-ins; refuse if
they differ or provenance cannot be established. Turning off the experiment
must not reinstate default routing for an assigned workspace. Keep real
assignments unavailable until rollback cannot route that work to personal.

Start with pinned Pi and ChatGPT where the route and payer can be verified.
Include ordinary tools; an ordinary shell child sees that Pi directory and
empty private Claude and Codex configurations. Unsupported schedules, workers,
recaps and other helpers, sharing, and side answers refuse only in assigned
workspaces. Open each route after it proves its own binding.

This prevents mistakes by Habitat, not deliberate access under the same Unix
UID. A command can still read other files, change its environment or contact
other services. Use separate Unix accounts and checkouts for isolation. That
is not provider permission: use an authorized seat issued to the actual
person and qualify the host and use with the provider before real traffic.
