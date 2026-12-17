import React, { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { AccountSettings, AccountShelf } from "../../../../web/src/components/Account";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { AssistantMessage, ConversationTimeline, ToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { BashToolCard } from "../../../../web/src/components/BashToolCard";
import { FileOfferCard, formatOfferSize } from "../../../../web/src/components/FileOffer";
import { OfferCard } from "../../../../web/src/components/OfferCard";
import { Markdown } from "../../../../web/src/components/Markdown";
import { Composer } from "../../../../web/src/components/composer/Composer";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import type { FileOfferSummary, OfferState } from "../../../../web/src/app/fileOffers";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { settingsSection } from "../../../../web/src/app/settingsRoute";
import { settingsSections, shownSettingsSections } from "../../../../web/src/app/settingsIndex";
import settingsPaths from "../../../../internal/uiroutes/settings.json";
import { setPersonalLanguage, formatNumber } from "../../../../web/src/i18n";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { installHost, who } from "./host";
import { Slot, after } from "./slot";
import {
  ASK, COMMAND, DEFAULT_LIMIT, EARLIER, EARLIER_OFFERS, GiB, LADDER, LARGEST, MiB, OTHERS_FREE, PEOPLE, QUOTA, TODAY, TOTAL, USED, VIDEOS,
  cliOutput, outcome, type Outcome, type Room,
} from "./fixture";
import "./round.css";

export const title = "Tiedostotarjouksen kokoraja · ylläpitäjä nostaa, henkilö ja agentti näkevät rajan ja levytilan";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#as-chat", '[data-testid="history-tool-toggle"]', "#cli-today", "#cli-new", "#room-tight", "#as-admin", '[data-testid="seg-offer-limit"] [data-testid="segment-2048"]', "#as-chat", "#room-wide", "#theme-dark"],
    ["#as-chat", "#tr-card-space", "#as-admin", "#edit-limit", '[data-testid="limit-unit"] [data-testid="segment-gt"]', "#limit-preset-2048", "#limit-save", "#as-chat", "#room-tight", "#tr-card-space", "#theme-contrast"],
    ["#as-chat", "#tr-strip-space", "#as-admin", '[data-testid="seg-offer-share"] [data-testid="segment-2048"]', "#as-chat", "#room-tight", "#tr-strip-space", "#limit-default"],
  ],
};
const names = ["Agentti kertoo", "Kortti", "Levytila"];
const axes = [
  "Torjunnan syy ja levytila kerrotaan agentin vastauksessa; ylläpitäjä valitsee rajan portaista.",
  "Torjunnasta jää kortti keskusteluun, jossa on raja ja levytilan mittari; ylläpitäjä kirjoittaa rajan ja näkee vaikutuksen ennen tallennusta.",
  "Raja on osuus levytilasta: ylläpitäjä asettaa sen Tallennustilan rinnalla, ja henkilö näkee levytilan nauhan kentän yllä samalla hetkellä.",
];
const ADMIN = "Aino Virtanen";
const noop = () => {};
const size = (b: number) => formatOfferSize(b);
const pct = (part: number, whole: number) => `${formatNumber(Math.round((part / whole) * 1000) / 10, { maximumFractionDigits: 1 })} %`;

/* ---------- Säännöt as an administration section (as in the Säännöt rounds) ---------- */
const entry = {
  id: "saannot", label: "Säännöt", icon: "shield", admin: true,
  kw: ["säännöt", "rules", "policy", "rajat", "tiedostotarjous"],
  intro: "Mitä tämän palvelimen ihmiset ja agentit saavat käyttää.", rows: [],
};
for (const list of [settingsSections, shownSettingsSections("fi")] as unknown as { id: string }[][])
  if (!list.some((s) => s.id === "saannot"))
    list.splice(list.findIndex((s) => s.id === "kayttajat") + 1, 0, { ...entry } as never);
(settingsPaths as Record<string, string>).saannot = "saannot";

/* ---------- state ---------- */
type World = { limit: number; room: Room; changed: boolean; today: boolean };
type Set = (f: (w: World) => World) => void;

