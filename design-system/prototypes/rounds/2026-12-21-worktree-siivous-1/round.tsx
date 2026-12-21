import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Heading } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Checkbox } from "../../../../web/src/components/Primitives";
import { StatusBell } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { WarningBannerView } from "../../../../web/src/components/WarningBanner";
import { Facts, TrashModal } from "../../../../web/src/components/WorkspaceTrash";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { type Item, READY, size, STAY, STEPS, sum } from "./data";
import "./round.css";

// feature-compare-rule-based-cleanup: opt-in cleanup of merged, published
// worktrees after a quiet week. The rule, the conditions, the last check and
// the recovery are the same in every direction. The axis is when Habitat
// talks to the person, and so what silence means:
// 1 afterwards (silence removes), 2 the day before (silence removes),
// 3 it asks (silence keeps).
//
// Production: ControlButton, Segmented, Checkbox, Surface, WarningBannerView,
// StatusBell, TrashModal, Facts and the storage page's row classes.

export const title = "Worktreiden siivous säännöllä · kierros 1";
export const check = {
  ready: '[data-testid="settings"]',
  clicks: [
    ["#step-0", '[data-testid="rule"] [data-testid="segment-on"]', '[data-testid="confirm-rule"]', '[data-testid="settings"] [data-testid="keep-alennuskoodit"]', "#step-3", '[data-testid="settings"] [data-testid="restore-kuittien-tulostus"]', '[data-testid="confirm-restore"]', "#case-broken", "#case-offline", "#case-none", "#case-normal", "#step-4", '[data-testid="review-hidden"]', '[data-testid="cancel-hidden"]'],
    ["#step-2", '[data-testid="settings"] [data-testid="postpone"]', '[data-testid="settings"] [data-testid="unpostpone"]', "#step-3", "#late-commit", "#case-full", "#case-gone", "#case-normal", "#step-2", '[data-testid="rule"] [data-testid="segment-off"]'],
    ["#step-3", '[data-testid="week-3"] [data-testid="status-bell"]', '[data-testid="bell-open"]', '[data-testid="settings"] label:has-text("vanha-raportti")', '[data-testid="clean-picked"]', '[data-testid="confirm-clean"]', '[data-testid="settings"] [data-testid="restore-alennuskoodit"]', '[data-testid="confirm-restore"]'],
  ],
};

setPersonalLanguage("fi");
type V = 0 | 1 | 2;
const NAMES = ["1 Kertoo jälkeen", "2 Varoittaa ennen", "3 Kysyy"];
const LINES = [
  "Habitat siivoaa itse, kun viikko on täynnä, ja kertoo sen jälkeen. Jos et tee mitään, worktreet poistuvat.",
  "Habitat siivoaa kerran viikossa, maanantaina, ja varoittaa edellisenä päivänä. Jos et tee mitään, worktreet poistuvat.",
  "Habitat kerää valmiit listaksi, ja sinä painat Siivoa. Jos et tee mitään, kaikki jää.",
];

type Late = "terminal" | "commit" | "no";
type Case = "normal" | "none" | "offline" | "full" | "broken" | "gone";
const LATE: [Late, string][] = [["terminal", "Pääte avattiin"], ["commit", "Uusi commit"], ["no", "Ei muutosta"]];
const CASES: [Case, string][] = [["normal", "Tavallinen"], ["none", "Ei siivottavaa"], ["offline", "Etärepo ei vastaa"], ["full", "Tila täynnä"], ["broken", "Siivous keskeytyi"], ["gone", "Oli jo poistettu"]];

type State = {
  step: number;
  late: Late;
  kase: Case;
  keep: string[];
  /** Keep undone: the week starts afresh from that day. */
  fresh: Record<string, string>;
  skipped: string[];
  cleaned: boolean;
  postponed: boolean;
  restored: string[];
  off: boolean;
  hidden: "waiting" | "shown" | "kept" | "trashed";
};
const START: State = { step: 3, late: "terminal", kase: "normal", keep: [], fresh: {}, skipped: [], cleaned: false, postponed: false, restored: [], off: false, hidden: "waiting" };

/* ---------- What the rule would do. A pure reading of the state. ---------- */

type Fate = "removed" | "stayed" | "gone" | "broken";
type Outcome = { item: Item; fate: Fate; why: string; then?: string };

