# Mitä arkistosta aukeaa? (kierros 2)

[Kierros, luvut ja kutsut](../../design-system/prototypes/rounds/2027-01-02-workspaces-archive-2/NOTES.md). Vaihda suuntaa näppäimillä 1–4. **Kierros 1** näyttää edellisen arkiston samalla tilillä.

Akseli on se, miten tästä päivästä pääsee parin vuoden taakse.

- **1 Sisäkkäin:** viikot, kolme kuukautta ja vuodet yhtenä lyhyenä luettelona, joka aukeaa sisäänpäin.
- **2 Asteikko:** koko aika pylväinä. Painallus tai veto vie luettelon sinne.
- **3 Kalenteri:** tämä viikko auki, viime viikon päivät ja vuosien kuukaudet heti painettavina.
- **4 Sisältö:** suljettu jakso kertoo, missä työtiloissa tehtiin tavallista enemmän, ja aukeaa työtiloiksi.

**Valitaanko Sisäkkäin?** Se on sama ele kuin sivun muissa osissa, ja avattavana on aina enintään kymmenkunta riviä. Hinta: kevään 2025 keskusteluun on neljä painallusta, Asteikossa ja Kalenterissa kaksi. Niissä kuukausi on vastaavasti pitkä luettelo.

Palvelimelta tarvitaan keskustelujen määrä päivittäin ja tieto siitä, mitkä päivät jäivät lukematta. Aluksi riittää nykyinen snapshot.

Kierros ei muuta tuotetta, joten muutoslokiin ei tule riviä.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (96 kuvaa). `check-view.mjs` kierroksen omassa eristetyssä kehyksessä, vaaleana ja tummana: kaikki tilanteet ja kulut leveyksillä 390, 760, 900, 1280 ja 1920 px, painikkeet 900 pikselissä (riveistä kaksi ensimmäistä). Oikealla ruudunlukijalla, puhelimella tai Safarilla ei kokeiltu.

---

# Kierros 1: Kuinka vähän Työtilat-sivulla voi näkyä ensin?

[Kierros ja sen kutsut](../../design-system/prototypes/rounds/2027-01-02-workspaces-calm-1/NOTES.md). Valitse tilanne, vaihda suuntaa näppäimillä 1–3 ja vertaa **Nykyiseen**.

Akseli on se, mitä näkyy ennen kuin mitään on avattu, ja miten loput avataan.

- **1 Osat** näyttää kolme otsikkoa ja luvut. Painallus avaa osan paikallaan.
- **2 Laatat** näyttää työtilojen nimet. Painallus avaa laatan alle sen odottavat, viimeisimmät ja arkiston. Yksi on auki kerrallaan.
- **3 Rivit** näyttää odottavat ja viisi viimeksi käytettyä työtilaa. Rivi vie perille, nuoli näyttää kysymyksen paikallaan.

Isolla tilillä 900 pikselin ikkunassa ensimmäisellä näytöllä on nyt 28 riviä ja 183 sanaa. Osissa on 4 riviä ja 9 sanaa, Laatoissa 13 ja 34, Riveissä 18 ja 56.

**Valitaanko Laatat?** Vain siinä sivu ei kasva takaisin tulvaksi, ja odottavat on jo nimetty sivupalkissa. Hinta: odottavan otsikko näkyy vasta laatan alta, joten siihen on sivulta kaksi painallusta. Jos yksi painallus on tärkeämpi, valitse Rivit.

Kaikissa rikki oleva keskustelu näkyy nimellään, vaikka muu on kiinni. Avattu pysyy auki seuraavaan kertaan ilman asetusta. Työtilan oma sivu noudattaa samaa suuntaa.

**Muistetaanko avatut selaimessa vai tilillä?** Ehdotus on selain, kuten sivupalkin Hiljaisissa.

Näkymä olettaa hostilta vain sen, mitä se jo antaa. Jos arkisto luetaan sivuittain, suljettujen jaksojen luvut tarvitsevat hostilta summat.

Kierros ei muuta tuotetta.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (72 kuvaa). `check-view.mjs` avasi kierroksen Habitatin eristetyssä kehyksessä sen sisältöpolitiikalla, vaaleana ja tummana: jokainen tilanne ja koko kulku leveyksillä 390, 760, 900, 1280 ja 1920 px. Jokaista painiketta painettiin 900 pikselissä kummassakin teemassa ja 390 pikselissä vaaleana. Oikealla ruudunlukijalla, puhelimella tai Safarilla ei kokeiltu. Viimeinen muutos, tyhjän tilan poisto valitsimen alta videon rinnalla, tarkistettiin vain tilanteilla vaaleana ja kululla tummana 900 pikselissä.