/* ---------- Säännöt rows shared by all directions (Toimijoittain) ---------- */

function Meta({ parts }: { parts: ReactNode[] }) {
  return (
    <span className="sr-meta">
      {parts.map((p, i) => <Fragment key={i}>{i > 0 && <span aria-hidden="true"> · </span>}{p}</Fragment>)}
    </span>
  );
}
const source = (w: World) => (w.changed ? `Muutti ${ADMIN} tänään` : "Habitatin oletus");

function ContextLadder({ id, label, desc, options, initial }: { id: string; label: string; desc: string; options: { id: string; label: string }[]; initial: string }) {
  const [v, setV] = useState(initial);
  return (
    <div className="sr-rule">
      <div className="s-row">
        <div className="s-lbl">
          <strong>{label}</strong>
          <span className="s-desc">{desc}</span>
          <Meta parts={["Kaikilla", "Habitatin oletus"]} />
        </div>
        <div className="s-val">
          <span className="sr-ladder">
            <Segmented data-testid={`seg-${id}`} size="row" label={label} options={options} value={v} onChange={setV} className="sr-seg" />
          </span>
        </div>
      </div>
    </div>
  );
}

function StorageRow({ go, extra }: { go: () => void; extra?: ReactNode }) {
  return (
    <div className="sr-rule">
      <div className="s-row">
        <div className="s-lbl">
          <strong>Tallennustila</strong>
          <span className="s-desc">Henkilön levyraja. Tiedostotarjoukset ovat jäädytettyjä kopioita ja kuuluvat siihen.</span>
          <Meta parts={["Kaikilla", `${PEOPLE} henkilöä`]} />
        </div>
        <div className="s-val">
          <span className="sr-valuectl">
            <span className="sr-value">20 Gt henkilölle</span>
            <ControlButton id="go-levy" size="row" variant="secondary" onPress={go}>Levytila <Icon name="forward" width={14} height={14} /></ControlButton>
          </span>
        </div>
      </div>
      {extra}
    </div>
  );
}

const ladderLabel = (b: number) => (b === DEFAULT_LIMIT ? `${size(b)} (oletus)` : size(b));

/** Direction 1: the ladder in the row, one cost line under it. */
function Row1({ w, set }: { w: World; set: Set }) {
  return (
    <div className="sr-rule tr-rule" data-rule="offer-limit">
      <div className="s-row">
        <div className="s-lbl">
          <strong>Tiedostotarjouksen enimmäiskoko</strong>
          <span className="s-desc">Kuinka suuren tiedoston tai kansion agentti voi tarjota kerralla ladattavaksi, esimerkiksi videot.</span>
          <Meta parts={["Kaikilla", source(w)]} />
        </div>
        <div className="s-val">
          <span className="sr-ladder">
            <Segmented data-testid="seg-offer-limit" size="row" label="Tiedostotarjouksen enimmäiskoko"
              options={LADDER.map((b) => ({ id: String(b / MiB), label: ladderLabel(b) }))}
              value={LADDER.includes(w.limit as never) ? String(w.limit / MiB) : undefined}
              onChange={(id) => set((x) => ({ ...x, limit: Number(id) * MiB, changed: Number(id) * MiB !== DEFAULT_LIMIT }))} className="sr-seg" />
          </span>
        </div>
      </div>
      <p className="tr-cost" data-testid="limit-cost">
        <Icon name="disk" width={14} height={14} /> Yksi täysi tarjous vie {pct(w.limit, QUOTA)} henkilön 20 Gt:n levytilasta. Tarjous on kopio ja pysyy, kunnes se poistetaan; raja ei kasvata kenenkään levytilaa.
      </p>
    </div>
  );
}