const isOn = (s: State) => s.step > 0 && !s.off;
const candidates = (s: State) => (s.kase === "none" ? [] : READY);
const waiting = (s: State) => candidates(s).filter((i) => !s.keep.includes(i.id));
/** A fresh week that has not ended by the 28th. */
const later = (s: State, i: Item) => s.step < 4 && !!s.fresh[i.id] && s.fresh[i.id] !== "ma 28.12.";
const due = (s: State, i: Item) => s.fresh[i.id] ?? "ma 28.12.";

function outcome(v: V, s: State): Outcome[] {
  if (!isOn(s) || s.step < 3) return [];
  if (v === 2 && !s.cleaned) return [];
  if (v === 1 && s.postponed && s.step < 4) return [];
  return waiting(s)
    .filter((i) => !later(s, i) && !(v === 2 && s.skipped.includes(i.id)))
    .map((item): Outcome => {
      if (s.kase === "offline") return { item, fate: "stayed", why: "Etärepo ei vastannut, joten julkaisua ei voitu varmistaa.", then: "Uusi viikko alkaa seuraavasta onnistuneesta tarkistuksesta." };
      if (s.kase === "full") return { item, fate: "stayed", why: "Tallennustila on täynnä, joten poistoa ei voitu tehdä turvallisesti.", then: "Vapauta ensin tilaa itse, esimerkiksi tyhjennä roskakori." };
      if (item.id === "kielivalikko" && s.late === "terminal") return { item, fate: "stayed", why: "Siihen avattiin pääte juuri ennen poistoa.", then: "Uusi viikko alkaa, kun pääte on suljettu." };
      if (item.id === "kielivalikko" && s.late === "commit") return { item, fate: "stayed", why: "Siihen tuli uusi commit juuri ennen poistoa.", then: "Uusi viikko alkaa, kun commit on yhdistetty ja julkaistu." };
      if (item.id === "vanha-raportti" && s.kase === "broken") return { item, fate: "broken", why: "Poisto keskeytyi, ja osa tiedostoista on jo poissa. Haara on tallessa.", then: "Habitat ei yritä uudelleen itse." };
      if (item.id === "kuittien-tulostus" && s.kase === "gone") return { item, fate: "gone", why: "Joku muu poisti sen ennen siivousta.", then: "Ei mukana vapautuneessa tilassa." };
      return { item, fate: "removed", why: "" };
    });
}
const by = (o: Outcome[], f: Fate) => o.filter((x) => x.fate === f);
const n = (k: number) => `${k} ${k === 1 ? "worktree" : "worktreetä"}`;
const headline = (o: Outcome[]) => {
  const r = by(o, "removed").length;
  const k = by(o, "stayed").length;
  return `${r ? `${n(r)} siivottiin` : "Mitään ei siivottu"}${k ? `, ${k} jäi` : ""}`;
};

/* ---------- Rows ---------- */

type Act = (f: (s: State) => State) => void;
type Ask = (d: { kind: "rule" | "clean" | "hidden" } | { kind: "restore"; item: Item }) => void;
type P = { v: V; s: State; act: Act; ask: Ask };

function Row({ item, icon = "worktree", tone, children, actions, workspace = true }: { item: Item; icon?: IconName; tone?: string; children?: ReactNode; actions?: ReactNode; workspace?: boolean }) {
  return (
    <li className="ah-trash-row sv-row" data-row={item.id} data-tone={tone}>
      <span className="ah-trash-icon" aria-hidden="true"><Icon name={icon} /></span>
      <div className="ah-trash-main">
        <span className="ah-trash-name">{item.id}</span>
        {children}
        <span className="ah-trash-meta">{workspace ? `${item.ws} · ` : ""}{size(item.mb)}</span>
      </div>
      {actions ? <span className="ah-trash-actions">{actions}</span> : null}
    </li>
  );
}