---

# Työtilat avautuvat osina

## What changed

- **Työtilat (Osat).** The page opens with a heading, search and new
  workspace icons, and three closed parts with their counts: Odottaa sinua,
  Kaikki työtilat and Arkisto. A broken conversation is named above the
  parts while every part is closed. Kaikki työtilat holds the workspace rows
  and a nested Piilotetut fold. Arkisto holds today's archive list, extracted
  as `WorkspacesArchive.tsx` so its inside can be replaced without touching
  the page; its own heading is gone because the open part already names it, so
  only the search field and workspace filter remain above the rows. An
  unreadable archive shows its gap mark on the closed heading and its notice
  and retry inside.
- **A workspace's own page (Osat).** The head keeps the workspace icon, name
  and Uusi keskustelu. Below it, closed parts hold Odottaa sinua, Muut
  avoimet (with Valmiit and the optional trial/Antigravity lists), the
  workspace's own Arkisto (the same archive component, filtered to it),
  Esittely ja aiheet, Muutokset (changed files, Git-tiedot, GitHub and
  worktree cleanup) and Asetukset (path and copy, name, icon, sound, model,
  multiplayer, new worktree, hide/restore and delete). Goal descriptions are
  omitted on this page.
- **Parts remember themselves in this browser.** Opened and closed parts are
  stored per identity in local storage (`nah:workspaces-parts:<identity>`),
  with no setting and no fold open by itself. A deleted workspace's parts
  are pruned; a first rename carries them to the durable workspace ID.
- **The way back.** A row opened from either page remembers its ID, the
  scroll position and, for the inner archive, its query/filter/restored row.
  Returning from the conversation focuses the same row and restores the
  place. The top search query also survives that return in this tab.
- **No experiment switch**, and no old page dates or summary line.
- **Same rows as the prototype.** Waiting rows show the workspace name at the
  row's end wherever it fits, and Kaikki työtilat rows stay name + signs with no
  icon, as the prototype's Osat direction draws them (icons are only on the
  Laatat tiles and in the sidebar).

## Every old control, and where it is now

### Työtilat page

| Before | Now |
| --- | --- |
| Heading and summary line | Heading `Työtilat`; the summary is gone and the counts are on the three closed parts. |
| Arkistoon jump button | Gone; Arkisto is one closed line on the same short page. |
| New workspace (`Uusi työtila`) | Header folder-plus icon, same `workspace-create` action and accessible name. |
| New-waiting banner and `Näytä` | Gone; a new waiting conversation grows the count on Odottaa sinua and appears when the person opens it. |
| Waiting conversation row | Row inside Odottaa sinua (title, workspace name, mark; no recap or time line). Broken rows sit above the parts by name. |
| Workspace row (open workspace) | Workspace row inside Kaikki työtilat; signs still show waiting count / working / broken. |
| Workspace plus (new conversation) | Plus beside each name inside Kaikki työtilat, same `workspace-start-<id>` action and disabled reason. |
| Piilotetut toggle, hidden rows, Palauta | Nested Piilotetut part inside Kaikki työtilat; same restore action and problem message, with counts. |
| Archive heading and count | Closed Arkisto part heading with the same count (and `Osa puuttuu` when unreadable); the open part does not repeat the heading. |
| Archive search, clear, workspace filter, partial/retry, results, group/day headings, rows, show older, empty message | Unchanged inside Arkisto (`WorkspacesArchive.tsx`), with only the search field and filter above them. |
| Top search (new) | Magnifying glass on the title row; searches workspace names, open conversations and the archive through the product search; Esc returns the page and focus to the search button. |
| Empty account message and add-first button | Inside Kaikki työtilat when there are no workspaces; the header plus is also present. |
| Saved scroll/place/filter | Same row focus and scroll, with archive view and search query kept for the tab. |

### Workspace's own page

