# Prototype round 1: where subscription quota shows

Round: `design-system/prototypes/rounds/2026-12-16-kiintio-9q0a3y/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-16-kiintio-9q0a3y/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-16-kiintio-9q0a3y`.

## Axis and directions

The axis is **where and when quota meets the person**. All three directions
share one conversation, three subscriptions (Claude, ChatGPT, Google AI Ultra)
and seven states chosen from the bar at the top: plenty left; Fable near full
(Fable weekly 85 %, all models 40 %); 5-hour window full with the existing
limit notice in history; data three hours old; Gemini selected with no data;
extra usage carrying a full window; extra usage exhausted. "Kirjoita pitkä
tehtävä" fills the field: that is the "riittääkö?" moment.

| # | Direction | What it decides | When it wins | Its cost |
| --- | --- | --- | --- | --- |
| 1 | Valitsin | Quota lives in the model picker: subscriptions as groups, each model with its own bar and verdict ("85 % käytetty (Fable-raja)", "Täynnä, klo 14.20 asti", "Ei tietoa etukäteen"). The model chip gets a badge only when the chosen model is near or at its limit. | Quota matters at the moment of choosing a model, and a person who never switches is never bothered. | A long task is not checked unless the person opens the picker; the panel is the densest of the three. |
| 2 | Mittari | A small ring and number beside the model chip, always. Pressing it opens the subscription's windows, freshness, extra usage and the other subscriptions in one line each. With a long draft and a model near or at its limit, a sentence above the field says so and offers the other model in one press. | "Is there enough?" is answered before sending, without a detour. | A permanent number beside the field, which some will read as pressure; the composer row gets tighter on a phone. |
| 3 | Asetukset | The full report is a "Tilausten käyttö" card in Settings › Tekoäly with freshness and Päivitä. The conversation stays quiet until a limit is near or full: one plain line with a Kiintiöt link. | Quota is rarely tight and a quiet conversation is worth more than a glance. | Checking before a long task means leaving the conversation; when all is well the conversation says nothing. |

All directions keep the current limit-hit notice (`ServiceFailureRow`)
unchanged and only give it their own action: Vaihda malli, Näytä kiintiö or
Kiintiöt. None forecasts how much a task will use, because Habitat cannot know;
they say what is left, when it renews and how old the figure is. Stale data
keeps its last value with a clock mark and "Uudempaa tietoa ei saatu"; a
provider without data says "Ei tietoa etukäteen" and points to the limit notice
as the only signal. Extra usage carrying a full window is shown as a cost
(amber, euros left), not as a stop.

## Recommendation

**Mittari (2)**, with Settings' card from direction 3 as the place where the
same figures stay readable. The question this issue starts from is answered
before sending: the number is already beside the model, and the sentence above
a long draft appears only when there is something to decide, with the
alternative one press away. Direction 1 asks the person to know to look, and
direction 3 hides the answer behind navigation. The cost to watch is the
permanent number; a next round could test showing the ring only above a
threshold (for example 50 %).

## Host facts the view assumes

- Claude: the per-user `GET /api/oauth/usage` reply (undocumented): 5-hour,
  weekly all-models and per-model weekly windows with `resets_at`, and
  `extra_usage` (enabled, monthly limit, used credits), fetched by the person's
  own daemon with their own token. Response headers
  (`anthropic-ratelimit-unified-*`) refresh it between fetches.
- ChatGPT/Codex: `x-codex-primary-*` / `x-codex-secondary-*` headers on each
  reply reach Pi's `onResponse`, so the figure is as fresh as the last reply.
  The `wham/usage` endpoint exists but is unofficial and unused by Pi.
- Gemini via Pi's Google AI Ultra route: no data ahead of time; only the
  limit error with its wait.
- The issue's research note from the same day changes the preferred
  sources, not the directions: Claude's `usage_report.rate_limits` from the
  Agent SDK already shipped with claude-bridge over the undocumented OAuth
  endpoint, and the Codex app-server's `account/rateLimits/read`, which
  would make ChatGPT's figure fetchable ahead rather than per reply. The
  Anthropic and OpenAI terms it names must be settled before implementation.
- Freshness is a first-class field (fetched-at, stale flag); unknown fields
  are dropped rather than interpreted.

NOTES.md in the round covers polling (at most every 15 minutes while a view
is open, and after a turn), in-memory caching in the daemon, and behaviour
when the endpoint changes or fails.

## Checks

`check-round` passed: 132 captures, light and dark, 1440 and 390 px, every
direction's interactions, clean console, no horizontal overflow. High contrast
(`?theme=contrast`) was captured separately at both widths and checked by eye.
Screenshots are outside git under
`/var/tmp/agent-scratch/kiintio-9q0a3y/` and expire with scratch.

## Questions for Jari

1. Which direction (or combination) goes forward?
2. The terms question in the research note comes before any of this ships:
   is showing Claude and ChatGPT subscription limits inside Habitat within
   what the providers allow, or does it need their approval first?
3. What should the next round prototype: the chosen direction's threshold
   and wording (when the meter appears, what counts as "near"), the Settings
   card in detail, or automatic resumption after a reset, which this issue
   also raises?