function KeepButton({ v, s, act, item }: P & { item: Item }) {
  const kept = s.keep.includes(item.id);
  // Undo never inherits the old week.
  const undo = () => act((x) => ({ ...x, keep: x.keep.filter((k) => k !== item.id), fresh: { ...x.fresh, [item.id]: ["", "ma 28.12.", "su 3.1.", "ma 4.1.", "ke 27.1."][x.step] } }));
  return (
    <ControlButton size="row" variant={kept ? "quiet" : "secondary"} data-testid={`${kept ? "unkeep" : "keep"}-${item.id}`} aria-label={`${kept ? "Kumoa" : v === 2 ? "Älä ehdota" : "Pidä"}: ${item.id}`} onPress={kept ? undo : () => act((x) => ({ ...x, keep: [...x.keep, item.id] }))}>
      {kept ? "Kumoa" : v === 2 ? "Älä ehdota" : "Pidä"}
    </ControlButton>
  );
}

function OutcomeRow({ o, s, ask, workspace }: P & { o: Outcome; workspace?: boolean }) {
  const back = s.restored.includes(o.item.id);
  const word = back ? "Palautettu" : { removed: "Siivottu", stayed: "Jäi", gone: "Oli jo poissa", broken: "Vaatii huomiota" }[o.fate];
  const cls = o.fate === "removed" ? "ok" : o.fate === "broken" ? "warn" : "plain";
  return (
    <Row
      item={o.item}
      workspace={workspace}
      icon={back ? "restore" : o.fate === "removed" ? "check" : o.fate === "broken" ? "warning" : "worktree"}
      actions={o.fate === "removed" && !back ? <ControlButton size="row" data-testid={`restore-${o.item.id}`} onPress={() => ask({ kind: "restore", item: o.item })}>Palauta…</ControlButton> : undefined}
    >
      <span className="ah-trash-chips"><span className={`ah-trash-chip ${cls}`}>{word}</span></span>
      {back ? <span className="ah-trash-why">Luotu uudelleen haarasta. Uusi viikko alkaa nyt.</span> : o.fate === "removed" ? <span className="ah-trash-why">Haara <code>{o.item.branch}</code> säilyi.</span> : <span className="ah-trash-why">{o.why} {o.then}</span>}
      {o.fate === "broken" ? <span className="ah-trash-why">Jäljellä: <code>~/src/{o.item.ws}__worktrees/{o.item.id}</code></span> : null}
    </Row>
  );
}

/* ---------- Settings › Tallennustila ---------- */

const ruleText = [
  "Poistaa worktreen, kun sen työ on yhdistetty ja julkaistu eikä sitä ole käytetty viikkoon. Haara säilyy. Saat ilmoituksen, kun jotain on siivottu.",
  "Siivoaa maanantaisin worktreet, joiden työ on yhdistetty ja julkaistu ja joita ei ole käytetty viikkoon. Haara säilyy. Varoitus tulee edellisenä päivänä.",
  "Ehdottaa siivottavaksi worktreetä, jonka työ on yhdistetty ja julkaistu ja jota ei ole käytetty viikkoon. Mitään ei poisteta ilman vahvistustasi.",
];

