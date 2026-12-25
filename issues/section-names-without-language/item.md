---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/section-names-without-language
closed: 2026-12-25
---

# Agents invent section names when the person has not chosen a language

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

### Agents use English or invented section names when the person has never chosen a language (new)

- **Steps:** leave Settings › Appearance › Language at *Järjestelmä*, the default, with the page in Finnish. Ask for a reminder and where the conversation is until then.
- **Expected:** *Hiljaiset*, as on the screen.
- **Observed:** "Quiet-osiosta — suomeksi se näkyy yleensä Hiljainen-kohtana" (GPT) and "Quiet (Hämärä/Lepotila)" (Haiku). The launch text says *The person's interface language is not known* and gives the English names.
- **Cause:** `internal/daemon/agent_interface_linux.go` reads only the language stored for the account. v0.1.26's agent skill used the Finnish names, so this is a step back for Finnish speakers.
- **Repro:** 2 of 2, one per model. With a language chosen, the names were right in Finnish, Japanese, Chinese and English (one reminder request each).


## Next action

Tell the agent the names when no language is stored. The smallest way: the launch part names the sections in every shipped language and says to use those of the language the person writes in. No new channel from the browser.

## Acceptance Criteria

- [x] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