/** Direction 2: value + Muuta, a typed value and its effect before saving. */
function Row2({ w, set }: { w: World; set: Set }) {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<"mt" | "gt">(w.limit >= GiB ? "gt" : "mt");
  const [text, setText] = useState(String(w.limit >= GiB ? w.limit / GiB : w.limit / MiB));
  const n = Number(text.replace(",", "."));
  const bytes = Math.round(n * (unit === "gt" ? GiB : MiB));
  const bad = !Number.isFinite(n) || n <= 0 ? "Anna koko numerona." : bytes < MiB ? "Pienin raja on 1 Mt." : bytes > QUOTA ? "Raja ei voi olla suurempi kuin henkilön levytila (20 Gt)." : "";
  const short = OTHERS_FREE.filter((f) => f < bytes).length + (QUOTA - USED.wide < bytes ? 1 : 0);
  const preset = (b: number) => {
    setUnit(b >= GiB ? "gt" : "mt");
    setText(String(b >= GiB ? b / GiB : b / MiB));
  };
  return (
    <div className="sr-rule tr-rule" data-rule="offer-limit">
      <div className="s-row">
        <div className="s-lbl">
          <strong>Tiedostotarjouksen enimmäiskoko</strong>
          <span className="s-desc">Kuinka suuren tiedoston tai kansion agentti voi tarjota kerralla ladattavaksi, esimerkiksi videot.</span>
          <Meta parts={["Kaikilla", source(w)]} />
        </div>
        <div className="s-val">
          <span className="sr-valuectl">
            <span className="sr-value" data-testid="limit-value">Enintään {size(w.limit)}</span>
            <ControlButton id="edit-limit" size="row" variant="secondary" aria-expanded={open} onPress={() => setOpen(!open)}>{open ? "Sulje" : "Muuta"}</ControlButton>
          </span>
        </div>
      </div>
      {open && (
        <div className="sr-under tr-edit">
          <div className="tr-field">
            <label htmlFor="limit-input">Enintään</label>
            <input id="limit-input" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!bad} aria-describedby="limit-effect" />
            <Segmented data-testid="limit-unit" size="row" label="Yksikkö" options={[{ id: "mt", label: "Mt" }, { id: "gt", label: "Gt" }]} value={unit}
              onChange={(u) => setUnit(u)} />
            <span className="tr-presets" role="group" aria-label="Yleiset rajat">
              {LADDER.map((b) => (
                <button key={b} id={`limit-preset-${b / MiB}`} type="button" className="tr-preset" aria-pressed={!bad && bytes === b} onClick={() => preset(b)}>{ladderLabel(b)}</button>
              ))}
            </span>
          </div>
          <div id="limit-effect" className="tr-effect" role="status">
            {bad ? <p className="tr-bad"><Icon name="warning" width={14} height={14} /> {bad}</p> : (
              <>
                <p><strong>Yksi täysi tarjous vie {pct(bytes, QUOTA)}</strong> henkilön 20 Gt:n levytilasta. Levytila ei kasva; tarjoukset kuluttavat sitä kuten muutkin tiedostot.</p>
                <p>{short === 0 ? `Kaikilla ${PEOPLE} henkilöllä on nyt vähintään ${size(bytes)} vapaata.` : `${short}/${PEOPLE} henkilöllä on nyt vähemmän kuin ${size(bytes)} vapaata. Heidän suurimmat tarjouksensa torjutaan levytilan takia, ei tämän rajan.`}</p>
                <p className="sr-fine">Jo tehdyt tarjoukset säilyvät. Rajan laskeminen koskee vain uusia tarjouksia.</p>
              </>
            )}
          </div>
          <div className="sr-actions">
            <ControlButton size="row" variant="secondary" onPress={() => setOpen(false)}>Peru</ControlButton>
            <ControlButton id="limit-save" size="row" variant="primary" isDisabled={!!bad} onPress={() => { set((x) => ({ ...x, limit: bytes, changed: bytes !== DEFAULT_LIMIT })); setOpen(false); }}>Tallenna</ControlButton>
          </div>
        </div>
      )}
    </div>
  );
}