function Waiting(p: P) {
  const { v, s, act, ask } = p;
  const done = outcome(v, s);
  const list = candidates(s).filter((i) => !done.some((o) => o.item.id === i.id));
  if (!candidates(s).length) return <p className="ah-trash-empty"><Icon name="check" /><span>Mikään worktree ei täytä ehtoja nyt. Habitat katsoo uudelleen huomenna.</span></p>;
  if (!list.length) return null;
  const live = list.filter((i) => !s.keep.includes(i.id));
  const askable = v === 2 && s.step >= 3;
  const picked = live.filter((i) => !later(s, i) && !s.skipped.includes(i.id));
  const batchDay = s.postponed ? "ma 4.1." : s.step >= 4 ? "ma 25.1." : s.step === 3 && done.length ? "ma 4.1." : "ma 28.12.";
  return (
    <Surface pad="none" className="sv-list" data-testid="waiting">
      <header className="sv-list-head">
        {v === 1 ? (
          <>
            <div>
              <h4 className="sv-date">{s.step === 2 && !s.postponed ? "Huomenna" : "Seuraava siivous"} <b>{batchDay}</b></h4>
              <p className="s-desc">{s.postponed ? "Siirretty viikolla." : `${n(live.length)}, arviolta ${sum(live)}. Aikaisintaan tuona päivänä.`}</p>
            </div>
            {s.postponed ? <ControlButton size="row" variant="quiet" data-testid="unpostpone" onPress={() => act((x) => ({ ...x, postponed: false }))}>Kumoa siirto</ControlButton> : live.length ? <ControlButton size="row" data-testid="postpone" onPress={() => act((x) => ({ ...x, postponed: true }))}>Siirrä viikolla</ControlButton> : null}
          </>
        ) : (
          <div>
            <h4>{v === 0 ? "Odottaa siivousta" : askable ? "Valmiina siivottavaksi" : "Tulossa ehdolle"}</h4>
            <p className="s-desc">{n(live.length)}, arviolta {sum(live)}.{askable ? " Nämä jäävät, kunnes siivoat ne." : ""}</p>
          </div>
        )}
      </header>
      <ul className="sv-rows">
        {list.map((i) => {
          const kept = s.keep.includes(i.id);
          if (askable && !kept && !later(s, i))
            return (
              <li key={i.id} className="sv-pick" data-row={i.id}>
                <Checkbox label={i.id} checked={!s.skipped.includes(i.id)} hint={`${i.ws} · ${size(i.mb)}`} onChange={(on) => act((x) => ({ ...x, skipped: on ? x.skipped.filter((k) => k !== i.id) : [...x.skipped, i.id] }))} />
                <KeepButton {...p} item={i} />
              </li>
            );
          return (
            <Row key={i.id} item={i} actions={<KeepButton {...p} item={i} />}>
              {kept ? <span className="ah-trash-why">{v === 2 ? "Ei ehdoteta, kunnes kumoat." : "Pidetään, kunnes kumoat."}</span> : v === 1 && !later(s, i) ? null : <span className="ah-trash-why sv-due"><Icon name="clock" />{v === 2 ? "Ehdolle" : "Aikaisintaan"} {due(s, i)}</span>}
            </Row>
          );
        })}
      </ul>
      {askable ? (
        <footer className="sv-foot">
          <span className="s-desc">Jokainen tarkistetaan vielä kerran ennen poistoa.</span>
          <ControlButton size="row" variant="primary" data-testid="clean-picked" isDisabled={!picked.length} onPress={() => ask({ kind: "clean" })}>{picked.length ? `Siivoa ${picked.length} · ${sum(picked)}…` : "Siivoa…"}</ControlButton>
        </footer>
      ) : null}
    </Surface>
  );
}

function LastRun(p: P) {
  const o = outcome(p.v, p.s);
  if (!o.length) return null;
  const freed = by(o, "removed").map((x) => x.item);
  const order: Fate[] = ["broken", "removed", "stayed", "gone"];
  return (
    <Surface pad="none" className="sv-list" data-testid="last-run">
      <header className="sv-list-head">
        <div>
          <h4>{headline(o)}</h4>
          <p className="s-desc">ma 28.12. klo 9.14{freed.length ? `. Tilaa vapautui arviolta ${sum(freed)}.` : "."}</p>
        </div>
      </header>
      <ul className="sv-rows">{order.flatMap((f) => by(o, f)).map((x) => <OutcomeRow key={x.item.id} {...p} o={x} />)}</ul>
    </Surface>
  );
}

