import React, { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ReplyQuote.css";
import "../../../../web/src/components/NextWaitingRow.css";
import "../../../../web/src/app/composerStack.css";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { AccountShelf } from "../../../../web/src/components/Account";
import { BackgroundStrip, type WorkerAsk } from "../../../../web/src/components/BackgroundStrip";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { NextWaitingRow } from "../../../../web/src/components/NextWaitingRow";
import { ProcessProvider } from "../../../../web/src/components/ProcessTray";
import { SpinoffContext } from "../../../../web/src/components/Spinoffs";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import type { Spinoff } from "../../../../web/src/app/spinoffs";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// rail-open-questions-yours, round 4: the "Avoimia kysymyksiä" notice above
// the composer. Round 3 settled the model: the right-hand panel has no
// tabs, it shows what was last opened, and the notice opens the questions
// there (the panel's Takaisin row returns to the view it replaced). This
// round riffs on the notice only, on production components: AppShell,
// WorkspaceRail with NowSections, AgentHeader, ConversationTimeline,
// Composer (the notice goes in its beforeField slot), BackgroundStrip with
// one working worker, NextWaitingRow, ViewSplit with its resident Takaisin
// row and ViewHeader. Round-own are the notice, the question panel's body
// and the quote's head text ("Vastaat kysymykseen").
//
// The axis is how much the notice carries:
// 1 Rivi: a count on one line, the next-waiting row's sibling; nothing else.
// 2 Uusin: the newest question itself, with Kyllä/Ei or Vastaa, and Ei nyt
//   for the notice.
// 3 Yhteinen: one line for everything waiting for the person, this
//   conversation and the others, in place of the next-waiting row.

export const title = "Avoimet kysymykset 4 · Palkki kentän yllä";
export const check = {
  ready: "[data-testid=send]",
  clicks: [
    [
      "#oq-bar", "#q-teenko-yes", "#q-paiva-quote", "[data-testid=send]",
      "#s-view", "#s-worker", "#s-live", "[data-testid=close-view]",
      "#oq-bar", "#q-live-yes", "#q-budjetti-notnow", "#q-tilaajat-notnow", "#restore", "#q-close",
      "#s-all", "#s-start",
    ],
    [
      "#oq-all", "#q-teenko-yes", "#q-paiva-quote", "[data-testid=send]",
      "#s-view", "#s-worker", "#s-live", "[data-testid=close-view]",
      "#oqb-yes", "#oqb-quote", "[data-testid=send]", "#oq-dismiss", "#oq-restore",
      "#s-all", "#s-start",
    ],
    [
      "#oq-here", "#q-teenko-yes", "#q-paiva-quote", "[data-testid=send]",
      "#s-view", "#s-worker", "#s-live", "[data-testid=close-view]",
      "#oq-here", "#q-live-yes", "#q-close", "#oq-others", "#q-muutto-yes", "#q-close",
      "#s-all", "#s-start",
    ],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Rivi", "2 Uusin", "3 Yhteinen"];
const axes = [
  "Rivi kertoo vain määrän: ”4 avointa kysymystä”. Muut keskustelut jäävät Sillä aikaa -riville. Pi:n pysäyttävä kysymys muuttaa rivin sanat ja värin; paneelin ollessa auki rivi on painettu ja sulkee sen.",
  "Kortti näyttää uusimman kysymyksen itsessään, kyllä/ei-kysymykseen Kyllä/Ei ja muihin Vastaa. Ei nyt panee ilmoituksen sivuun, kunnes tulee uusi kysymys. Paneelin näyttäessä kysymyksiä kortti väistyy.",
  "Yksi rivi kaikelle, mikä odottaa sinua: tämän keskustelun kysymykset ja muut keskustelut, Sillä aikaa -rivin paikalla. Kumpikin puoli avaa saman paneelin, jossa muiden keskustelujen kysymykset ovat omana ryhmänään.",
];

/* ---------- Fictional content ---------- */

type Convo = "kevat" | "laina" | "muutto";
const CONVOS: Convo[] = ["kevat", "laina", "muutto"];
const convoName: Record<Convo, string> = { kevat: "Kevätjulkaisu", laina: "Asuntolainan vertailu", muutto: "Muutto Tampereelle" };
const convoWs: Record<Convo, string> = { kevat: "Julkaisut", laina: "Talous", muutto: "Koti" };

type State = "open" | "sent" | "answered" | "aside";
type Q = {
  id: string;
  convo: Convo;
  source: "reply" | "worker" | "live";
  text: string;
  detail?: string;
  options?: string[];
  yesno?: boolean;
  sample?: string;
  state: State;
  time: string;
  outcome?: string;
};

const QS = (): Q[] => [
  { id: "teenko", convo: "kevat", source: "reply", text: "Teenkö saman muutoksen englanninkieliseen ohjeeseen?", yesno: true, state: "open", time: "10.09" },
  { id: "paiva", convo: "kevat", source: "reply", text: "Kumpi julkaisupäivä?", detail: "Torstaina tuki on paikalla koko päivän, tiistaina vain aamupäivän.", options: ["Ti 12.1.", "To 14.1."], sample: "Torstai käy.", state: "open", time: "10.09" },
  { id: "tilaajat", convo: "kevat", source: "reply", text: "Saako ilmoituksen lähettää Tilaajat-listalle?", detail: "412 vastaanottajaa. Lähetystä ei voi perua.", sample: "Näytä teksti ensin, lähetetään julkaisupäivänä.", state: "open", time: "10.09" },
  { id: "budjetti", convo: "kevat", source: "reply", text: "Paljonko käännöksiin saa käyttää?", sample: "Enintään 300 €.", state: "open", time: "10.09" },
  { id: "korko", convo: "laina", source: "reply", text: "Vertaanko vain kiinteää korkoa vai myös 12 kk euriboria?", options: ["vain kiinteä", "myös euribor"], state: "open", time: "eilen" },
  { id: "muutto", convo: "muutto", source: "reply", text: "Lähetänkö muuttoilmoituksen Postille jo nyt?", yesno: true, state: "open", time: "9.40" },
];
const WORKER: Q = {
  id: "termi", convo: "kevat", source: "worker",
  text: "Kirjoitetaanko ohjeeseen ”sivutyö” vai ”spinoff”?",
  detail: "Worker kaannos-tarkistus kysyy pääagentin kautta.",
  options: ["sivutyö", "spinoff"], sample: "spinoff, sana on jo käyttöliittymässä.", state: "open", time: "10.38",
};
const LIVE: Q = {
  id: "live", convo: "kevat", source: "live",
  text: "Saanko poistaa vanhan julkaisuhaaran release/2026-10?",
  detail: "Pi on pysähtynyt odottamaan vastausta.", yesno: true, state: "open", time: "10.41",
};
const closing: Record<string, string> = {
  paiva: "Julkaisu on torstaina 14.1. Kirjasin sen muutoslokiin.",
  tilaajat: "Näytän ilmoituksen tekstin ennen lähetystä ja lähetän sen julkaisupäivänä.",
  budjetti: "Käännöksiin enintään 300 €. Pyydän tarjouksen sen mukaan.",
  termi: "Ohjeeseen tulee ”spinoff”. Välitin vastauksen workerille kaannos-tarkistus.",
  korko: "Lasken molemmat, kiinteän koron ja 12 kk euriborin.",
  teenko: "Teen saman muutoksen englanninkieliseen ohjeeseen.",
  live: "Poistin haaran release/2026-10 ja jatkan julkaisun tarkistusta.",
  muutto: "Lähetin muuttoilmoituksen Postille.",
};

type Msg = { id: string; who: "you" | "pi"; time: string; text: string; quote?: string };
const MSGS = (): Record<Convo, Msg[]> => ({
  kevat: [
    { id: "k1", who: "you", time: "10.02", text: "Valmistele kevätjulkaisu: muutosloki, ohje ja ilmoitus tilaajille. Aja käännöstarkistus workerilla." },
    { id: "k2", who: "pi", time: "10.09", text: "Muutosloki ja ohjeen luonnos ovat valmiina, ja käännöstarkistus on käynnissä workerissa `kaannos-tarkistus`. Jatkaakseni tarvitsen sinulta neljä asiaa:\n\n1. Teenkö saman muutoksen englanninkieliseen ohjeeseen?\n2. Kumpi julkaisupäivä, ti 12.1. vai to 14.1.?\n3. Saako ilmoituksen lähettää Tilaajat-listalle (412 vastaanottajaa)?\n4. Paljonko käännöksiin saa käyttää?" },
    { id: "k3", who: "pi", time: "10.31", text: "Käännöstarkistus on noin puolivälissä. Kokosin muutoslokin näkymäksi, niin näet sen kokonaan." },
  ],
  laina: [
    { id: "l1", who: "you", time: "eilen", text: "Vertaile kolmen pankin tarjoukset 180 000 euron lainalle, 25 vuotta." },
    { id: "l2", who: "pi", time: "eilen", text: "Kokosin tarjoukset taulukkoon. Ennen kokonaiskustannuksia: vertaanko vain kiinteää korkoa vai myös 12 kk euriboria?" },
  ],
  muutto: [
    { id: "t1", who: "you", time: "9.31", text: "Tee muuttoon liittyvät ilmoitukset valmiiksi, muutto on 1.2." },
    { id: "t2", who: "pi", time: "9.40", text: "Täytin ilmoitukset Postille, sähköyhtiölle ja kotivakuutukseen. Lähetänkö muuttoilmoituksen Postille jo nyt?" },
  ],
});

const isOpen = (q: Q) => q.state === "open";
const kysymys = (n: number) => (n === 1 ? "kysymys" : "kysymystä");
const avoin = (n: number) => (n === 1 ? "avoin kysymys" : "avointa kysymystä");
const newestFirst = (a: Q, b: Q) => Number(b.source === "live") - Number(a.source === "live") || (b.time > a.time ? 1 : b.time < a.time ? -1 : 0);

/* ---------- World ---------- */

type PanelItem = "q" | "view";
type Panel = { item: PanelItem | null; back?: PanelItem; hidden: boolean; focus?: "others" };
type World = {
  qs: Q[];
  msgs: Record<Convo, Msg[]>;
  convo: Convo;
  panel: Panel;
  quoting?: string;
  draft: string;
  snoozed: string[]; // Uusin: the open questions the notice was set aside for
  done: boolean; // the last open question just closed
  seq: number;
};
const FRESH = (): World => ({ qs: QS(), msgs: MSGS(), convo: "kevat", panel: { item: null, hidden: false }, draft: "", snoozed: [], done: false, seq: 0 });
const narrow = () => matchMedia("(max-width: 760px)").matches;

/* ---------- The notice: three directions ---------- */

type NoticeProps = { v: number; w: World; set: (f: (w: World) => World) => void; act: Acts };

function showQuestions(w: World, focus?: "others"): World {
  const p = w.panel;
  const visible = !!p.item && !p.hidden;
  if (visible && p.item === "q" && !focus) return { ...w, panel: { item: null, back: undefined, hidden: false } };
  return { ...w, panel: { item: "q", back: p.item === "view" && !p.hidden ? "view" : p.item && p.item !== "q" ? p.item : p.back, hidden: false, focus } };
}

function Rivi({ w, set }: NoticeProps) {
  const here = w.qs.filter((q) => q.convo === w.convo);
  const open = here.filter(isOpen);
  const aside = here.filter((q) => q.state === "aside");
  const sent = here.filter((q) => q.state === "sent");
  const live = open.find((q) => q.source === "live");
  const shown = w.panel.item === "q" && !w.panel.hidden;
  const gone = !open.length && !aside.length && !sent.length;
  return (
    <div className="oq-wrap" data-gone={gone || undefined}>
      <div className="oq-inner">
        {gone ? null : (
          <button
            id="oq-bar"
            type="button"
            className="oq-line"
            data-tone={live ? "live" : open.length ? "open" : "quiet"}
            aria-pressed={shown}
            aria-label={shown ? "Sulje avoimet kysymykset" : "Näytä avoimet kysymykset oikealla"}
            onClick={() => set((x) => showQuestions(x))}
          >
            <span className="oq-glyph" aria-hidden="true">{live ? "!" : "?"}</span>
            <span className="oq-title">
              {live
                ? <>Pi odottaa vastaustasi<span className="oq-sub"> · {open.length} {avoin(open.length)}</span></>
                : open.length
                  ? `${open.length} ${avoin(open.length)}`
                  : sent.length
                    ? "Vastasit · Pi kirjaa vastausta"
                    : `${aside.length} sivussa`}
            </span>
            {open.length && !live && sent.length ? <span className="oq-det">{sent.length} vastattu, Pi kirjaa</span> : null}
            <span className="oq-go">{shown ? <>Sulje <Icon name="cross" /></> : <>Näytä <Icon name="forward" /></>}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function Uusin({ w, set, act }: NoticeProps) {
  const here = w.qs.filter((q) => q.convo === w.convo);
  const open = here.filter(isOpen).sort(newestFirst);
  const top = open[0];
  const snoozed = !!open.length && open.every((q) => w.snoozed.includes(q.id)) && top?.source !== "live";
  const shown = w.panel.item === "q" && !w.panel.hidden;
  if (w.done)
    return (
      <div className="oq-wrap">
        <div className="oq-inner">
          <p className="oq-done" role="status"><Icon name="check" /> Kaikki kysymykset vastattu · Pi jatkaa</p>
        </div>
      </div>
    );
  const gone = !top || shown;
  if (snoozed)
    return (
      <div className="oq-wrap">
        <div className="oq-inner oq-inner-end">
          <button id="oq-restore" type="button" className="oq-pill" onClick={() => set((x) => ({ ...x, snoozed: [] }))}>
            <span className="oq-glyph" aria-hidden="true">?</span> {open.length} sivussa
          </button>
        </div>
      </div>
    );
  return (
    <div className="oq-wrap" data-gone={gone || undefined}>
      <div className="oq-inner">
        {top && !shown ? (
          <section className="oq-card" data-tone={top.source === "live" ? "live" : "open"} aria-label="Avoin kysymys">
            <div className="oq-card-head">
              <span className="oq-glyph" aria-hidden="true">{top.source === "live" ? "!" : "?"}</span>
              <span className="oq-card-who">
                {top.source === "live" ? `Pi on pysähtynyt kysymään · ${top.time}` : top.source === "worker" ? `kaannos-tarkistus kysyy · ${top.time}` : `Pi kysyi ${top.time}`}
              </span>
              {open.length > 1 ? (
                <button id="oq-all" type="button" className="oq-link" onClick={() => set((x) => showQuestions(x))}>
                  Kaikki {open.length} <Icon name="forward" />
                </button>
              ) : (
                <button id="oq-all" type="button" className="oq-link" onClick={() => set((x) => showQuestions(x))}>
                  Avaa <Icon name="forward" />
                </button>
              )}
              {top.source !== "live" ? (
                <ControlButton id="oq-dismiss" size="row" variant="quiet" presentation="icon" aria-label="Ei nyt: piilota ilmoitus, kunnes tulee uusi kysymys" title="Ei nyt" onPress={() => set((x) => ({ ...x, snoozed: open.map((q) => q.id) }))}>
                  <Icon name="cross" />
                </ControlButton>
              ) : null}
            </div>
            <div className="oq-card-body">
              <p className="oq-card-q">{top.text}</p>
              <span className="oq-card-acts">
                {top.yesno ? (
                  <>
                    <button id="oqb-yes" type="button" className="oq-btn oq-btn-primary" onClick={() => act.yes(top, "Kyllä")}>Kyllä</button>
                    <button id="oqb-no" type="button" className="oq-btn" onClick={() => act.yes(top, "Ei")}>Ei</button>
                  </>
                ) : (
                  <button id="oqb-quote" type="button" className="oq-btn" aria-pressed={w.quoting === top.id} onClick={() => act.quote(top)}>
                    <Icon name="reply" /> Vastaa
                  </button>
                )}
              </span>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

function Yhteinen({ w, set }: NoticeProps) {
  const here = w.qs.filter((q) => q.convo === w.convo);
  const open = here.filter(isOpen);
  const aside = here.filter((q) => q.state === "aside");
  const live = open.find((q) => q.source === "live");
  const others = CONVOS.filter((c) => c !== w.convo && w.qs.some((q) => q.convo === c && isOpen(q)));
  const otherQs = w.qs.filter((q) => q.convo !== w.convo && isOpen(q)).length;
  const shown = w.panel.item === "q" && !w.panel.hidden;
  const hasHere = open.length || aside.length;
  if (!hasHere && !others.length) return <div className="oq-wrap" data-gone="" />;
  return (
    <div className="oq-wrap">
      <div className="oq-inner">
        <div className="oq-split" role="group" aria-label="Odottaa sinua">
          {hasHere ? (
            <button
              id="oq-here"
              type="button"
              className="oq-seg oq-seg-here"
              data-tone={live ? "live" : open.length ? "open" : "quiet"}
              aria-pressed={shown && w.panel.focus !== "others"}
              onClick={() => set((x) => showQuestions(x))}
            >
              <span className="oq-glyph" aria-hidden="true">{live ? "!" : "?"}</span>
              <span className="oq-title">
                {live ? "Pi odottaa · " : ""}
                {open.length ? `${open.length} ${kysymys(open.length)} tässä` : `${aside.length} sivussa`}
              </span>
            </button>
          ) : null}
          {others.length ? (
            <button
              id="oq-others"
              type="button"
              className="oq-seg oq-seg-others"
              aria-pressed={shown && w.panel.focus === "others"}
              onClick={() => set((x) => showQuestions(x, "others"))}
            >
              <span className="ah-next-ball" aria-hidden="true" />
              <span className="oq-title">{hasHere ? "" : "Sillä aikaa · "}{others.length} muuta odottaa</span>
              <span className="oq-det">{others.map((c) => convoName[c]).join(", ")} · {otherQs} {kysymys(otherQs)}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- The question panel (the same in every direction) ---------- */

type Acts = {
  yes: (q: Q, a: "Kyllä" | "Ei") => void;
  quote: (q: Q) => void;
  notNow: (q: Q) => void;
  restore: () => void;
  go: (c: Convo) => void;
};

function QCard({ q, act, away, quoting }: { q: Q; act: Acts; away?: boolean; quoting?: string }) {
  const p = `q-${q.id}`;
  return (
    <div className="oq-q" data-state={q.state} data-live={q.source === "live" || undefined}>
      <p className="oq-q-head">
        <span className="oq-glyph" aria-hidden="true">{q.state === "sent" ? "…" : q.source === "live" ? "!" : "?"}</span>
        {q.state === "sent"
          ? "Vastasit · Pi kirjaa"
          : q.source === "live"
            ? `Pysäyttää työn · Pi kysyy nyt ${q.time}`
            : q.source === "worker"
              ? `kaannos-tarkistus pääagentin kautta · ${q.time}`
              : `Pi kysyi ${q.time}`}
      </p>
      <p className="oq-q-text">{q.text}</p>
      {q.detail && isOpen(q) ? <p className="oq-q-detail">{q.detail}</p> : null}
      {q.options && isOpen(q) ? <p className="oq-q-detail">Vaihtoehdot: {q.options.map((o, i) => <span key={o}>{i ? " · " : ""}<b>{o}</b></span>)}</p> : null}
      {isOpen(q) ? (
        <div className="oq-q-acts">
          {q.yesno ? (
            <>
              <button id={`${p}-yes`} type="button" className="oq-btn oq-btn-primary" onClick={() => act.yes(q, "Kyllä")}>Kyllä</button>
              <button id={`${p}-no`} type="button" className="oq-btn" onClick={() => act.yes(q, "Ei")}>Ei</button>
            </>
          ) : null}
          {away ? (
            <button id={`${p}-go`} type="button" className="oq-btn" onClick={() => act.go(q.convo)}>Siirry</button>
          ) : (
            <button id={`${p}-quote`} type="button" className="oq-btn" aria-pressed={quoting === q.id} aria-label={`Vastaa viestillä: ${q.text}`} onClick={() => act.quote(q)}>
              <Icon name="reply" />{q.yesno ? null : " Vastaa"}
            </button>
          )}
          {q.source !== "live" && !away ? (
            <button id={`${p}-notnow`} type="button" className="oq-btn oq-btn-quiet" onClick={() => act.notNow(q)}>Ei nyt</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function QuestionPanel({ v, w, act, onClose }: { v: number; w: World; act: Acts; onClose: () => void }) {
  const here = w.qs.filter((q) => q.convo === w.convo);
  const open = here.filter(isOpen).sort(newestFirst);
  const sent = here.filter((q) => q.state === "sent");
  const aside = here.filter((q) => q.state === "aside");
  const done = here.filter((q) => q.state === "answered");
  const others = v === 3 ? w.qs.filter((q) => q.convo !== w.convo && isOpen(q)) : [];
  const othersRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (w.panel.focus === "others") othersRef.current?.scrollIntoView({ block: "start" });
  }, [w.panel.focus]);
  return (
    <section className="ah-view-pane oq-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel">
      <header className="ah-editor-header ah-offer-pane-head">
        <span className="oq-pane-mark" aria-hidden="true">?</span>
        <span className="ah-offer-pane-title">
          <h2 className="ah-view-title">Avoimet kysymykset</h2>
          <span className="ah-offer-facts">{convoName[w.convo]} · {open.length} auki{aside.length ? ` · ${aside.length} sivussa` : ""}</span>
        </span>
        <span className="ah-editor-controls">
          <ControlButton id="q-close" size="row" variant="quiet" aria-label="Sulje kysymykset" title="Sulje kysymykset" onPress={onClose}>
            <Icon name="cross" />
          </ControlButton>
        </span>
      </header>
      <div className="oq-pane-body">
        {[...open, ...sent].map((q) => <QCard key={q.id} q={q} act={act} quoting={w.quoting} />)}
        {!open.length && !sent.length ? <p className="oq-empty">Mikään ei odota sinua tässä keskustelussa.</p> : null}
        {aside.length ? (
          <p className="oq-aside">
            {aside.length} sivussa: {aside.map((q) => q.text).join(" · ")}
            <button id="restore" type="button" className="oq-link" onClick={act.restore}>Palauta</button>
          </p>
        ) : null}
        {done.length ? (
          <details className="oq-settled">
            <summary>Käsitellyt ({done.length})</summary>
            {done.map((q) => <p key={q.id}><Icon name="check" /> {q.text} <span>→ {q.outcome}</span></p>)}
          </details>
        ) : null}
        {others.length ? (
          <section ref={othersRef} className="oq-others" aria-label="Muissa keskusteluissa">
            <h3>Muissa keskusteluissa</h3>
            {CONVOS.filter((c) => others.some((q) => q.convo === c)).map((c) => (
              <div key={c} className="oq-other-group">
                <p className="oq-other-name"><span className="ah-next-ball" aria-hidden="true" /> {convoName[c]} <span>· {convoWs[c]}</span></p>
                {others.filter((q) => q.convo === c).map((q) => <QCard key={q.id} q={q} act={act} away />)}
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </section>
  );
}

function ViewMock() {
  return (
    <div className="oq-viewmock">
      <h3>Muutosloki · Kevät 2027</h3>
      <ul>
        <li><b>Uutta</b> Keskustelujen arkistointi ryhmittäin</li>
        <li><b>Uutta</b> Työtilan kuvakkeet</li>
        <li><b>Korjattu</b> Liitteen lataus katkesi yli 50 Mt:n tiedostoilla</li>
        <li><b>Korjattu</b> Hakutulokset näyttivät arkistoidut keskustelut kahteen kertaan</li>
        <li><b>Muutettu</b> Ilmoitusten oletuksena on nyt Vain kun minua tarvitaan</li>
      </ul>
    </div>
  );
}

/* ---------- Rail ---------- */

function Rail({ w }: { w: World }) {
  const status = useText(statusText);
  const row = (c: Convo): AgentNavModel => {
    const n = w.qs.filter((q) => q.convo === c && isOpen(q)).length;
    const live = w.qs.some((q) => q.convo === c && isOpen(q) && q.source === "live");
    return {
      agentId: c,
      href: `/c/${c}`,
      title: convoName[c],
      workspaceId: convoWs[c],
      workspaceName: convoWs[c],
      activity: n ? "waiting" : c === "kevat" ? "waiting_background" : "idle",
      activityLabel: n ? (live ? "Pi odottaa vastausta" : `${n} ${kysymys(n)}`) : "",
      controlLabel: "",
      detail: n ? `${convoWs[c]} · ${n} ${kysymys(n)}` : convoWs[c],
      question: n > 0,
      askKind: live ? "question" : undefined,
      changedAt: Date.now() - 4 * 60_000,
      selected: c === w.convo,
      spinoffCounts: c === "kevat" ? { working: 1, idle: 0 } : undefined,
    } as unknown as AgentNavModel;
  };
  const rows = CONVOS.map(row);
  const yours = rows.filter((r) => r.question);
  const running = rows.filter((r) => !r.question && r.agentId === "kevat");
  const quiet = rows.filter((r) => !r.question && r.agentId !== "kevat");
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="3"
      listState="ready"
      adaptive={{
        places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <NowSections yours={yours} running={running} quiet={quiet.length ? <QuietRows rows={quiet} /> : undefined} />
      }
    >
      {["Julkaisut", "Talous", "Koti"].map((n) => <WorkspaceNavRow key={n} name={n} href={`/workspaces/${n}`} />)}
    </WorkspaceRail>
  );
}
function QuietRows({ rows }: { rows: AgentNavModel[] }) {
  return <p className="oq-quiet">Hiljaiset: {rows.map((r) => r.title).join(", ")}</p>;
}

/** Rail rows are router links; the location picks the conversation. */
function RouteSync({ onConvo }: { onConvo: (c: Convo) => void }) {
  const loc = useLocation();
  const c = loc.pathname.split("/")[2] as Convo;
  useEffect(() => {
    if (CONVOS.includes(c)) onConvo(c);
  }, [c]);
  return null;
}

/* ---------- Worker strip (production BackgroundStrip) ---------- */

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const SPINOFFS = {
  data: {
    schema_version: 1 as const,
    parent_id: "kevat",
    availability: "available" as const,
    runs: [
      {
        run_id: "01m9abkaannos".padEnd(26, "0"),
        title: "kaannos-tarkistus",
        created_at: ago(22),
        state: "working",
        preserved: false,
        branch: "wt/kaannos-tarkistus",
        worktree: "/home/aino/src/julkaisut__worktrees/wt-kaannos-tarkistus",
        source_branch: "main",
        summary: "",
        harness: "pi",
      } as Spinoff,
    ],
    transcripts: [],
  },
  open: noop,
};
const NO_SPINOFFS = { data: { ...SPINOFFS.data, runs: [] }, open: noop };
const ASK: WorkerAsk = { phases: {}, target: "here", send: noop };

/* ---------- The page ---------- */

function Scene({ v }: { v: number }) {
  const [w, setW] = useState<World>(FRESH);
  const set = (f: (w: World) => World) => setW(f);
  const [width, setWidth] = useState(520);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: (w: World) => World) => timers.current.push(window.setTimeout(() => setW(f), ms));
  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setW(FRESH());
  };

  // The last open question of this conversation closed: Uusin says so
  // briefly before the card leaves.
  const waiting = (x: World) => x.qs.filter((q) => q.convo === x.convo && (isOpen(q) || q.state === "sent")).length;
  const settle = (before: World, x: World): World => {
    const left = waiting(x);
    const was = waiting(before);
    if (!left && was && v === 1) {
      later(2400, (y) => ({ ...y, done: false }));
      return { ...x, done: true };
    }
    return x;
  };
  const piSays = (convo: Convo, text: string): Msg => ({ id: `pi-${Math.random().toString(36).slice(2, 8)}`, who: "pi", time: "10.4" + (w.seq % 10), text });
  const close = (x: World, id: string, outcome: string): World => {
    const q = x.qs.find((y) => y.id === id)!;
    const qs = x.qs.map((y) => (y.id === id ? { ...y, state: "answered" as State, outcome } : y));
    return { ...x, qs, msgs: { ...x.msgs, [q.convo]: [...x.msgs[q.convo], piSays(q.convo, closing[id] ?? "Kirjasin vastauksen.")] } };
  };
  const act: Acts = {
    yes: (q, a) =>
      setW((x) => {
        const you: Msg = { id: `y-${q.id}`, who: "you", time: "10.4" + (x.seq % 10), text: `${a}.`, quote: q.text };
        const msgs = { ...x.msgs, [q.convo]: [...x.msgs[q.convo], you] };
        return settle(x, close({ ...x, msgs, seq: x.seq + 1 }, q.id, a === "Kyllä" ? "kyllä" : "ei"));
      }),
    quote: (q) =>
      setW((x) => ({
        ...x,
        quoting: x.quoting === q.id ? undefined : q.id,
        draft: x.quoting === q.id ? "" : (q.sample ?? ""),
        // The phone's panel is a sheet over the field: it steps aside so the
        // person can write, and the notice brings it back.
        panel: narrow() && x.panel.item ? { ...x.panel, hidden: true } : x.panel,
      })),
    notNow: (q) => setW((x) => ({ ...x, qs: x.qs.map((y) => (y.id === q.id ? { ...y, state: "aside" as State } : y)) })),
    restore: () => setW((x) => ({ ...x, qs: x.qs.map((y) => (y.convo === x.convo && y.state === "aside" ? { ...y, state: "open" as State } : y)) })),
    go: (c) => setW((x) => ({ ...x, convo: c, quoting: undefined, draft: "", snoozed: [] })),
  };
  const send = (text?: string) => {
    const body = (text ?? w.draft).trim();
    if (!body) return;
    const id = w.quoting;
    setW((x) => {
      const q = x.qs.find((y) => y.id === id);
      const you: Msg = { id: `y${x.seq}`, who: "you", time: "10.4" + (x.seq % 10), text: body, quote: q?.text };
      return {
        ...x,
        seq: x.seq + 1,
        draft: "",
        quoting: undefined,
        msgs: { ...x.msgs, [x.convo]: [...x.msgs[x.convo], you] },
        qs: x.qs.map((y) => (y.id === id ? { ...y, state: "sent" as State } : y)),
      };
    });
    // The agent closes the question it was answered; the host never does.
    if (id) later(900, (x) => settle(x, close(x, id, body.replace(/\.$/, ""))));
  };

  const s = {
    view: () => set((x) => ({ ...x, convo: "kevat", panel: { item: "view", back: x.panel.item === "q" ? "q" : x.panel.back, hidden: false } })),
    worker: () => set((x) => (x.qs.some((q) => q.id === "termi") ? x : { ...x, qs: [...x.qs, { ...WORKER }] })),
    live: () => set((x) => (x.qs.some((q) => q.id === "live") ? x : { ...x, qs: [...x.qs, { ...LIVE }] })),
    all: () =>
      setW((x) => {
        let y = x;
        for (const q of x.qs.filter((q) => q.convo === x.convo && (isOpen(q) || q.state === "aside" || q.state === "sent"))) y = close(y, q.id, q.yesno ? "kyllä" : (q.sample ?? "vastattu").replace(/\.$/, ""));
        return settle(x, { ...y, quoting: undefined, draft: "" });
      }),
  };

  const hereMsgs = w.msgs[w.convo];
  const items = hereMsgs.map((m) => ({
    id: m.id,
    kind: m.who === "you" ? "user" : "assistant",
    content:
      m.who === "you" ? (
        <UserMessage
          sourceText={m.text}
          time={m.time}
          onCopy={noop}
          quote={m.quote ? (
            <div className="ah-reply-sent">
              <span className="ah-reply-quote-head"><Icon name="reply" /><span>Agentin kysymys</span></span>
              <span className="ah-reply-body">{m.quote}</span>
            </div>
          ) : undefined}
        />
      ) : (
        <AssistantMessage time={m.time} streamState="complete" onCopy={noop}>
          <Markdown text={m.text} />
        </AssistantMessage>
      ),
  }));
  const quoted = w.qs.find((q) => q.id === w.quoting);
  const fieldQuote = quoted ? (
    <div className="ah-surface ah-reply-quote" data-testid="composer-quote" role="group" aria-label="Vastaat kysymykseen">
      <div className="ah-reply-quote-head">
        <Icon name="reply" />
        <span>Vastaat kysymykseen</span>
        <time>{quoted.time}</time>
        <span className="ah-reply-quote-tools">
          <ControlButton data-testid="quote-remove" aria-label="Poista lainaus" variant="quiet" size="row" presentation="messageIcon" onPress={() => set((x) => ({ ...x, quoting: undefined }))}>
            <Icon name="cross" />
          </ControlButton>
        </span>
      </div>
      <span className="ah-reply-body">{quoted.text}</span>
    </div>
  ) : undefined;

  const others = CONVOS.filter((c) => c !== w.convo && w.qs.some((q) => q.convo === c && isOpen(q)));
  const nextRows = others.map((c) => ({ agentId: c, href: `/c/${c}`, title: convoName[c] }) as unknown as AgentNavModel);
  const notice = v === 0 ? <Rivi v={v} w={w} set={set} act={act} /> : v === 1 ? <Uusin v={v} w={w} set={set} act={act} /> : <Yhteinen v={v} w={w} set={set} act={act} />;

  const p = w.panel;
  const open = !!p.item && !p.hidden;
  const closePanel = () => set((x) => ({ ...x, panel: { item: x.panel.back ?? null, back: undefined, hidden: false } }));
  const panel =
    p.item === "q" ? (
      <QuestionPanel v={v + 1} w={w} act={act} onClose={() => set((x) => ({ ...x, panel: { item: null, hidden: false } }))} />
    ) : p.item === "view" ? (
      <section className="ah-view-pane" aria-label="Näkymä: Muutosloki" data-testid="view-panel">
        <ViewHeader title="Muutosloki" facts="Näkymä · 2 sivua · 48 kt" expanded={false} onToggleExpanded={noop} onClose={() => set((x) => ({ ...x, panel: { item: null, hidden: false } }))} />
        <div className="ah-view-frame oq-frame"><ViewMock /></div>
        <p className="ah-view-note">Sisältö on erillään Habitatista eikä pääse verkkoon.</p>
      </section>
    ) : null;
  const live = w.qs.some((q) => q.convo === w.convo && isOpen(q) && q.source === "live");
  const backTitle = p.back === "q" ? "Avoimet kysymykset" : p.back === "view" ? "Muutosloki" : "";
  const resident = (
    <div className="ah-slot-navigation">
      <ControlButton size="row" variant="quiet" data-testid="slot-conversation" className="ah-slot-conversation" onPress={() => set((x) => ({ ...x, panel: { ...x.panel, hidden: true } }))}>
        <Icon name="back" /> Keskustelu{live && p.item !== "q" ? <span className="oq-slot-live"> · Pi odottaa</span> : null}
      </ControlButton>
      {p.back ? (
        <ControlButton size="row" variant="quiet" data-testid="slot-back" id="slot-back" onPress={closePanel}>
          <Icon name="back" /> <span>Takaisin: {backTitle}</span>
        </ControlButton>
      ) : null}
    </div>
  );
  const hereOpen = w.qs.filter((q) => q.convo === w.convo && isOpen(q)).length;

  return (
    <>
      <RouteSync onConvo={(c) => setW((x) => (x.convo === c ? x : { ...x, convo: c, quoting: undefined, draft: "", snoozed: [], panel: x.panel.item === "view" ? { item: null, hidden: false } : x.panel }))} />
      <div className="lab" role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
        <div className="lab-row">
          <button id="s-view" type="button" onClick={s.view} title="Avaa muutoslokin näkymän paneeliin, kuten viestin kortista">Avaa näkymä</button>
          <button id="s-worker" type="button" onClick={s.worker} title="Worker kysyy pääagentin kautta">Worker kysyy</button>
          <button id="s-live" type="button" onClick={s.live} title="Pi pysähtyy odottamaan vastausta">Pi pysähtyy kysymään</button>
          <button id="s-all" type="button" onClick={s.all} title="Pi kirjaa kaikki tämän keskustelun vastaukset">Kaikki vastattu</button>
          <button id="s-start" type="button" onClick={reset}>Alkuun</button>
          <span className="lab-sep" />
          <ThemeButtons />
        </div>
      </div>
      <div className="oq-app" data-v={v + 1}>
        <AppShell
          mobileTitle={convoName[w.convo]}
          rail={<Rail w={w} />}
          main={
            <ViewSplit open={open} expanded={false} width={width} min={360} max={760} panel={panel} residentBar={open ? resident : undefined} onResize={(n) => setWidth(n)} onReset={() => setWidth(520)} onShowConversation={noop}>
              <ConversationFrame>
                <AgentHeader
                  title={convoName[w.convo]}
                  activityLabel={live ? "Pi odottaa vastausta" : hereOpen ? `${hereOpen} ${kysymys(hereOpen)}` : ""}
                  activityKind="neutral"
                  activityAnimated={false}
                  controlLabel=""
                  workspaceLabel={convoWs[w.convo]}
                  workspaceHref={`/workspaces/${convoWs[w.convo]}`}
                  detailsExpanded={false}
                  onToggleDetails={noop}
                />
                <ConversationStream label={convoName[w.convo]}>
                  <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
                </ConversationStream>
                <div className="ah-composer-stack">
                  <div className="ah-composer-hold">
                    <Composer
                      value={w.draft}
                      onChange={(d) => set((x) => ({ ...x, draft: d }))}
                      activity="idle"
                      selectedWorkingMode="steer"
                      onModeChange={noop}
                      onSendNow={send}
                      onSteer={send}
                      onFollowUp={send}
                      fieldQuote={fieldQuote}
                      beforeField={
                        <>
                          <SpinoffContext.Provider value={w.convo === "kevat" ? SPINOFFS : NO_SPINOFFS}>
                            <BackgroundStrip agentIdle ask={ASK} />
                          </SpinoffContext.Provider>
                          {v !== 2 && !w.draft ? <NextWaitingRow waiting={nextRows} onStart={() => others[0] && act.go(others[0])} /> : null}
                          {notice}
                        </>
                      }
                    />
                  </div>
                </div>
              </ConversationFrame>
            </ViewSplit>
          }
        />
      </div>
    </>
  );
}

function ThemeButtons() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  return (
    <>
      {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
        <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
      ))}
    </>
  );
}

function App({ v }: { v: number }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current?.querySelector(".lab");
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <MemoryRouter initialEntries={["/c/kevat"]}>
      <StatusBellProvider items={[]}>
        <div ref={bar}>
          <ProcessProvider id="kevat" csrf="prototype" onLogin={noop} onStatusEvent={() => noop}>
            <Scene v={v} />
          </ProcessProvider>
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// Host stand-in: only what the production strip asks for.
const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path.endsWith("/processes"))
    return json({ schema_version: 1, owner_generation: "og-proto", availability: "available", unavailable_reason: null, processes: [], interrupted: [] });
  return new Response("", { status: 404 });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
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
void React;