/** Direction 3: the limit as a share of storage, set beside Tallennustila. */
function Row3({ w, set }: { w: World; set: Set }) {
  return (
    <div className="tr-share" data-rule="offer-limit">
      <div className="s-row">
        <div className="s-lbl">
          <strong>Yksi tiedostotarjous enintään</strong>
          <span className="s-desc">Osuus henkilön levytilasta, jonka agentti voi tarjota kerralla ladattavaksi.</span>
          <Meta parts={["Kaikilla", source(w)]} />
        </div>
        <div className="s-val">
          <span className="sr-ladder">
            <Segmented data-testid="seg-offer-share" size="row" label="Yksi tiedostotarjous enintään"
              options={LADDER.map((b) => ({ id: String(b / MiB), label: `${size(b)} · ${pct(b, QUOTA)}` }))}
              value={LADDER.includes(w.limit as never) ? String(w.limit / MiB) : undefined}
              onChange={(id) => set((x) => ({ ...x, limit: Number(id) * MiB, changed: Number(id) * MiB !== DEFAULT_LIMIT }))} className="sr-seg" />
          </span>
        </div>
      </div>
      <div className="tr-quotabar" aria-hidden="true">
        <span className="tr-quotabar-slice" style={{ inlineSize: `${(w.limit / QUOTA) * 100}%` }} />
      </div>
      <p className="tr-cost tr-cost-under">
        20 Gt henkilölle, josta yksi tarjous voi viedä {size(w.limit)}{w.limit === DEFAULT_LIMIT ? " (Habitatin oletus)" : ""}. Raja ei kasvata levytilaa.
      </p>
    </div>
  );
}

function RulesPage({ d, w, set, go }: { d: number; w: World; set: Set; go: () => void }) {
  const ctx = [
    <ContextLadder key="public" id="public" label="Julkiset linkit" desc="Henkilö julkaisee näkymän tai tiedoston osoitteeseen, jonka kuka tahansa voi avata."
      options={[{ id: "90", label: "90 pv" }, { id: "30", label: "30 pv" }, { id: "7", label: "7 pv" }, { id: "off", label: "Pois" }]} initial="30" />,
    <ContextLadder key="shared" id="shared" label="Jaetut keskustelut" desc="Henkilö kutsuu muita palvelimen ihmisiä keskusteluunsa."
      options={[{ id: "full", label: "Täydet oikeudet sallittu" }, { id: "talk", label: "Vain keskustelu" }, { id: "off", label: "Pois" }]} initial="full" />,
  ];
  return (
    <div className="sr-page s-stack" data-direction={d + 1}>
      <p className="s-intro">
        Mitä tämän palvelimen ihmiset ja agentit saavat käyttää. Säännöt koskevat kaikkia; käytöstä poistaminen keskeyttää, se ei poista kenenkään tietoja.
      </p>
      <section className="sr-group">
        <h3 className="s-h3">Mitä voi jakaa</h3>
        <p className="s-intro sr-lead">Kenelle henkilön näkymät, tiedostot ja keskustelut näkyvät.</p>
        <Surface pad="none" divided className="s-card sr-d2">
          {ctx}
          {d === 0 && <Row1 w={w} set={set} />}
          {d === 1 && <Row2 w={w} set={set} />}
          {d === 2 && (
            <div className="sr-rule">
              <div className="s-row">
                <div className="s-lbl">
                  <strong>Tiedostotarjoukset</strong>
                  <span className="s-desc">Agentti tarjoaa tiedostoja ladattavaksi. Kokoraja on levytilan yhteydessä.</span>
                  <Meta parts={["Kaikilla"]} />
                </div>
                <div className="s-val"><span className="sr-value">Enintään {size(w.limit)} · Mitä palvelin antaa</span></div>
              </div>
            </div>
          )}
        </Surface>
      </section>
      <section className="sr-group">
        <h3 className="s-h3">Mitä palvelin antaa</h3>
        <p className="s-intro sr-lead">Yhteiset avaimet ja rajat.</p>
        <Surface pad="none" divided className="s-card sr-d2">
          <StorageRow go={go} extra={d === 2 ? <Row3 w={w} set={set} /> : undefined} />
        </Surface>
      </section>
    </div>
  );
}

/* ---------- the person's conversation ---------- */