function Staying() {
  const [open, setOpen] = useState(true);
  return (
    <Surface pad="none" className="sv-list" data-testid="staying">
      <header className="sv-list-head">
        <div><h4>Näihin sääntö ei koske</h4><p className="s-desc">{n(STAY.length)}, {sum(STAY)}.</p></div>
        <ControlButton size="row" variant="quiet" aria-expanded={open} onPress={() => setOpen(!open)}><Icon name={open ? "up" : "down"} />{open ? "Piilota" : "Näytä syyt"}</ControlButton>
      </header>
      {open ? (
        <ul className="sv-rows">
          {STAY.map((i) => (
            <li key={i.id} className="sv-stay">
              <Icon name={i.icon} aria-hidden="true" />
              <div><b>{i.id}</b><span>{i.why}</span><span className="s-desc">{i.then}</span></div>
              <span className="s-desc">{size(i.mb)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Surface>
  );
}

function Hidden({ s, act, ask }: P) {
  const ready = s.step >= 4 && isOn(s);
  const set = (hidden: State["hidden"]) => act((x) => ({ ...x, hidden }));
  const text = s.hidden === "shown" ? "Näkyy taas työtiloissa." : s.hidden === "kept" ? "Pysyy piilossa. Tätä ei ehdoteta uudelleen, ellet piilota sitä uudestaan." : s.hidden === "trashed" ? "Siirretty roskakoriin. Tila vapautuu, kun tyhjennät roskakorin." : !isOn(s) ? "Piilotettu. Säilyy levyllä." : ready ? "Ollut piilossa 30 päivää. Mitään ei poisteta itsestään." : "Piilotettu. Tarkistusta ehdotetaan ke 20.1.";
  return (
    <section className="ah-trash-section" data-testid="hidden">
      <div className="ah-trash-head"><h3>Piilotetut työtilat</h3></div>
      <ul className="ah-trash-list">
        <li className="ah-trash-row sv-row sv-hidden">
          <span className="ah-trash-icon" aria-hidden="true"><Icon name="eyeOff" /></span>
          <div className="ah-trash-main"><span className="ah-trash-name">kampanja-2026</span><span className="ah-trash-why">{text}</span><span className="ah-trash-meta">1,3 Gt · 3 arkistoitua keskustelua</span></div>
          {ready && s.hidden === "waiting" ? (
            <span className="ah-trash-actions sv-three">
              <ControlButton size="row" onPress={() => set("shown")}>Näytä taas</ControlButton>
              <ControlButton size="row" onPress={() => set("kept")}>Pidä piilossa</ControlButton>
              <ControlButton size="row" variant="quiet" data-testid="review-hidden" onPress={() => ask({ kind: "hidden" })}>Tarkista poisto…</ControlButton>
            </span>
          ) : s.hidden !== "waiting" ? <span className="ah-trash-actions"><ControlButton size="row" variant="quiet" onPress={() => set("waiting")}>Kumoa</ControlButton></span> : null}
        </li>
      </ul>
    </section>
  );
}

function Settings(p: P) {
  const { v, s, act, ask } = p;
  const on = isOn(s);
  return (
    <div className="sv-settings" data-testid="settings" id="settings">
      <section className="ah-trash-section">
        <div className="ah-trash-head"><h3>Worktreet</h3></div>
        <Surface pad="none" divided className="s-card" data-testid="rule">
          <div className="s-row">
            <div className="s-lbl"><span>{v === 2 ? "Ehdota valmiiden siivousta" : "Siivoa valmiit itsestään"}</span><span className="s-desc">{ruleText[v]}</span></div>
            <div className="s-val"><Segmented label={v === 2 ? "Ehdota valmiiden siivousta" : "Siivoa valmiit itsestään"} size="row" options={[{ id: "off", label: "Pois" }, { id: "on", label: "Päällä" }]} value={on ? "on" : "off"} onChange={(x) => (x === "on" ? !on && ask({ kind: "rule" }) : act((o) => ({ ...o, off: true })))} /></div>
          </div>
        </Surface>
        {!on ? (
          <p role="status" className="ah-trash-intro">
            {s.off ? `Sääntö on pois päältä, ja odottavat ${v === 2 ? "ehdotukset" : "siivoukset"} peruttiin. Jo poistettuja tämä ei palauta.` : `Jos otat säännön käyttöön, ${n(candidates(s).length)} alkaa odottaa ja ${STAY.length} jää. Mitään ei poisteta ensimmäiseen viikkoon.`}
          </p>
        ) : (
          <>
            {v === 2 ? <><Waiting {...p} /><LastRun {...p} /></> : <><LastRun {...p} /><Waiting {...p} /></>}
            <Staying />
          </>
        )}
      </section>
      <Hidden {...p} />
    </div>
  );
}

/* ---------- What the person meets elsewhere, without opening Settings ---------- */

const toSettings = () => document.getElementById("settings")?.scrollIntoView({ block: "start" });

function Elsewhere({ v, s, act, step }: P & { step: number }) {
  const at = { ...s, step, off: false };
  const show = () => { act((x) => ({ ...x, step })); toSettings(); };
  const quiet = (t: string) => <p className="sv-quiet">{t}</p>;
  const o = outcome(v, at);
  const broken = by(o, "broken").length > 0;
  let bell = false;
  let body: ReactNode;
  const live = waiting(at).filter((i) => !later(at, i));
  if (step === 1) body = quiet(v === 2 ? "Sääntö alkaa katsoa. Mitään ei poisteta." : "Viikko alkaa. Mitään ei poisteta.");
  else if (step === 2) {
    body = v === 1 && live.length
      ? s.postponed ? quiet("Siivous on siirretty viikolla, ma 4.1.") : (
        <WarningBannerView tone="neutral" icon="clock" title={`Huomenna siivotaan ${n(live.length)}`} actions={<><ControlButton size="row" onPress={show}>Katso</ControlButton><ControlButton size="row" variant="quiet" onPress={() => act((x) => ({ ...x, postponed: true }))}>Siirrä</ControlButton></>}>
          <p>{live.map((i) => i.id).join(", ")}</p>
        </WarningBannerView>
      )
      : quiet("Ei ilmoitusta. Päivä näkyy vain Tallennustilassa.");
  } else if (step === 3) {
    if (broken) body = <WarningBannerView tone="warning" title="Yhden worktreen siivous keskeytyi" actions={<ControlButton size="row" onPress={show}>Näytä</ControlButton>}><p>vanha-raportti. Haara on tallessa.</p></WarningBannerView>;
    else if (v === 0 && o.length) body = (
      <WarningBannerView tone={by(o, "removed").length ? "success" : "neutral"} title={headline(o)} actions={<ControlButton size="row" onPress={show}>Näytä</ControlButton>}>
        <p>{by(o, "removed").length ? "Haarat säilyivät. Voit palauttaa worktreen." : o[0].why}</p>
      </WarningBannerView>
    );
    else if (v === 1) body = quiet(o.length ? `Ei uutta ilmoitusta. ${headline(o)}, ja tulos on Tallennustilassa.` : "Mitään ei siivottu.");
    else if (v === 2 && !s.cleaned && live.length) { bell = true; body = quiet("Mitään ei ole poistettu. Kello näkyy, kunnes siivoat ne tai valitset Älä ehdota."); }
    else body = quiet(v === 2 && s.cleaned ? `${headline(o)}. Tulos näkyi heti, kun painoit Siivoa.` : "Ei ilmoitusta.");
  } else body = quiet("Sama kaikissa suunnissa: piilotettua työtilaa ehdotetaan tarkistettavaksi Tallennustilassa.");
  return (
    <div className="sv-else">
      <div className="sv-top">
        <span>Etusivu</span>
        {bell ? <StatusBell items={[{ key: `cleanup-${step}`, tone: "info", icon: "worktree", group: "own", short: "Siivottavaa", title: `${n(live.length)} voi siivota`, body: `Vapauttaa arviolta ${sum(live)}. Haarat säilyvät.`, actions: [{ label: "Katso ja valitse", testId: "bell-open", primary: true, onPress: show }] }]} /> : null}
      </div>
      {body}
    </div>
  );
}

function Week(p: P) {
  return (
    <section className="sv-week" aria-label="Viikko">
      <h2>Mitä näet, jos et tee mitään</h2>
      <ol>
        {[1, 2, 3, 4].map((i) => (
          <li key={i} data-testid={`week-${i}`} data-current={p.s.step === i || undefined}>
            <h3><b>{STEPS[i].day}</b> {STEPS[i].label}</h3>
            <Elsewhere {...p} step={i} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The workspace page's rows: the same dates and the same exception. */
function WorkspaceRows(p: P) {
  const { v, s } = p;
  const done = outcome(v, s);
  return (
    <section className="ah-trash-section sv-side" data-testid="workspace-page">
      <div className="ah-trash-head"><h3>Työtilan sivulla: example-studio-web</h3></div>
      <ul className="ah-trash-list">
        {candidates(s).filter((i) => i.ws === "example-studio-web").map((i) => {
          const o = done.find((x) => x.item.id === i.id);
          if (o) return <OutcomeRow key={i.id} {...p} o={o} workspace={false} />;
          const kept = s.keep.includes(i.id);
          const day = v === 1 && s.postponed ? "ma 4.1." : due(s, i);
          return (
            <Row key={i.id} item={i} workspace={false} actions={isOn(s) ? <KeepButton {...p} item={i} /> : undefined}>
              <span className="ah-trash-chips"><span className="ah-trash-chip ok">yhdistetty</span></span>
              {isOn(s) ? <span className="ah-trash-why sv-due">{kept ? (v === 2 ? "Ei ehdoteta." : "Pidetään.") : <><Icon name="clock" />{v === 2 ? (s.step >= 3 ? "Valmiina siivottavaksi" : `Ehdolle ${day}`) : `Siivotaan aikaisintaan ${day}`}</>}</span> : null}
            </Row>
          );
        })}
        {STAY.filter((i) => i.ws === "example-studio-web").map((i) => <Row key={i.id} item={i} workspace={false}><span className="ah-trash-why">{i.why}</span></Row>)}
      </ul>
    </section>
  );
}

/** The brief: ask what is expected before the result is shown. */
function Quiz({ v }: { v: V }) {
  const answers = [
    ["Mitkä tiedostot poistuvat?", "Worktreen hakemisto. Vain sellaisia poistetaan, joissa ei ole mitään, mitä haarassa ei ole. Haara, keskustelut ja etärepo jäävät."],
    ["Milloin tila vapautuu?", v === 2 ? "Kun painat Siivoa. Roskakoriin ei jää kopiota." : "Heti siivouksessa, aikaisintaan viikon päästä. Roskakoriin ei jää kopiota."],
    ["Mitä voi palauttaa?", "Worktreen voi luoda uudelleen, kunhan haara on tallessa. Avoimia päätteitä tai asennettuja paketteja se ei tuo takaisin."],
  ];
  return (
    <section className="sv-quiz">
      <h3>Vastaa ensin itse</h3>
      {answers.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
  );
}

/* ---------- Dialogs ---------- */

function Dialogs({ p, open, close }: { p: P; open?: Parameters<Ask>[0]; close: () => void }) {
  const { v, s, act } = p;
  const picked = waiting(s).filter((i) => !later(s, i) && !s.skipped.includes(i.id));
  const actions = (label: string, testId: string, run: () => void, variant: "primary" | "danger" = "primary", cancelId?: string) => (
    <div className="ah-dialog-actions">
      <ControlButton size="page" autoFocus data-testid={cancelId} onPress={close}>Peruuta</ControlButton>
      <ControlButton size="page" variant={variant} data-testid={testId} onPress={() => { run(); close(); }}>{label}</ControlButton>
    </div>
  );
  if (!open) return null;
  if (open.kind === "rule") {
    const label = v === 2 ? "Ehdotetaanko valmiiden siivousta?" : "Siivotaanko valmiit itsestään?";
    return (
      <TrashModal isOpen label={label} onClose={close}>
        <Heading slot="title">{label}</Heading>
        {candidates(s).length ? <><p className="ah-trash-lead">{v === 2 ? "Näitä ehdotetaan aikaisintaan ma 28.12.:" : "Nämä alkavat odottaa. Ne poistetaan aikaisintaan ma 28.12.:"}</p>
          <Facts tone="ok" items={candidates(s).map((i) => `${i.id} (${i.ws}), ${size(i.mb)}`)} /></> : <p className="ah-trash-lead">Mikään worktree ei täytä ehtoja vielä.</p>}
        <p className="ah-trash-note"><Icon name="info" /><span>{STAY.length} muuta jää: niissä on tallentamatonta tai julkaisematonta työtä, Gitin ohittamia tiedostoja, jotain auki tai worker.</span></p>
        <p className="ah-trash-note"><Icon name="branch" /><span>Haara säilyy, ja worktreen voi luoda siitä uudelleen. Roskakoriin ei jää kopiota.</span></p>
        {actions("Ota käyttöön", "confirm-rule", () => act(() => ({ ...START, late: s.late, kase: s.kase, step: 1 })))}
      </TrashModal>
    );
  }
  if (open.kind === "clean")
    return (
      <TrashModal isOpen label="Siivotaanko valitut?" onClose={close}>
        <Heading slot="title">Siivotaanko {n(picked.length)}?</Heading>
        <Facts tone="ok" items={picked.map((i) => `${i.id}, ${size(i.mb)}`)} />
        <p>Haarat säilyvät. Roskakoriin ei jää kopiota.</p>
        <p className="ah-trash-note"><Icon name="info" /><span>Jos jokin on muuttunut listan jälkeen, se jää ja syy näytetään.</span></p>
        {actions(`Siivoa ${picked.length}`, "confirm-clean", () => act((x) => ({ ...x, cleaned: true })), "danger")}
      </TrashModal>
    );
  if (open.kind === "restore")
    return (
      <TrashModal isOpen label={`Palautetaanko ${open.item.id}?`} onClose={close}>
        <Heading slot="title">Palautetaanko {open.item.id}?</Heading>
        <p>Worktree luodaan uudelleen haarasta <code>{open.item.branch}</code> samaan paikkaan:</p>
        <p><code>~/src/{open.item.ws}__worktrees/{open.item.id}</code></p>
        <p className="ah-trash-note"><Icon name="info" /><span>Haaran tiedostot palaavat. Asennetut paketit ja avoimet päätteet eivät.</span></p>
        {actions("Palauta", "confirm-restore", () => act((x) => ({ ...x, restored: [...x.restored, open.item.id] })))}
      </TrashModal>
    );
  return (
    <TrashModal isOpen label="Poistetaanko kampanja-2026?" onClose={close}>
      <Heading slot="title">Poistetaanko kampanja-2026?</Heading>
      <p>Nykyinen työtilan poistotarkistus löysi:</p>
      <Facts tone="warn" items={["2 committia, joita ei ole julkaistu", "1 stash", "1 keskustelu on jaettu Eerolle. Jako päättyy eikä palaudu."]} />
      <p className="ah-trash-note"><Icon name="trash" /><span>Työtila siirtyy roskakoriin ja vie tilaa, kunnes tyhjennät sen.</span></p>
      {actions("Siirrä roskakoriin", "confirm-hidden", () => act((x) => ({ ...x, hidden: "trashed" })), "danger", "cancel-hidden")}
    </TrashModal>
  );
}

/* ---------- The page. The scene survives a change of direction. ---------- */

let kept = START;

function Choice<T extends string | number>({ label, prefix, options, value, onPick }: { label: string; prefix: string; options: readonly (readonly [T, string])[]; value: T; onPick: (x: T) => void }) {
  return (
    <div className="sv-choice" role="group" aria-label={label}>
      <span>{label}</span>
      {options.map(([id, l]) => <button key={id} id={`${prefix}-${id}`} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{l}</button>)}
    </div>
  );
}

function Page({ v }: { v: V }) {
  const [s, setS] = useState(kept);
  const [open, setOpen] = useState<Parameters<Ask>[0]>();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  kept = s;
  const p: P = { v, s, act: setS, ask: setOpen };
  return (
    <MemoryRouter>
      <div className="sv-page" data-v={v + 1}>
        <header className="sv-lab">
          <ol className="sv-lines">{LINES.map((l, i) => <li key={l} data-current={i === v || undefined}><b>{NAMES[i]}</b> {l}</li>)}</ol>
          <Choice label="Päivä" prefix="step" options={STEPS.map((x, i) => [i, i ? `${x.day} ${x.label}` : x.day] as const)} value={s.step} onPick={(step) => setS((x) => ({ ...x, step, off: false, cleaned: step >= 3 && x.cleaned }))} />
          <Choice label="Juuri ennen poistoa" prefix="late" options={LATE} value={s.late} onPick={(late) => setS((x) => ({ ...x, late }))} />
          {/* A fault is met in a pass, so it opens on the day of one. */}
          <Choice label="Tilanne" prefix="case" options={CASES} value={s.kase} onPick={(kase) => setS((x) => ({ ...x, kase, off: false, step: Math.max(3, x.step), postponed: false, cleaned: kase !== "normal" && kase !== "none" }))} />
          <div className="sv-choice" role="group" aria-label="Teema">
            <span>Teema</span>
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => <button key={t} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>)}
            <button type="button" onClick={() => setS(START)}>Alusta</button>
          </div>
        </header>
        <Week {...p} />
        <main className="sv-cols">
          <div><h2>Asetukset › Tallennustila <small>{STEPS[s.step].day}</small></h2><Settings {...p} /></div>
          <aside><WorkspaceRows {...p} /><Quiz v={v} /></aside>
        </main>
        <Dialogs p={p} open={open} close={() => setOpen(undefined)} />
      </div>
    </MemoryRouter>
  );
}

// No host: the page makes no requests.
window.fetch = async () => new Response("", { status: 404 });

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = NAMES.map((_, i) => () => <Page key={++revision} v={i as V} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + NAMES.map((x) => `<button class="proto-picker-item">${x}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch {
      /* Opaque preview frame. */
    }
  },
});
