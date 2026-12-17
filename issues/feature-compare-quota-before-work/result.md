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

# Prototype round 2: all subscriptions in one view

Round: `design-system/prototypes/rounds/2026-12-16-kiintio-2-6h4aa4/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-16-kiintio-2-6h4aa4/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-16-kiintio-2-6h4aa4`.

Answers Jari's question from round 1: a view that shows every quota together
(Claude, ChatGPT, Google, and OpenCode Go when connected).

## Axis and directions

The axis is **where the overview lives and how one gets there**. All three
keep round 1's Mittari beside the model chip, the existing limit notice and
the "riittääkö?" line above a long draft; each of them leads to the same
overview within a direction (the notice's action becomes "Kaikki tilaukset").
The bar at the top switches between one, three and four connected
subscriptions and six states: plenty; Fable near full; Claude full with the
limit notice; ChatGPT's weekly window full and credits carrying it; stale data;
Claude full and extra usage carrying it.

Every overview opens with the same first glance, one sentence: the
subscription closest to a limit, which window, and when it renews ("Lähimpänä
rajaa: Claude, Fable-viikko 85 %. Uusiutuu ma 21.12. klo 7.00."), followed by
stale and unknown subscriptions by name. Below it each subscription shows its
windows with reset times, freshness, and what carries a full window (extra
usage in euros, ChatGPT credits). The order of subscriptions is fixed, so rows
do not jump as states change; the tightest one is lifted into the sentence
instead. Google AI Ultra says "Ei tietoa etukäteen" with a dotted bar and the
one fact Habitat knows itself: when the limit was last hit and how long it
lasted.

| # | Direction | What it decides | When it wins | Its cost |
| --- | --- | --- | --- | --- |
| 1 | Sivu | The overview is a page of its own, Settings › Tekoäly › Tilausten käyttö: first glance, a full card per subscription, Päivitä on stale data, and which subscriptions are not connected. Mittari's panel stays about the current model and ends in "Kaikki tilaukset (3) ›". | Looking at all quotas is occasional and deliberate, and the page is the one place that also says what is not connected and how the figures are fetched. | Leaves the conversation; on a phone it is a full navigation away and back. |
| 2 | Paneeli | The overview is Mittari's own panel: first glance, the current model's subscription open, the others as one-line rows (bar and verdict) that open in place. The limit notice and the riittääkö line open the same panel. | The question comes up while working, right before sending, and one press should answer it without leaving the field. | The panel gets long with four subscriptions and an open row; on a phone it is a tall bottom sheet. |
| 3 | Sivupalkki | A "Tilaukset" block at the bottom of the rail shows each subscription in one line, always, across every conversation; pressing it opens the full report in a sheet beside the conversation. | Several subscriptions are used in parallel and a glance without any press is worth a permanent place. | A new permanent region in the rail, competing with conversations for height; on a phone it is behind the menu, so it is no faster there than the meter. |

## Recommendation

**Paneeli (2)**, with Sivu's page (1) kept as the Settings home for the same
figures (it is round 1's recommended card grown to every subscription, and
the place for what is not connected and how often figures are fetched). Round
1 put the answer to "is there enough?" beside the model chip; the panel
extends that same press to every subscription, so there is one door to quota
rather than two. The rows stay one line until opened, and the first glance
answers which subscription is tightest before any row is read. Sivupalkki is
the strongest for someone who juggles three subscriptions daily, but it adds
a permanent region for a question that is usually answered by the meter
already, and it loses its advantage on a phone.

## Host facts the view assumes

The sources are those of round 1 and the issue's research note: Claude's
windows, per-model weekly window and extra usage (Agent SDK
`usage_report.rate_limits` or the OAuth usage endpoint); ChatGPT/Codex
primary and secondary windows and credits from the Codex app-server's
`account/rateLimits/read`, refreshed by response headers; OpenCode Go from
`GET /inference/go/v1/usage` (5-hour, weekly and monthly in the prototype; the
exact fields are to be confirmed); Google AI Ultra nothing ahead, only
Habitat's own record of the last limit error. Each subscription needs its own
fetched-at and stale flag, and the daemon fetches per person, with their own
credentials, as round 1's NOTES.md describes.

## Checks

`check-round` passed: 204 captures, light and dark, 1440 and 390 px, every
direction's interactions, clean console, no horizontal overflow. High
contrast at both widths, the phone drawer with the rail block, the rail rows
and the one-subscription states were captured separately and checked by eye.
Screenshots are outside git under `/var/tmp/agent-scratch/kiintio-2-6h4aa4/`
and expire with scratch.

## Questions for Jari

1. Which direction goes forward: Paneeli with the Settings page, or another
   combination?
2. Should the last-known limit hit for Google ("Raja tuli viimeksi vastaan
   ma 14.12. ja aukesi 4 tunnissa") stay? It is Habitat's own record, not a
   figure from Google, and needs a small per-person memory of past limit
   notices.
3. What should the next round prototype: the meter's threshold and wording
   (when it appears at all, what counts as near), automatic resumption after a
   reset, or the chosen overview's states in detail (fetch failing, a
   subscription disconnected, extra usage switched on from the view)?

# Prototype round 3: the Settings › Käyttö page

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-3-pkm959/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-3-pkm959/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-3-pkm959`.

Follows Jari's direction after round 2: a **Käyttö** item in the account
menu (between Asetukset and Palvelimen ylläpito) opens Settings › Käyttö,
listed right under Tekoäly. The page is the main object.

## Axis and directions

The axis is **which question the page is organised around**. All three share
the frame, the account menu item, a one-sentence first glance, "Miten luvut
haetaan" (the routes), and one hint outside the page: a line above the field
only when the chosen model is near, at or past a limit ("Fable 5: Fablen
viikkokiintiöstä käytetty 85 %. Uusiutuu ma 21.12. klo 7.00. Käyttö ›"); the
limit notice's action becomes "Näytä käyttö". The model picker is unchanged.

| # | Direction | What it decides | When it wins | Its cost |
| --- | --- | --- | --- | --- |
| 1 | Tilaukset | One card per subscription and API key, like the Tekoäly page: each window as a bar with reset time, extra usage or credits, an explicit "Ei tiedetä" line, source route and fetch time, Päivitä when old. | The page is a reference: how much of each is used and where the number comes from. | "Which model can I start with?" is left for the reader to work out. |
| 2 | Mallit | One row per model, grouped Voit aloittaa / Lähellä rajaa / Odottaa / Ei tietoa etukäteen / Maksetaan käytöstä, with the sentence "Fablen viikkokiintiöstä käytetty 30 %" and reset time; a row opens to every window that binds the model. | The question is "what can I start now?", in the words of the model picker. | Rows move between groups as states change; one subscription repeats under several models. |
| 3 | Tahti | One card per subscription; each window shows use against how much of the window has passed (a tick on the bar) and says "Tahti riittää" or "Tällä tahdilla täyttyy su 20.12."; below, a timeline of what opens next. Keys and Google in a short list at the end. | The question is "will it last until it renews, and when do I get more?" | Pace is a straight line from the window's start and knows nothing of working hours; it needs its one-line legend. |

API keys: OpenRouter's own spend and limit (`/api/v1/key`); for an Anthropic
key only Habitat's own sum of its conversations (Pi records tokens and cost per
message), labelled as not Anthropic's figure and not covering other use.
Google AI Ultra shows "Ei tietoa etukäteen" plus Habitat's own record of the
last limit hit.

## Recommendation

**Mallit (2)**, with Tilaukset' card (1) as what a row opens to. It answers
the question the issue starts from, in the model picker's own terms and with
Jari's sentence form; source and freshness stay one press away. Tahti's pace
line is the most informative single idea in the round and could be added to
the opened row's windows if Jari likes it, rather than being a page of its
own.

## Host facts the view assumes

As rounds 1–2: Claude via Agent SDK `usage_report.rate_limits` (5-hour,
weekly, per-model weekly, extra usage); ChatGPT via Codex app-server
`account/rateLimits/read` (primary/secondary windows, credits); OpenCode Go
`GET /inference/go/v1/usage` (fields to confirm). New here: OpenRouter key
`GET /api/v1/key` (usage, limit), and Habitat-side spend summed from Pi's
per-message usage for keys whose provider gives nothing. Pace needs each
window's length as well as its reset time. Each source carries its own
fetched-at and stale flag.

## Checks

`check-round` passed: 148 captures, light and dark, 1440 and 390 px, every
direction's interactions, clean console, no horizontal overflow. High
contrast at both widths, the account menu with Käyttö, and the bottom of the
page were captured separately and checked by eye. Screenshots are outside git
under `/var/tmp/agent-scratch/kaytto-3-pkm959/` and expire with scratch.

## Questions for Jari

1. Which direction, or which combination (e.g. Mallit rows opening to
   Tilaukset' cards, with Tahti's pace line)?
2. Is the single hint above the field enough outside the page, or should the
   model picker also carry a mark?
3. Is Habitat's own spend sum for an API key useful, or misleading when the
   key is used elsewhere too?

# Prototype round 4: quota rings in the left sidebar

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-4-y3fprk/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-4-y3fprk/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-4-y3fprk`.

Jari chose Tilaukset for Settings › Käyttö in round 3 and asked for a ring
per subscription in the left sidebar with the provider's logo in the middle.
The sidebar is the production `WorkspaceRail` (wide, narrow and the phone
drawer) with `NowSections`, workspace rows and the round 3 account menu.

## Axis and directions

The axis is **where the rings sit and what one ring shows when a
subscription has two windows**. Shared by all three: the ring and logos
(production `ProviderMark`; OpenCode Go has no logo in the product, so "Go"),
the tooltip (every window with percentage and reset time, fetched time, age
of old data), press opening Asetukset › Käyttö at that subscription's card,
and the states: plenty, near the limit (Fable weekly 85 %), full (5-hour,
opens 14.20), extra usage carrying, old data, signed out (ChatGPT), and no
data (Google AI Ultra). Colour marks only the exception, and each state also
has a shape: closed circle when full, faded arc and clock when old, dashed
ring and "?" when unknown, dashed ring, grey logo and "!" when signed out,
"+" when extra usage carries.

| # | Direction | What it decides | When it wins | Its cost |
| --- | --- | --- | --- | --- |
| 1 | Alhaalla | Rings on the account row at the bottom; nested arcs, outer the week (or month if tighter), inner the 5-hour window. Narrow rail: a column above the avatar. | Zero extra height; both windows visible without hover. | Two thin arcs at 32 px have to be read up close, and the logo is smallest here. |
| 2 | Ylhäällä | Rings under Etusivu and Hae; one arc, the tightest window. A caption under the ring only when something is off: "14.20" when full, "8.50" when old, "Kirjaudu", "lisä". Narrow rail: a column under the home icon. | One arc reads at a glance and the logo is largest; when it matters, the caption says when it opens. | Which window the arc is is only in the tooltip; the conversation list moves down one row. |
| 3 | Osiona | A Tilaukset section under the workspaces: ring, name and a short line ("5 h 12 % · vk 22 %", "Täynnä, aukeaa klo 14.20", "Kirjaudu uudelleen"); split ring, left half 5 h, right half week. Narrow rail: rings only. | Numbers without hover, also on the phone where there is no hover. | Four rows of rail height, and the text duplicates what the page says. |

The Käyttö page is round 3's Tilaukset, refined: the card head carries the
same ring as the rail, the card the rail opened is highlighted and scrolled
to, a signed-out card says so and offers "Kirjaudu uudelleen", each
subscription card has "Sivupalkissa" to hide its ring, a line explains how to
read the ring, and API keys say they have no ring because they have no
windows.

## Recommendation

**Ylhäällä (2)**. A single arc with the logo is the ring Jari described and
reads at a glance; the caption appears only when there is something to act
on (when it opens, sign in again), and the tooltip and the page carry both
windows. If moving the conversation list down a row is not wanted, the same
single-arc ring with captions fits Alhaalla's place beside the account.

## Host facts the view assumes

As round 3, plus: the rail needs every subscription's windows, fetched-at
and stale flag at all times, not only when the Käyttö page is open, so the
host keeps the quota snapshot fresh (after each agent turn and at most every
15 minutes while a browser is attached) and pushes it with the other rail
state. Sign-in expiry has to be distinguishable from "no data".

## Checks

`check-round` passed: 192 captures, light and dark, 1440 and 390 px, every
direction's interactions (scenarios, ring press from the wide rail, the
narrow rail and the phone drawer, Päivitä, Kirjaudu uudelleen, the
Sivupalkissa switch), clean console, no horizontal overflow. Tooltips and
high contrast were captured separately and checked by eye. Screenshots are
outside git under `/var/tmp/agent-scratch/kaytto-4-y3fprk/` and expire with
scratch.

## Questions for Jari

1. Which placement, and which ring: nested, tightest, or split?
2. Should Google AI Ultra, with no data before the limit, have a ring at all,
   or only appear once it has hit a limit?
3. Is the "Sivupalkissa" switch on the page worth having, or should every
   subscription always show?

# Prototype round 5: quota rings inside the account menu

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-5-typss0/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-5-typss0/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-5-typss0`.

Jari rejected the rings in the sidebar in round 4: they belong inside the menu
that opens from the person's own name. Nothing about quota sits in the sidebar
now. The menu is production's `Menu` with `AccountShelf`'s items, quick
choices (Teema, Agentin työ, Äänet) and texts, and production's bottom sheet
on the phone; the only addition is the Käyttö item that opens Asetukset ›
Käyttö (round 3's Tilaukset page, as refined in round 4).

## Axis and directions

The axis is **where in the menu the rings sit and what can be pressed**.
Shared by all three: the ring and logos, the states (plenty, Fable weekly near
at 85 %, 5-hour full until 14.20, extra usage carrying, old data, ChatGPT
signed out, Google AI Ultra unknown) with a shape for each, and the Käyttö
page opening at the pressed subscription's card.

| # | Direction | What it decides | When it wins | Its cost |
| --- | --- | --- | --- | --- |
| 1 | Ylhäällä | A row of 40 px rings under the name; nested arcs (outer week or month, inner 5 hours); a word under a ring only when something is off ("85 %", "14.20", "lisä", "Kirjaudu"). Each ring is its own button with the round 4 tooltip; press opens its card. | The rings are the first thing in the menu and large enough to read; both windows are visible. | The menu grows by a row; the numbers need hover or the page, and the phone has no hover. |
| 2 | Kohdassa | The rings are the Käyttö item's content: four 24 px tightest-window rings at the item's end, and a second line only when something needs attention ("Claude täynnä, aukeaa 14.20", "ChatGPT: kirjaudu uudelleen"). The whole item is one press, opening the page at the subscription that needs attention. | The quietest: the menu stays almost as it is, and the Käyttö item tells whether opening it is worth it. | A single ring cannot be pressed or inspected; small rings, one window only. |
| 3 | Riveinä | Under Käyttö, one menu item per subscription: split ring (left 5 hours, right week), name, and "5 h 34 % · nollautuu 14.20", "Täynnä · aukeaa 14.20", "Kirjaudu uudelleen", "Ei tietoa etukäteen". Rows are real menu items (arrow keys, typeahead); press opens that card. | Numbers without hover, the same on the phone sheet; every subscription is one press from its card. | Four more rows, and the menu widens to its 22 rem maximum. |

The name button: "Nimessä › Rengas kun lähellä" shows the one restrained
option, a small ring of the subscription concerned in the corner of the
avatar, where production puts the muted-sound mark, only when a subscription
is near or at its limit (not for old data, unknown or signed out). The
button's accessible name says the same ("Aino, Tilivalikko, Claude täynnä").

## Recommendation

**Riveinä (3)**. It is the only direction where the numbers and reset time
read without hover, which the phone sheet needs, and its rows are ordinary
menu items, so keyboard and screen reader get the same thing without nested
buttons. The four rows sit right under Käyttö, so the menu stays grouped. For
the name: show the small ring only when a subscription is full or near the
limit; with every subscription fine, the name stays as it is.

## Host facts the view assumes

As round 4: every subscription's windows, fetched-at, stale and signed-out
state are available when the menu opens, without fetching then. The
implementation widens `Menu`'s item `description` from string to element
(directions 2 and 3); direction 1 closes the desktop menu through
`RootMenuTriggerStateContext`, as the Äänet row's link does.

## Checks

`check-round` passed: 296 captures, light and dark, 1440 and 390 px, every
direction's interactions (scenarios, opening the menu in the wide and narrow
rail and as the phone sheet, pressing a ring, the Käyttö item and a row,
the name mark, Päivitä, Kirjaudu uudelleen, the Tilivalikossa switch), clean
console. Tooltips and high contrast checked separately by eye. Screenshots
are outside git under `/var/tmp/agent-scratch/kaytto-5-typss0/` and expire
with scratch.

## Questions for Jari

1. Which placement: a row at the top, the rings in the Käyttö item, or one
   row per subscription?
2. The name button: nothing at all, or the small ring when near or full?
3. Should Google AI Ultra, with no data before the limit, be in the menu at
   all?

# Prototype round 6: pace in the Kohdassa rings

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-6-p7ahx2/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-6-p7ahx2/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-6-p7ahx2`.

Kohdassa stays as chosen in round 5: the production account menu, 24 px rings
with provider logos as the Käyttö item's content, a second line only when
something needs attention, one press to the Käyttö page. The addition is
**pace**: how far use is ahead of or behind an even spend over the window
(`difference = used % − elapsed %`; 61 % used when 46 % of the week has passed
is 15 points ahead).

## Axis and directions

The axis is **how the pace shows at ring size, in the ring's hover card, and
on the Käyttö page card**.

| # | Direction | Ring (24 px) | Item's second line | Hover card and page card | Its cost |
| --- | --- | --- | --- | --- | --- |
| 1 | Merkki | A tick across the ring where use would be at an even pace. The arc past the tick is ahead; far ahead turns the arc amber. | Only when something needs attention; far ahead now counts: "Claude: tällä tahdilla täynnä huomenna n. 13.40". | The same tick on each window's bar; "aikaa kulunut 46 %"; when ahead, "Tällä tahdilla täynnä huomenna noin klo 13.40, 3 päivää ennen uusiutumista." | The tick is small and read by its position on the dial; near the start or end of a window it sits on the arc's end. |
| 2 | Aikakaari | A thin dark outer arc for elapsed time (a second hand) around the use arc. Whichever arc is longer tells the pace. | As Merkki. | Two stacked bars: use and a thin time bar; text as Merkki. | Two arcs and a logo at 24 px; a small difference between the arcs' ends does not show. |
| 3 | Sanoin | The ring unchanged; a signed number under it: "+29", "−42", "±0", reset time when full, "uusi" just after reset. | Always a sentence: the subscription furthest ahead ("Claude 12 pistettä edellä tahdista"), attention as the others, or "Kaikki tahdissa tai jäljessä". | A "+27" chip and "27 pistettä edellä: tällä tahdilla täynnä tänään noin klo 12.40, 2 tuntia ennen uusiutumista." | The item grows by a line; "points ahead" has to be learned once. |

Shared by all three:

- Bands: more than 10 points behind is "well behind", −10…+5 "on pace",
  +5…+15 "ahead", over 15 "far ahead" (amber, raised to the item's second
  line). A window less than a tenth gone is not judged ("jakso alkoi juuri"),
  because one early burst would read as running out. A full window shows its
  reset time, not a pace. A projection is always "tällä tahdilla" and "noin":
  it does not forecast any task.
- **Which window the indicator follows** is the top bar's "Tahti seuraa":
  *Kiireisintä* (default) follows a full window, else the window furthest
  ahead of its pace, the week winning a tie; *Viikkoa* always follows the
  tightest long window, and the 5-hour session enters the ring only when
  full. The followed window is marked "renkaassa" on the card. The state
  "5 h kiirehtii, viikko ei" shows the difference.
- Hovering a ring (mouse only) opens a card beside the menu with every window
  and its pace. The item's accessible name carries the same facts, and on the
  phone the page does, because touch has no hover.
- Unknown (Google AI Ultra) and signed out: dashed ring, no pace. Old data:
  the pace is computed from the old figure, and says so.

States in the top bar: well behind, on pace, ahead, far ahead, full, session
ahead but week not, old data, signed out; narrow rail and the phone sheet as
before. "Now" is Thu 17.12. 12.00; the week began Mon 14.12. 7.00 (46 %).

## Recommendation

**Merkki (1)**, following the *Kiireisintä* window. The tick reads at 24 px
without growing the menu, it is the same mark on the ring and the page bars,
and the case that matters (will run out before reset) is still said in words
on the item's second line, so the phone needs no hover. Aikakaari's second
arc does not separate at 24 px. Sanoin is the choice if the amount ahead
should be a number in the menu itself, at the cost of a taller item.

## Host facts the view assumes

As rounds 4–5, plus each window's length and reset time, so the elapsed share
is computable from the same snapshot (already present in the Claude, Codex
and OpenCode Go routes). The hover card is portalled outside the menu item,
since a menu item cannot hold a second interactive element.

## Checks

`check-round` passed: 300 captures, light and dark, 1440 and 390 px, every
direction's interactions (states, follow rule, menu in the wide and narrow
rail and as the phone sheet, the Käyttö item, Päivitä, Kirjaudu uudelleen),
clean console. Hover cards and high contrast checked separately by eye.
Screenshots are outside git under `/var/tmp/agent-scratch/kaytto-6-p7ahx2/`
and expire with scratch.

## Questions for Jari

1. Which way to show the pace: tick, time arc, or a signed number?
2. Should the ring follow the most hurried window (the 5-hour session can take
   it over) or always the week?
3. Are the band limits (−10, +5, +15 points) about right?