const OFFER: FileOfferSummary = {
  offer_id: "f7q2m9k4x8c1v5b3n6p0z",
  title: "Aulan seinävideot, joulukuu",
  files: VIDEOS.length,
  bytes: TOTAL,
  created_at: "2026-12-17T13:42:00Z",
  conversation_id: "pi:2b6c1e0a-7d4f-4e2a-9c51-3f8e6a0d9b17",
} as FileOfferSummary;
const OFFER_STATE: OfferState = {
  state: "ready",
  manifest: { offer: OFFER, items: VIDEOS.map((v) => ({ path: v.path, bytes: v.bytes, kind: "video" as const, width: v.width, height: v.height })) },
} as OfferState;

const free = (w: World) => QUOTA - USED[w.room];
const usedAfter = (w: World) => USED[w.room] + (outcome(w.limit, w.room) === "offered" ? TOTAL : 0);

/** What the agent writes after the command; the directions differ in how much it has to carry. */
function agentText(d: number, w: World): string {
  const o = outcome(w.limit, w.room);
  const allFit = TOTAL <= free(w);
  if (d === 0) {
    if (o === "too_large")
      return [
        `En saanut tarjottua videoita. Ne ovat yhteensä ${size(TOTAL)}, ja tällä palvelimella yksi tiedostotarjous saa olla enintään ${size(w.limit)}. Mitään ei kopioitu.`,
        allFit
          ? `Kukin video mahtuu rajaan yksinään (suurin ${size(LARGEST)}). Voin tarjota ne kolmena erillisenä tarjouksena; ne vievät levytilastasi saman ${size(TOTAL)}, ja vapaata on nyt ${size(free(w))} 20 Gt:sta. Tarjoanko?`
          : `Erillisinäkään kaikki kolme eivät mahdu: levytilastasi on vapaana ${size(free(w))} 20 Gt:sta. Voin tarjota kaksi nyt ja kolmannen, kun olet vapauttanut tilaa Asetusten Tallennustila-sivulla.`,
        "Jos haluat ne yhtenä pakettina, rajan voi nostaa palvelimen ylläpitäjä Asetusten Säännöt-sivulla.",
      ].join("\n\n");
    if (o === "storage_full")
      return [
        `Tiedostotarjousten raja riittäisi (${size(w.limit)}), mutta levytilasi ei: videot vievät ${size(TOTAL)}, ja vapaata on ${size(free(w))} 20 Gt:sta. Tarjous on kopio, joten se tarvitsee oman tilansa. Mitään ei kopioitu.`,
        `Voit vapauttaa tilaa Asetusten Tallennustila-sivulla. Vanhoja tarjouksia on ${size(EARLIER_OFFERS)}; niiden poistaminen riittäisi.`,
      ].join("\n\n");
    return `Tässä aulan kolme seinävideota yhtenä tarjouksena, yhteensä ${size(TOTAL)}. Kopio vie saman verran levytilastasi: käytössä on nyt ${size(usedAfter(w))} 20 Gt:sta.`;
  }
  if (o === "too_large")
    return allFit
      ? `Videot (${size(TOTAL)}) eivät mahtuneet yhteen tarjoukseen, koska palvelimen raja on ${size(w.limit)}. Kukin mahtuu yksinään. Tarjoanko ne kolmena erillisenä?`
      : `Videot (${size(TOTAL)}) eivät mahtuneet yhteen tarjoukseen, eikä levytilasi riitä kaikille kolmelle erikseenkään. Voin tarjota kaksi nyt.`;
  if (o === "storage_full") return "Levytilasi ei riitä tähän tarjoukseen. Kerro, kun olet vapauttanut tilaa, niin tarjoan videot uudelleen.";
  return "Tässä aulan seinävideot yhtenä tarjouksena. Avaa kortti, niin näet kunkin videon ja voit ladata ne erikseen tai yhdessä.";
}

