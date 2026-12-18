---
created: 2026-12-16
updated: 2026-12-18
type: feature
reporter: jari
status: testing
priority: normal
preparation: ready
lane: quota-visibility
---

# See whether the subscription lasts before starting work

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) show subscription usage before work starts. Some forecast whether the quota lasts until it renews, and say how fresh the figure is. Open Habitat warns once a limit has been hit and knows the reset time. It has no view that answers "is there enough for this long task?" before starting it. Two of the four can also resume automatically when the quota resets.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: which providers expose usage at all through Pi; where the view lives (the composer, the model picker, Settings); what is shown when the data is stale or unknown; and whether automatic resumption after a reset belongs here.

## Comments

### 2026-12-16T10:24:22Z · @conductor

Maintainer decision 16.12.2026: bring subscription quota visibility into the product. A host-side probe already reads the Claude subscription's limits (weekly all-models, weekly per-model such as Fable, 5-hour, reset times, extra-usage state) from the same endpoint Claude Code's /usage uses. Next action: a prototype round for where and how the quota shows; implementation follows the chosen prototype.

### 2026-12-16T10:33:30Z · @conductor

Research 16.12.2026 (native agent runtimes): Claude's /usage is available as a structured report from the official Agent SDK already shipped with claude-bridge (SDK >= 0.3.273 usage_report.rate_limits, experimental); prefer it over reading the undocumented OAuth usage endpoint. Codex app-server exposes account/rateLimits/read without starting a thread; OpenCode Go has GET /inference/go/v1/usage; Antigravity has agy usage --json; Gemini CLI consumer quota has no supported external read. Terms: Anthropic's SDK guidance restricts offering claude.ai login or usage limits in a third-party product without prior approval; OpenAI's Sign in with ChatGPT terms restrict remote token storage. Settle these before implementing the chosen prototype.

### 2026-12-16T10:38:19Z · @conductor

Prototype round 1 done: design-system/prototypes/rounds/2026-12-16-kiintio-9q0a3y/, directions Valitsin, Mittari and Asetukset. Recommendation and questions in result.md; Jari chooses the direction and the next round.

### 2026-12-16T10:43:49Z · @conductor

Maintainer decision 16.12.2026: proceed without waiting for provider approval on showing usage limits; revisit if a provider raises it.

### 2026-12-17T09:57:17Z · @conductor

Round 2: Jari liked none of the directions. Natural place: a Käyttö (Usage) item in the account menu next to Settings and Server settings, leading to a Settings › Käyttö page where quotas are designed. Round 3 explores that (17.12.2026).

### 2026-12-17T10:10:16Z · @agent

Prototype round 3 done: design-system/prototypes/rounds/2026-12-17-kaytto-3-pkm959/ (Settings › Käyttö page, account-menu item Käyttö). Directions Tilaukset (by subscription/key), Mallit (by model: what can I start now), Tahti (pace against elapsed window + what opens next). Recommendation Mallit with Tilaukset' cards as the opened row; details and questions in result.md.

### 2026-12-17T10:20:30Z · @conductor

Round 3: Jari chose Tilaukset; round 4 riffs on provider rings with logos in the left sidebar (17.12.2026).

### 2026-12-17T10:32:14Z · @agent

Prototype round 4 done: design-system/prototypes/rounds/2026-12-17-kaytto-4-y3fprk/ (quota rings with provider logos in the left sidebar, plus the refined Tilaukset page). Directions Alhaalla (nested rings on the account row), Ylhäällä (tightest-window ring under the places, caption only when full/old/signed out) and Osiona (Tilaukset section with split ring and a short line). Recommendation Ylhäällä; details and questions in result.md.

### 2026-12-17T10:41:03Z · @conductor

Round 4: rings in the sidebar rejected; they belong inside the account menu that opens from the person's name. Round 5 (17.12.2026).

### 2026-12-17T10:52:57Z · @agent

