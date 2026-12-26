# ADR 0055: One side answer beside the running work

Accepted 2026-12-26 · @proto-conversation-branch

Side answers are not available in v0.2.0 because the isolated run can cause people to lose their AI sign-in; credentials need one shared store and lock before the feature can ship.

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

## Amendment: the answer reads only the recent part

The first version copied the whole active branch, up to 32 MiB. A new native
session has no prompt cache, so a quick question in a conversation of several
hundred thousand tokens made the side run pay for all of that history again
and could not finish within the wait. The copy is now the recent part only:

- It starts from what the session's own latest compaction left (its summary
  and the entries from `firstKeptEntryId`), and from the end backwards takes
  whole turns up to about 30,000 tokens, estimated from text as Pi estimates
  tokens (about four characters each). The number lives in one constant,
  `sideAnswerHistoryTokens`. A kept turn always starts with its person message
  or other turn beginning; a kept tool call always keeps its result.
- The person's messages and the agent's finished answers matter most: old
  thinking and tool output are dropped first, then older whole turns. The
  newest turn's conversation text is kept even if it alone crosses the bound.
- The copied session carries no stored system prompt messages, and the
  compaction's stored `systemMessage` is removed. The side Pi is launched with
  `--no-context-files` and empty `--system-prompt`/`--append-system-prompt`
  values, so personal and project `AGENTS.md`/`CLAUDE.md`, `SYSTEM.md` and
  `APPEND_SYSTEM.md` instructions are not loaded. What remains is the pinned
  Pi's own prompt, its four read-only tool declarations and the workspace
  path: measured at about 1,300 estimated tokens, where the old copy's stored
  system prompt and project instructions were about 7,200.
- When anything was left out, the prompt tells the side run that the older
  part is missing and that it can read files in the workspace. The result
  carries `limited: true` and the card shows one short line in every shipped
  language that the answer is based on the latest part of the conversation.

The reason is cost and latency: in a synthetic ~500,000-token session with
big tool outputs, the provider request fell from about 534,000 estimated
tokens to about 16,700 (and from 2.14 MB to 67 KB), while time to the first
word against an immediate fake provider was about 0.43–0.60 s before and
0.37–0.48 s after across two runs. The bound is about what was sent, not a
guarantee for how long a model thinks.

## Limits and lifetime

- One side answer at a time per conversation. The copy lives in
  `~/.local/state/open-habitat/side-answers/side-<uuid>/`, mode 0700, with its
  session file mode 0600.
- The copy is removed when the answer finishes or fails, when the card is
  closed, when the request is aborted (the browser goes away or sends the next
  message), and on daemon restart, which sweeps leftover directories.
- A question is at most 4,000 characters, an answer is returned at most 16
  KiB, the recent history is bounded to about 30,000 estimated tokens of whole
  turns after the latest compaction (with the 32 MiB file bound kept as a
  safety limit), and one side answer waits at most 3 minutes. The wait was
  raised from 60 seconds because a high thinking level on a slow model can
  take longer than a minute even with the small history; the person can close
  the card at any time, which aborts the run and removes the copy.
- It uses the conversation's model and thinking level and spends the person's
  own allowance beside the original. Nothing about the question or answer is
  stored in the conversation, the snapshot or a separate store; the browser
  keeps the hidden card only until the next message.

## Amendment: the side run's own environment and reading tools

The side run starts from an agent directory of its own inside the temporary
side-answer directory, named by `PI_CODING_AGENT_DIR`, holding only what is
needed to reach the model: a minimal `settings.json` with project trust never,
a copy of the person's `models.json` provider definitions (mode 0600) and a
link to the person's Pi `auth.json` sign-in. It has none of the person's
settings, packages, extensions, skills, hooks, MCP servers or bridge
configuration, so startup cannot resolve or install a configured package and
no user extension or hook runs. The Claude bridge gets its own empty
`CLAUDE_CONFIG_DIR` inside the same directory, with only a link to the
person's `.credentials.json` sign-in and a minimal `.claude.json` onboarding
record; no Claude settings, plugins, hooks or MCP servers are loaded, strict
MCP configuration is the bridge default, and the bridge's state and Claude's
transcripts live under the temporary directory, so removing it removes them
too. Sign-in links share the original file: Pi's auth store writes in place
under a lock that follows the link, and if a writer replaces the link with a
regular file (Claude's atomic write), the daemon writes the refreshed file
back to the original after the side process exits, only when the original is
still the file it started from. A newer original wins.

The side run's reading tools are the product's own `read`, `grep`, `find` and
`ls` in an extension inside the same temporary directory, replacing Pi's
built-ins. They resolve links first and refuse anything that is not an ordinary
file or directory, and anything under `/proc`, `/sys` or `/dev`; accepted files
are opened without following the final link and checked again on the open
descriptor. `grep` and `find` walk only accepted files and do not download
tools. Pi's tool allowlist still declares exactly `read,grep,find,ls`; there is
no bash, no MCP server, no project extension or skill discovery, no Habitat
companion tool and no Taskfleet extension. The side run carries none of the
original conversation's Habitat environment variables or process socket. Its
provider infrastructure (the Claude bridge and key proxy route) is loaded only
to reach the model, and the same policy extension turns off the bridge's
carried native web search and fetch tools for this run.

A side answer is accepted only from a completed assistant message end event
of this side invocation, followed by its settlement; the copied history's
earlier answer is never read as the new answer, so a side process that exits
or crashes without producing one fails.

In the browser the side-question field is literal question text: `!` shell
commands, browser commands, skill aliases and acting completions are disabled
while asking aside. Carrying an answer to the field keeps an unfinished draft
and appends the carried text after it, separated by a blank line.

## What it may do and who may ask

The side run's tool list allows only the guarded reading tools described
above (`read`, `grep`, `find`, `ls`). It has no bash, no MCP servers, no
provider discovery of project extensions or skills, no Habitat companion tools
(questions, wakes, notices, processes, offers) and no Taskfleet extension. It
carries none of the original conversation's Habitat environment variables or
process socket. Its provider infrastructure (the Claude bridge and key proxy
route) is loaded only to reach the model.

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