function Breakdown({ w, inline }: { w: World; inline?: boolean }) {
  const used = USED[w.room];
  const rows = [
    ["Työtilat", used - EARLIER_OFFERS - Math.round(2.6 * GiB)],
    ["Keskustelut", Math.round(2.6 * GiB)],
    ["Tiedostotarjoukset", EARLIER_OFFERS + (outcome(w.limit, w.room) === "offered" ? TOTAL : 0)],
  ] as const;
  return (
    <ul className={`tr-breakdown${inline ? " tr-breakdown-inline" : ""}`} data-testid="storage-breakdown">
      {rows.map(([l, b]) => (<li key={l}><span>{l}</span><span>{size(b)}</span></li>))}
      <li className="tr-breakdown-note">Poistettu tarjous vapauttaa tilansa heti. Tallennustila-sivulla näet suurimmat.</li>
    </ul>
  );
}

/** Used, this offer, free: the meter both the card and the strip draw. */
function Meter({ w, label }: { w: World; label: string }) {
  const o = outcome(w.limit, w.room);
  const used = USED[w.room];
  const add = o === "too_large" ? 0 : TOTAL;
  const over = used + add > QUOTA;
  return (
    <span className="tr-meter" role="img" aria-label={label} data-over={over || undefined}>
      <span className="tr-meter-used" style={{ inlineSize: `${(used / QUOTA) * 100}%` }} />
      {add > 0 && <span className={`tr-meter-add${o === "offered" ? " tr-meter-in" : ""}`} style={{ inlineSize: `${(Math.min(add, QUOTA - used) / QUOTA) * 100}%` }} />}
    </span>
  );
}

/** Direction 2: the refusal stays in the conversation as a card. */
function RefusedCard({ w }: { w: World }) {
  const [space, setSpace] = useState(false);
  const o = outcome(w.limit, w.room);
  const reason = o === "too_large"
    ? `Ei tarjottu: ${size(TOTAL)} on yli palvelimen rajan ${size(w.limit)}.`
    : `Ei tarjottu: levytilasi ei riitä (${size(TOTAL)} tarvitaan, ${size(free(w))} vapaana).`;
  return (
    <div className="ah-offer-row tr-refused" data-testid="refused-offer">
      <OfferCard kind="folder" title={OFFER.title} inert aria-label={`${OFFER.title}, ei tarjottu`} data-testid="refused-card"
        facts={[`${VIDEOS.length} videota`, size(TOTAL)]}
        status={
          <span className="tr-card-status">
            <span className="tr-card-reason"><Icon name="warning" width={14} height={14} /> {reason}</span>
            <span className="tr-card-meterline">
              <Meter w={w} label={`Levytila ${size(USED[w.room])} / 20 Gt`} />
              <span className="tr-card-meterfacts">Levytila {size(USED[w.room])} / 20 Gt käytössä</span>
            </span>
            <span className="tr-card-foot">
              {o === "too_large" ? <span>Rajan päättää palvelimen ylläpitäjä.</span> : <span>Tarjous on kopio ja tarvitsee oman tilansa.</span>}
              <ControlButton id="tr-card-space" size="inline" variant="quiet" aria-expanded={space} onPress={() => setSpace(!space)}>{space ? "Piilota" : "Mitä levytilassa on"}</ControlButton>
            </span>
            {space && <Breakdown w={w} />}
          </span>
        } />
    </div>
  );
}

/** Direction 3: the storage strip above the composer, in this moment. */
function StorageStrip({ w }: { w: World }) {
  const [space, setSpace] = useState(false);
  const o = outcome(w.limit, w.room);
  const words = o === "offered"
    ? `Tarjous vei ${size(TOTAL)}. Käytössä ${size(usedAfter(w))} / 20 Gt.`
    : o === "too_large"
      ? `Tarjous ${size(TOTAL)} · palvelimen raja ${size(w.limit)} (${pct(w.limit, QUOTA)} levytilasta). Käytössä ${size(USED[w.room])} / 20 Gt.`
      : `Tarjous ${size(TOTAL)} · vapaana ${size(free(w))}. Käytössä ${size(USED[w.room])} / 20 Gt.`;
  return (
    <div className="tr-strip" data-testid="storage-strip" data-outcome={o} role="status">
      <span className="tr-strip-row">
        <Icon name="disk" width={16} height={16} />
        <span className="tr-strip-words">{words}</span>
        <Meter w={w} label={words} />
        <ControlButton id="tr-strip-space" size="inline" variant="quiet" aria-expanded={space} onPress={() => setSpace(!space)}>{space ? "Piilota" : "Erittely"}</ControlButton>
      </span>
      {space && <Breakdown w={w} inline />}
    </div>
  );
}