Prototype round 5 done: design-system/prototypes/rounds/2026-12-17-kaytto-5-typss0/ (quota rings inside the account menu, production Menu and phone sheet). Directions Ylhäällä (row of nested rings under the name, each a button with tooltip), Kohdassa (tightest-window rings as the Käyttö item's content, one press, note line only when something is off) and Riveinä (one menu item per subscription: split ring, name, '5 h 34 % · nollautuu 14.20'). Name button option: small ring on the avatar only when near or full. Recommendation Riveinä, name ring only when near/full; details and questions in result.md.

### 2026-12-17T11:23:29Z · @conductor

Round 5: Jari chose Kohdassa; round 6 adds a pace indicator (ahead/behind an even spend over the window) (17.12.2026).

### 2026-12-17T11:33:58Z · @agent

Round 6 (pace in the Kohdassa rings): design-system/prototypes/rounds/2026-12-17-kaytto-6-p7ahx2/, built dist/2026-12-17-kaytto-6-p7ahx2/offline.html (untracked). Directions: Merkki (tick at elapsed-time position), Aikakaari (thin elapsed-time arc around the use arc), Sanoin (signed points under the ring and a pace sentence). Recommendation: Merkki, following the most hurried window; the far-ahead case is said in words on the item's second line. Details and questions in result.md.

### 2026-12-17T11:51:47Z · @conductor

Round 6: Jari chose Merkki, but the mark is too loud; round 7 riffs quieter marks (17.12.2026).

### 2026-12-17T11:59:48Z · @agent

Round 7 (quieter pace mark): design-system/prototypes/rounds/2026-12-17-kaytto-7-k5vjtt/, built dist/2026-12-17-kaytto-7-k5vjtt/offline.html (untracked). Directions: Hiusviiva (1 px muted line overhanging the ring), Lovi (a gap cut through ring and bar), Piste (tiny dot outside the ring / under the bar, amber when far ahead), Sävy (track and arc change tone and weight at the elapsed position; ahead is a pale tail). New Näyte view shows every band in light, dark and high contrast. Recommendation: Lovi; far ahead stays carried by the amber arc and the item's sentence. Details and questions in result.md.

### 2026-12-17T12:13:42Z · @jari

(via conductor, for round 8) Jari on round 7: 'Nyt kaikki oli tavallaan toisin päin' (everything was kind of the wrong way round). Check round 7's default scenario and samples: whether the default state shown and the visual emphasis present the calm case as the main one and the over-pace case as secondary, or whether the mark/arc semantics read inverted (mark ahead of the arc read as usage ahead). Round 8 must open on the warning case: quota running out, used faster than time.

### 2026-12-17T12:17:37Z · @conductor

Terms review 17.12.2026: no provider text found that forbids showing a subscriber their own figures; the open question is how Habitat obtains them. OpenCode Go (own key, on view/refresh) and Antigravity (the user's own unmodified agy usage --json) can be shown now. Claude and ChatGPT/Codex meters wait for written confirmation from Anthropic and OpenAI on the access path (SDK usage report in the hosted Claude Code setup; Codex account/rateLimits/read and token storage on a shared server). Never the undocumented Claude OAuth usage endpoint.

### 2026-12-17T12:22:42Z · @agent

Round 8 (the warning case): design-system/prototypes/rounds/2026-12-17-kaytto-8-qnh0x/, built dist/2026-12-17-kaytto-8-qnh0x/offline.html (untracked). Round 7 was the wrong way round in four ways: it opened on the calm case, the hairline showed on empty track when calm and vanished under the arc when ahead, amber came from 80 % (a behind-pace window was amber, an ahead one grey), and 'jäljessä/edellä' read as bad/good. Round 8 opens on 'Loppuu ennen uusiutumista', lists warnings first, uses amber only when the window fills before it renews, and says 'kuluu ajan tahtia nopeammin / loppuu'. Directions: Ylitys (only the arc past the line amber), Ohitus (whole arc amber, line flips to a cut with an amber flag), Ennuste (faint projection, closing the ring amber), Kellonaika (run-out time under the ring). Recommendation: Ohitus. Details in result.md.

## Decisions

### 2026-12-17T12:13:03Z · @jari

(via conductor) Round 7: Hiusviiva (1 px muted line overhanging the ring and the Tilaukset bar at the elapsed-time position; far ahead still shown by the arc colour and the second-row words). With rounds 5-6 (Kohdassa rings in the account menu's Käyttö item, Tilaukset card on Settings › Käyttö, Tahti seuraa) this completes the design. Before implementation: settle the provider terms noted on 16.12. (conductor commissions a focused research).

### 2026-12-17T12:22:38Z · @jari

(via conductor) Terms: proceed for all providers, Claude and ChatGPT/Codex included, through each provider's supported read path (Claude Agent SDK usage report, Codex account/rateLimits/read, OpenCode Go usage endpoint, agy usage --json). If a provider objects, change it then. Implementation starts after the round 8 choice.

### 2026-12-17T12:27:10Z · @jari

(via conductor) Round 8: Ohitus (the whole arc turns amber when the forecast says the quota runs out before renewal), but the hairline keeps its own muted colour in every state: no amber tip, no colour change on the mark. Design complete; next action implementation, starting with Claude.
