# Sent agent message: prototype round 1

Jari found that the sent message (A Peili) reads too much like a received
one: same filled surface, same accent edge, same header line. Round
`design-system/prototypes/rounds/2026-12-16-lahetetty-viesti-77qd1f/`
explores what a sent message is in the agent's turn, so that it reads as an
action the agent took. The received letter stays the production
`AgentLetter direction="in"` in every direction and is shown beside it: two
fictional conversations side by side (stacked at 390 px), with a short
message, a long one, a quote reply, a queued message that arrives when the
target's turn ends, a refused send, and messages in both directions in each
conversation. Light, dark and high contrast are switchable.

Build and check (from the repository root; `dist/` is untracked):

```
node design-system/prototypes/build-round.mjs rounds/2026-12-16-lahetetty-viesti-77qd1f
node design-system/prototypes/check-round.mjs rounds/2026-12-16-lahetetty-viesti-77qd1f --out <dir>
```

The page is `design-system/prototypes/dist/2026-12-16-lahetetty-viesti-77qd1f/offline.html`.
The check passed: 56 captures, three directions, light and dark, 1440 and
390, no console errors.

## Directions

1. **Rivi.** The send is a work row like a tool: "› Lähetti viestin ↗
   Kevään uutiskirje · 12.43 · ✓ Perillä 12.43" and the first line of the
   text. Pressing it opens the whole message and its quote. No card at all.
   Cost: the text is closed; a long message has to be opened.
2. **Kuitti.** Its own card in the agent's column: outline with no fill, a
   thicker grey start edge, a "↗ Lähetetty" mark and a delivery track
   Lähetetty → Jonossa → Perillä at the bottom. Cost: still a card in the
   flow, and the largest.
3. **Liite.** The agent's own reply carries the send: "↗ Lähetin
   keskusteluun … · state" and the message as a quotation, a long one cut
   with "Näytä koko viesti". Without a reply the quotation stands alone.
   Cost: depends on a reply; alone it is weaker, and the stage no longer
   closes at the send.

## Recommendation

Rivi. A sent message is something the agent did, and the turn already has a
language for that: the work row. It is the only direction where the sent
form shares nothing with the received letter, it costs one line, it carries
the target, time and delivery state where the reader looks for work, and the
link takes the person to the message in the other conversation, where it is
read in full as a letter. Kuitti is the fallback if Jari wants the text open
by default.

## Host data the directions assume

- "Perillä" and its time do not exist yet. `agent_message_sent` carries only
  the state at send time (`pending`/`held`). Queued → delivered needs the
  daemon to tell the sender's history when the target took the message in.
- A refused send is a failed tool row today, because history recognises only
  the successful typed result. Drawing it in the sent form needs a typed
  refusal from the CLI.

## Question for Jari

Which direction, and what should the next round prototype: the chosen
direction's delivery states once the host can report "Perillä" (including
how a refused send offers a retry), or the received letter's long-message
read-more, which the implementation still lacks?