| Before | Now |
| --- | --- |
| Heading icon picker and icon suggestions | Asetukset → Kuvake (same picker, suggestions row under it, same write/commit/undo notices). |
| Inline name edit | Asetukset → Nimi (same Esc cancel, Enter/blur save, focus return). |
| Path and copy path | Asetukset path line with the same copy control. |
| Sound picker | Asetukset → Ääni (same picker, preview, save). |
| Model tile | Asetukset → Malli (same quick model dialog and clear). |
| New conversation with model summary | Header Uusi keskustelu button (model summary kept in its accessible name/title). |
| Moninpeli / invite others | Asetukset → Kutsu muita row (same start, problem/unavailable notice and invite dialog). |
| New worktree | Asetukset → Uusi worktree row, same disabled reason. |
| Open in GitHub | Muutokset fold, after the Git details. |
| Hide / restore workspace and undo notice | Asetukset → Piilota / Palauta row; the same hidden badge, pending note and undo notice stay in flow. |
| Delete workspace and confirmation | Asetukset → Poista row; same deletion dialog, blockers and focus return. |
| Landing (start page) and goals | Esittely ja aiheet fold; show all, create/update page and goals still work, goal descriptions are hidden here. |
| Git chip, Git-tiedot dialog, fetch, GitHub import/publish | Muutokset fold: changed files list and Git-tiedot button opening the same layer with fetch and GitHub. |
| Waiting/working/background summary text | Gone; counts are on the parts and in the rail. |
| Open conversations cards | Muut avoimet fold rows; the per-conversation archive action and its refused-archive alert stay on the row, and the same undo notice stacks. |
| Read-only mark and worktree card line | Read-only mark stays on the row; worktree state is in Muutokset → Worktreet (own page card line gone). |
| Valmiit details | Kept inside Muut avoimet. |
| Taskfleet private Pi trial and Antigravity list | Kept inside Muut avoimet. |
| Worktree cleanup | Muutokset → Worktreet, with the same actions and dialogs. |
| Archive link to the shared archive with this workspace chosen | The workspace's own Arkisto fold, showing the same archive component filtered to this workspace. |

## Proof

- **Fast checks:** `scripts/test-web-fast.sh` passed (biome, typecheck, 371
  Vitest files including catalog review), and after the final source edits
  `npx tsc --noEmit`, `biome check --error-on-warnings .`,
  `scripts/check-generated.sh`, `scripts/validate-project-view.py` and the
  focused Vitest set (catalogs, `newShellText`, `workspaceFolds`,
  `workspacesPageState`, `HomeWorkspaces`: 285 tests) passed. After the
  conductor's picture review, `scripts/test-web-fast.sh` passed on the rebased
  tree and the page and screenshot specs passed (26 passed, 1 skipped; the 48
  pictures were retaken).
- **Browser specs:** the changed page specs were run with
  `OH_BROWSER_WORKERS=2` and focused reply jitter. `lab-workspaces-page` passed
  11 tests (the gated screenshot test ran separately and wrote the 48 pictures);
  the lab and ordinary visiting specs were run in batches, and every spec that
  failed on the first pass was fixed and rerun green: final reruns include
  `archive-last-press` 3, `archive-processes`, `browser-conversation`,
  `process-tray`, `quota-pressure`, `rail-now`, `resilience-states`,
  `round4-polish`, `workspace-archive`, `thread-fill`, `workspace-slice`,
  `workspace-top-bar`, `lab-explain-mode`, `lab-onboarding`,
  `lab-quick-model-choice`, `lab-workspace-page`, `lab-workspace-trash` and
  `lab-worktree-agent`.
- **Independent review:** GPT-6 Astra finder call
  `8b21834453d346cca2f69034f6eb965b` (`2027-01-02-llm-review-workspaces-parts`),
  report `history/review-workspaces-parts.md`; all seven findings were confirmed
  locally and fixed in `d8aba21eb` and later test updates.
- **Geometry:** the page uses the prototype's calm CSS and was checked against
  the prototype states in the captured pictures (large/small accounts, closed
  and open parts, own page closed and Settings open, light/dark at 390/900/1280
  px) with no horizontal overflow and the row controls at the row's end.

## Pictures

`~/.local/state/oh-conductor/day-0102/workspaces-parts/` — large account
with nothing open, each part open, broken conversation, small account, and
a workspace's own page closed and with Settings open, light and dark at
390, 900 and 1280 px.

## Changelog

The Workspaces page and a workspace's own page now open as a few closed parts
with counts, remember what you opened in this browser, and return you to the
same row and place after a conversation.
