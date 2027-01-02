---
created: 2027-01-01
updated: 2027-01-02
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@amazingly-charming-amount', '@server-browser-hard-to-find', '@browser-card-loses-its-button', '@shown-place-goes-unnoticed']
preparation: ready
lane: unlaned
---

# The browser's button shows when the agent waits for the person there

## Description

When the agent needs the person in the server browser, it writes something like "go to the browser panel and sign in". Users at a pilot installation ask what the browser panel is (31.12.2026). The button in the strip of places looks the same whether the agent is waiting there or not.

The person who passed this on suggested that the icon could pulse while the agent waits. The maintainer agreed: a movement that says that something here needs you.

Two neighbouring things exist and do not cover this. The card in the conversation has a button that opens the browser (`browser-card-loses-its-button`), but the person may be looking elsewhere. The agent can point out a place when it is asked where something is (`shown-place-goes-unnoticed`), but that is one moment and not a state that lasts as long as the wait.

## Decision

The maintainer chose *Lippu* from round 1 (1.1.2027): the same mark in the strip, on the waiting conversation's row and in the header of the conversation being read. He also wants the knock of *Koputus* in it, and asked for variations of how the knock could look in the flag.

After round 2 (1.1.2027) the maintainer chose none of its knocks. He wants instead to see **how each of the three marks comes into being**: how the button in the strip takes on its blue look, how the request arrives in the list under *Your turn*, and how the notification arrives in the header. Each gets its own transition.

After round 3 (1.1.2027) the maintainer chose *Siirto* for a mark that comes into view where there was none. He wants one thing changed: the mark keeps **the browser's own icon**, also when it calls for attention, instead of turning into a flag. That needs an attention form of the icon, which (a) an icon already on the screen transforms into, and (b) arrives with *Siirto* where no icon normally stands.

## Next action

Round 6: Pudotus at about two seconds, with the label typed in. The flag of the released version stays until the maintainer has chosen.

## Constraints

- The signal is on only while the agent really waits for the person in the browser, and ends when they have done it or the agent goes on. A signal that stays on teaches people to ignore it.
- It works without movement too: with reduced motion, and for somebody who cannot see the movement, the state is still shown and named.
- Pressing it leads to the page that waits.
- Agent texts use the name that the button has in the person's own language.

## Acceptance Criteria

- [x] The maintainer has chosen a direction from a prototype.
- [x] While the agent waits for the person in the browser, the way there stands out in the strip and on a phone, and returns to normal when the wait ends.
- [x] The state is readable with reduced motion and by a screen reader.

## Decisions

### 2027-01-02T04:21:47Z · @jari

(via conductor) 2.1.2027 on round 4, translated: "I think Pudotus is perhaps the nicest. But looking at this I liked that the slower animation was actually nicer. Then we could also look at how the text under the icon changes. So let's riff on it." Chosen: Pudotus. Next round: its pace, and how the label below the icon changes with it.

### 2027-01-02T05:17:00Z · @jari

(via conductor) 2.1.2027 on round 5, translated: "An animation of a couple of seconds like this is good. I would still like the text to be something like it is being *typed* there. Let us riff." So the pace of about two seconds stands (Seuraus, 1.9 s). Next round: the word is typed.

### 2027-01-02T05:48:44Z · @jari

(via conductor) 2.1.2027 on round 6: chosen 1 Kohdistin. The design is settled: Pudotus in Seuraus's pace, then a caret types the word. Next action: build it; no further round.