function Rail() {
  const row = {
    agentId: "a-seina", href: "/c/a-seina", title: "Aulan seinävideot", workspaceId: "aula", workspaceName: "Aula ja näytöt",
    changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: true,
  } as unknown as AgentNavModel;
  return (
    <WorkspaceRail collapsed={false} serverLabel="Tammi" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares" },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Leena Koski", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-label="Aula ja näytöt">
          <h2 className="ah-rail-section-head">Aula ja näytöt</h2>
          <ul><AgentNavItem {...row} now={Date.now()} /></ul>
        </section>
      }>
      <WorkspaceNavRow name="Aula ja näytöt" href="/workspaces/aula" />
    </WorkspaceRail>
  );
}

function Chat({ d, w }: { d: number; w: World }) {
  const [tool, setTool] = useState(d === 0);
  const [open, setOpen] = useState(false);
  const o = outcome(w.limit, w.room);
  const failed = o !== "offered";
  const say = (t: string) => <AssistantMessage streamState="complete" onCopy={noop}><Markdown text={t} /></AssistantMessage>;
  const items = [
    ...EARLIER.map((t, i) => ({ id: `e${i}`, kind: i % 2 ? "assistant" : "user", content: i % 2 ? say(t) : <UserMessage sourceText={t} onCopy={noop} /> })),
    { id: "ask", kind: "user", content: <UserMessage sourceText={ASK} onCopy={noop} /> },
    {
      id: "tool", kind: "tool",
      content: (
        <div className="ah-pi-tool-use tr-tool" data-testid="offer-command">
          <ToolRow name="bash" targetText={COMMAND} state={failed ? "failed" : "succeeded"} statusLabel={failed ? "exit 1" : "valmis"}
            errorSummary={failed ? (w.today ? "file_offer_too_large" : o === "too_large" ? "file_offer_too_large" : "file_offer_storage_full") : undefined}
            durationText={failed ? "0,4 s" : "38 s"} expanded={tool} onToggle={() => setTool(!tool)}>
            <BashToolCard command={COMMAND} output={w.today && o === "too_large" ? TODAY : cliOutput(w.limit, w.room)} />
          </ToolRow>
        </div>
      ),
    },
    ...(d === 1 && failed ? [{ id: "refused", kind: "notice", content: <RefusedCard w={w} /> }] : []),
    ...(!failed ? [{
      id: "offer", kind: "notice",
      content: <div className="ah-offer-row"><FileOfferCard offer={OFFER} state={OFFER_STATE} open={open} onToggle={() => setOpen(!open)} onTab={noop} /></div>,
    }] : []),
    { id: "a-last", kind: "assistant", content: say(agentText(d, w)) },
  ];
  useLayoutEffect(() => {
    const go = () => {
      const last = document.querySelector<HTMLElement>(".ts-app [data-testid=offer-command]");
      let s = last?.parentElement ?? null;
      while (s && !(s.scrollHeight > s.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      if (s) s.scrollTop = s.scrollHeight;
    };
    go();
    const t = window.setTimeout(go, 150);
    const box = document.querySelector(".ts-app .ah-conversation-stream");
    const o = new ResizeObserver(go);
    if (box) o.observe(box);
    document.querySelectorAll(".ts-app [data-testid=storage-strip], .ts-app [data-testid=refused-offer]").forEach((el) => o.observe(el));
    return () => { window.clearTimeout(t); o.disconnect(); };
  }, [w, tool]);
  return (
    <AppShell mobileTitle="Aulan seinävideot" rail={<Rail />}
      main={
        <ConversationFrame>
          <AgentHeader title="Aulan seinävideot" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel=""
            workspaceLabel="Aula ja näytöt" workspaceHref="/workspaces/aula" detailsExpanded={false} onToggleDetails={noop} />
          <ConversationStream label="Aulan seinävideot">
            <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
          </ConversationStream>
          {d === 2 && <StorageStrip w={w} />}
          <Composer value="" onChange={noop} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} />
        </ConversationFrame>
      } />
  );
}

/* ---------- frame ---------- */

function App({ d }: { d: number }) {
  const [view, setView] = useState<"admin" | "chat">("admin");
  const [section, setSection] = useState<string | null>("saannot");
  const [w, setW] = useState<World>({ limit: DEFAULT_LIMIT, room: "wide", changed: false, today: false });
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { who.admin = true; }, []);
  const set: Set = (f) => setW(f);
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };
  const asAdmin = () => { setView("admin"); setSection("saannot"); window.scrollTo(0, 0); };
  const findRules = () => document.querySelector('.s-main[data-settings-page="saannot"] > h2');
  return (
    <div className={`tr tr-v${d + 1}`} data-view={view}>
      <div className="lab" ref={bar} role="toolbar" aria-label="Kierroksen tila">
        <p className="lab-axis"><b>{names[d]}</b> · {axes[d]}</p>
        <span className="lab-group">
          <span className="lab-l">Näkymä</span>
          <button id="as-admin" type="button" aria-pressed={view === "admin"} onClick={asAdmin}>Ylläpitäjä · Säännöt</button>
          <button id="as-chat" type="button" aria-pressed={view === "chat"} onClick={() => setView("chat")}>Leena · keskustelu</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Raja</span>
          <button id="limit-default" type="button" aria-pressed={w.limit === DEFAULT_LIMIT} onClick={() => set((x) => ({ ...x, limit: DEFAULT_LIMIT, changed: false }))}>512 Mt (oletus)</button>
          <button id="limit-raised" type="button" aria-pressed={w.limit === 2 * GiB} onClick={() => set((x) => ({ ...x, limit: 2 * GiB, changed: true }))}>Nostettu 2 Gt</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Leenan levytila</span>
          <button id="room-wide" type="button" aria-pressed={w.room === "wide"} onClick={() => set((x) => ({ ...x, room: "wide" }))}>{size(QUOTA - USED.wide)} vapaana</button>
          <button id="room-tight" type="button" aria-pressed={w.room === "tight"} onClick={() => set((x) => ({ ...x, room: "tight" }))}>{size(QUOTA - USED.tight)} vapaana</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Agentin tuloste</span>
          <button id="cli-new" type="button" aria-pressed={!w.today} onClick={() => set((x) => ({ ...x, today: false }))}>Uusi</button>
          <button id="cli-today" type="button" aria-pressed={w.today} title="Mitä komento tulostaa nykyään, kun raja ylittyy" onClick={() => set((x) => ({ ...x, today: true }))}>Nykyinen</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Teema</span>
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
            <button key={id} id={`theme-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
          ))}
        </span>
      </div>
      {view === "admin" ? (
        <MemoryRouter>
          <PiModelsProvider enabled={false}>
            <div className="ah-settings-layer">
              <div className="ah-state">
                <AccountSettings routeSection={section}
                  onNavigate={(path) => { setSection(settingsSection(path.split("#")[0]) ?? null); window.scrollTo(0, 0); }}
                  profile={{ name: ADMIN, email: "", avatar_url: "" }} csrf="prototype" onClose={() => setSection("saannot")} />
              </div>
            </div>
          </PiModelsProvider>
          {section === "saannot" && (
            <Slot find={findRules} place={after} className="sr-rules">
              <RulesPage d={d} w={w} set={set} go={() => { setSection("levy"); window.scrollTo(0, 0); }} />
            </Slot>
          )}
        </MemoryRouter>
      ) : (
        <MemoryRouter initialEntries={["/c/a-seina"]}>
          <StatusBellProvider items={[]}>
            <div className="ts-app"><Chat key={`${w.limit}-${w.room}`} d={d} w={w} /></div>
          </StatusBellProvider>
        </MemoryRouter>
      )}
    </div>
  );
}

installHost();
setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, d) => () => <App key={++revision} d={d} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
void React;
