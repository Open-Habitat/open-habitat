# ADR 0055: One side answer beside the running work

Accepted 2026-12-26 · @proto-conversation-branch

A person can ask one question beside a running turn without creating a
conversation, interrupting the work or putting anything in the conversation's
history. The answer appears above the message field, can be carried into the
field, and disappears when closed or when the next message is sent.

## How the answer is made

The daemon makes a copy of the conversation's own Pi session file up to the
last finished answer (a text answer that ended normally, not the turn being
run), in a temporary directory it owns. It launches a separate pinned Pi on
that copy with the conversation's model and thinking level. The original
session file is only read, and the running Pi is never sent a fork, clone or
change. The copy is not discovered as a conversation.

A copy starts a separate native session. With the Claude bridge, a new Pi
session id has no stored bridge state, so the first call creates a fresh
Claude Code session and imports the copied history into it; it does not reuse
or write the original Pi session's bridge state or transcript. The live Claude
subscription path is not exercised by the automated test.

## Limits and lifetime

- One side answer at a time per conversation. The copy lives in
  `~/.local/state/open-habitat/side-answers/side-<uuid>/`, mode 0700, with its
  session file mode 0600.
- The copy is removed when the answer finishes or fails, when the card is
  closed, when the request is aborted (the browser goes away or sends the next
  message), and on daemon restart, which sweeps leftover directories.
- A question is at most 4,000 characters, an answer is returned at most 16
  KiB, the copied history at most 32 MiB, and one side answer waits at most 60
  seconds.
- It uses the conversation's model and thinking level and spends the person's
  own allowance beside the original. Nothing about the question or answer is
  stored in the conversation, the snapshot or a separate store; the browser
  keeps the hidden card only until the next message.

## What it may do and who may ask

The side run's tool list allows only Pi's built-in reading tools: `read`,
`grep`, `find` and `ls`. It has no bash, no MCP servers, no provider discovery
of project extensions or skills, no Habitat companion tools (questions, wakes,
notices, processes, offers) and no Taskfleet extension. It carries none of the
original conversation's Habitat environment variables or process socket. Its
provider infrastructure (the Claude bridge and key proxy route) is loaded only
to reach the model.

Only the person in their own conversation may ask. The route is absent from
the guest socket and the shared-conversation view has no button, so a
participant never sees or asks a side question and no one else receives it.
The feature is behind an experimental switch, off by default; with it off the
route is not found and the interface is unchanged.

## Decisions for later review

- **Separate copy rather than RPC fork/clone.** Chosen: we write the copy from
  the session file while the original keeps running. Alternative: Pi's own
  fork/clone, which changes the running session's identity and cannot leave
  the original untouched.
- **Request-scoped run and copy.** Chosen: the side answer is an HTTP request
  whose cancellation stops the child and removes the copy; a restart sweeps
  survivors. Alternative: a daemon registry of open side answers, which would
  be a second store of temporary state with its own expiry.
- **Read-only by tool allowlist.** Chosen: launch with only the reading tools,
  no extensions that act and no Habitat environment. Alternative: a prompt
  asking the model not to write, which is not enforcement.
