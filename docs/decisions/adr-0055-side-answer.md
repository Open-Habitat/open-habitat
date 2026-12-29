# ADR 0055: One side answer beside the running work

Accepted 2026-12-26 · @proto-conversation-branch

**Amendment, 2026-12-29:** Run the side answer in the conversation's Pi. The
first implementation was withheld: it started another Pi on a temporary
history copy and exposed credentials as links. A replacement write could
rotate a sign-in privately and lose it on shutdown, or a later write-back
could overwrite a new sign-in. Remove that process, its history copy and
reconciliation rather than improve them.

## The person's choice

*Kysy sivussa* and `/sivu` ask one question beside a running turn. Its answer
appears above the field. Closing hides it; the next message discards it.
Carrying a line to the field preserves the draft. The field is literal while
asking aside: a shell command, browser command or skill alias is question
text. This is an owner-only experiment, off by default. It neither creates a
conversation nor adds anything to the original's prompt queue, history, agent
events or displayed turn usage. It uses the person's model and allowance.

## Why the existing Pi

Recaps already use the conversation's registry; they wait for idle because of
the product's recap policy, not because Pi requires it. Titles are chosen in
the main turn, and the title command only writes the name. Icons use a
standalone registry and process, which would add a credential owner here.
A held-main stub test verified that the pinned Pi's registry can complete a
private read-tool round trip while the main turn continues. A private
companion request does not go through the ordinary prompt queue. Give the
side loop the recent finished conversation as text, bounded to about 30,000
estimated tokens. It has separate tools, output and deadlines, not a second
agent runtime. The last unfinished turn is not included.

On Claude subscription the pinned bridge's stateless one-shot path uses the
same native Claude configuration and sign-in as the main query, with no
resume, transcript persistence or tools. Give it only recent conversation
text. If a file is needed, it says it has not read it and suggests asking the
main agent. Do not enlarge its excerpt on an assumption about cache savings.
The bundled Claude Code runs in safe mode, with no user/project settings or
MCP configuration, skills or plugins. Decline if dropping user settings
could change the connection, or if the live query used a different native
executable or connection environment. Administrator-managed policy and its
hooks still apply; safe mode does not bypass them. Bare mode would turn off
native subscription sign-in and is not used.

## Sign-in and read-only boundaries

- **F1/F3:** A side request uses the live Pi's own model runtime. Card close
  cancels its request, not the main turn or Pi's protected credential save.
  A Claude one-shot still has a native child: card close discards the reply
  without stopping the child mid-refresh. A daemon's hard death has the same
  limitation as for an ordinary conversation: if the provider invalidates a
  token before its replacement is durable, no local lock can recover it.
- **F2/F3:** The pinned Pi CLI and SDK use the same lock lifetime, replace the
  resolved auth path under that lock, and get time for protected writes on
  graceful shutdown. Stock Pi binaries outside this runtime are not changed.
- **F4/F7:** Read, list, find and literal grep only access ordinary workspace
  files and directories. `.gitignore` is a guarded, bounded read. Grep checks
  a small binary prefix and streams with bounded lines and match context.
- **F5/F6:** The side call refuses executable Pi credential and header values
  and excludes multiplayer web tools. These controls are per request, so
  concurrent main inference retains its ordinary policy.
