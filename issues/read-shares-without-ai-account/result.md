# Result

## What changed

- A signed-in person without an AI account can open *Outputs* (`/shares`), a received share (`/shares?received=<id>`) and a shared conversation (`/shared/<id>`). Every other view is still onboarding.
- Onboarding shows what was shared above its steps, one press away, and says that setup is needed for talking with an agent. A share made while the person sits there appears within about 15 seconds. *Outputs* offers the way to setup.
- Site text a new person must acknowledge comes before anything shared, also after a reload. ADR 0050 says so.
- Signing in from a shared output's address returns to that output. The gateway accepts exactly `/shares?received=<share id>` as a new return address; passkey and organization sign-in use the same rule.
- Admission, grants and the daemon are unchanged. No experiment switch.

## Shared conversations

A participant's own AI account is not needed: the turn runs on the owner's side. Joining, reading, reloading and writing work without one. The invitation is listed in the rail beside *Outputs*.

## Proof

- `read-shares-without-ai.spec.ts`: two people, Finnish and English, 1440 and 390 px. Notice in onboarding, site text first, shared view, reload, new version, files and download, the way to onboarding and back, sign-in from the shared address, accessibility checks.
- `multiplayer.spec.ts`: a participant without an AI account joins, reads, reloads and writes.
- `TestSignInReturnsToReceivedShare`: only the exact address is a return target.
- Neighbouring sharing, site text, sign-in and onboarding specs.

## Limits

- The browser host is synthetic and runs both daemons under one UID: this proves sessions and routes, not account isolation. Not tried on an installation.
- Return to the shared address is browser-tested with GitHub sign-in only; passkey and organization sign-in share the code but have no case of their own.
- An invitation to a shared conversation shows in the rail only when the invited person has that experiment on, as before. Onboarding does not mention it.
- The owner has no button that copies a named share's address. The output's own address (`/n/…`) opens only for its owner or when public, also for a named recipient with an AI account.

## Decisions for later review

- **The ordinary app frame, not a reduced reader's view.** The rail shows workspaces and conversations, which lead to onboarding. Alternative: a rail with only *Outputs*. Why: one frame to maintain, and nothing moves when the person sets up an AI account.
- **Onboarding stays the first view after sign-in.** Alternative: open *Outputs* first when something is shared. Why: the brief asks for one press, and a new person who came to work with an agent is not sent elsewhere.
- **Site text also comes first for a person with an AI account who opens a shared address.** Alternative: only for those without one. Why: that address was a way past the acknowledgement.
- **If it cannot be read whether site text is pending, a person without an AI account gets a retry, not the share.** Alternative: let them through, as the home page does. Why: no other step has asked them yet.
