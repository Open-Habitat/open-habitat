import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import { AppShell, WorkspaceRail, AgentNavItem, AgentHeader } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { ServiceFailureRow } from "../../../../web/src/components/ServiceFailureRow";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Surface } from "../../../../web/src/components/Surface";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  allModels, order, connections, scenarios, scenario, standing, subStanding, closest, tone, allWins, winsFor, carryLine,
  type ConnId, type Model, type ScenarioId, type Standing, type Sub, type SubId,
} from "./quota";
import "./round.css";

export const title = "Kiintiö 2 · Kaikki tilaukset yhdessä näkymässä";
export const check = {
  ready: "#s-plenty",
  clicks: [
    ["[data-meter]", "[data-all]", "#back", "#s-fable", "#long", "[data-all-link]", "#back", "#s-five", "[data-testid=provider-limit] button", "#c-1", "#s-stale", "#refresh", "#back", "#c-4", "#s-extra", "[data-meter]", "[data-all]"],
    ["[data-meter]", "[data-row=codex]", "#s-fable", "#long", "[data-all-link]", "#s-five", "[data-testid=provider-limit] button", "#c-1", "[data-meter]", "#c-4", "#s-codex", "[data-meter]", "[data-row=codex]", "#s-stale", "[data-meter]"],
    ["[data-meter]", "[data-all]", "#sheet-close", "#s-fable", "#long", "[data-all-link]", "#sheet-close", "#s-five", "[data-testid=provider-limit] button", "#sheet-close", "#c-1", "[data-meter]", "[data-all]", "#c-4", "#s-codex", "#s-extra"],
  ],
};
const names = ["Sivu", "Paneeli", "Sivupalkki"];

const LONG =
  "Käy läpi koko verkkokaupan tilausprosessi: lue kassan ja maksun koodi, kirjoita puuttuvat testit, korjaa löytämäsi virheet ja tee lopuksi yhteenveto muutoksista. Tämä voi viedä pari tuntia.";

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const clock = (reset: string) => reset.replace("tänään ", "");

function Bar({ pct, label, carry }: { pct: number; label: string; carry?: boolean }) {
  // A full window that extra usage or credits carry is a cost, not a stop.
  const t = carry ? "near" : pct >= 100 ? "full" : pct >= 80 ? "near" : "ok";
  return (
    <span className="q-bar" data-tone={t} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span style={{ inlineSize: `${Math.min(pct, 100)}%` }} />
    </span>
  );
}
function Mark({ sub }: { sub: SubId }) {
  if (sub === "opencode") return <LetterMark mark="Go" tone={3} small />;
  const provider = ({ claude: "anthropic", codex: "openai", gemini: "google" } as const)[sub];
  return <span className="q-mark"><ProviderMark provider={provider} size={16} /></span>;
}

/** A subscription's state in a few words: words first, colour only as a second cue. */
function verdict(s: Standing) {
  switch (s.kind) {
    case "unknown":
      return "Ei tietoa etukäteen";
    case "full":
      return `Täynnä ${clock(s.win.reset)} asti`;
    case "carry":
      return `${cap(s.win.short)} täynnä · jatkuu ${s.win.id === "secondary" ? "krediiteillä" : "lisäkäytöllä"}`;
    default:
      return `${s.pct}\u00a0% · ${s.win.short}`;
  }
}

/* ---------- The first glance: which subscription is closest to a limit. ---------- */
function Glance({ subs }: { subs: Sub[] }) {
  const c = closest(subs);
  const unknown = subs.filter((s) => s.unknown);
  const stale = subs.filter((s) => s.stale);
  let head: ReactNode;
  let t = "ok";
  if (!c) head = "Yhdestäkään tilauksesta ei ole tietoa etukäteen.";
  else {
    t = tone(c.s);
    const s = c.s;
    head =
      s.kind === "full" ? (
        <><strong>{c.sub.name} on täynnä.</strong> {cap(s.win.phrase)} nollautuu {s.win.reset}.</>
      ) : s.kind === "carry" ? (
        <><strong>{c.sub.name}: {s.win.phrase} on täynnä.</strong> Työ jatkuu {c.sub.carry?.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}, jäljellä {s.left}. Uusiutuu {s.win.reset}.</>
      ) : s.kind === "near" ? (
        <><strong>Lähimpänä rajaa: {c.sub.name}, {s.win.short} {s.pct}{"\u00a0"}%.</strong> Uusiutuu {s.win.reset}.</>
      ) : s.kind === "ok" ? (
        <><strong>{subs.length > 1 ? "Kaikissa tilauksissa on tilaa." : "Tilaa on."}</strong> {subs.length > 1 ? `Lähimpänä: ${c.sub.name}, ${s.win.short} ${s.pct}\u00a0%, uusiutuu ${s.win.reset}.` : `Eniten käytetty: ${s.win.short} ${s.pct}\u00a0%, uusiutuu ${s.win.reset}.`}</>
      ) : null;
  }
  return (
    <div className="q-glance" data-tone={t} role="status">
      <p>{head}</p>
      {(unknown.length > 0 || stale.length > 0) && (
        <p className="q-meta">
          {stale.map((s) => <span key={s.id} data-stale><Icon name="clock" />{s.name}: {s.source.toLowerCase()}, uudempaa tietoa ei saatu.</span>)}
          {unknown.map((s) => <span key={s.id}>{s.name}: ei tietoa etukäteen.</span>)}
        </p>
      )}
    </div>
  );
}

function Windows({ sub, model }: { sub: Sub; model?: Model }) {
  if (sub.unknown)
    return (
      <p className="q-meta">
        Google kertoo rajasta vasta, kun se tulee vastaan. Silloin Habitat näyttää, milloin raja nollautuu.
        {sub.lastHit && <> {sub.lastHit}</>}
      </p>
    );
  const wins = model ? winsFor(model, sub) : allWins(sub);
  return (
    <ul className="q-wins">
      {wins.map((w) => (
        <li key={w.id}>
          <span className="q-wl">{w.label}</span>
          <Bar pct={w.pct} label={`${sub.name}: ${w.label}`} carry={w.pct >= 100 && subStanding(sub).kind === "carry"} />
          <span className="q-wp">{w.pct >= 100 ? "Täynnä" : `${w.pct}\u00a0%`}</span>
          <span className="q-wr">{w.pct >= 100 ? "Nollautuu" : "Uusiutuu"} {w.reset}</span>
        </li>
      ))}
    </ul>
  );
}
function Fresh({ sub, refresh }: { sub: Sub; refresh?: () => void }) {
  return (
    <p className="q-meta q-fresh" data-stale={sub.stale || undefined}>
      {sub.stale && <Icon name="clock" />}
      {sub.source}
      {sub.stale && ". Uudempaa tietoa ei saatu."}{" "}
      {refresh && sub.stale && <button type="button" id="refresh" className="q-link" onClick={refresh}>Päivitä</button>}
    </p>
  );
}
/** One subscription in full: freshness, every window, what carries a full window. */
function SubDetail({ sub, refresh, model }: { sub: Sub; refresh?: () => void; model?: Model }) {
  const carry = carryLine(sub);
  return (
    <>
      <Fresh sub={sub} refresh={refresh} />
      <Windows sub={sub} model={model} />
      {carry && <p className="q-meta">{carry}</p>}
    </>
  );
}
/** One subscription in one line: mark, name, its tightest window, verdict. */
function SubLine({ sub }: { sub: Sub }) {
  const s = subStanding(sub);
  const pct = s.kind === "ok" || s.kind === "near" ? s.pct : s.kind === "unknown" ? undefined : 100;
  return (
    <>
      <Mark sub={sub.id} />
      <span className="q-name">{sub.name}</span>
      {pct === undefined ? <span className="q-bar q-none" aria-hidden /> : <Bar pct={pct} label={`${sub.name}: ${verdict(s)}`} carry={s.kind === "carry"} />}
      <span className="q-verdict" data-tone={tone(s)}>
        {sub.stale && <Icon name="clock" />}
        {verdict(s)}
      </span>
    </>
  );
}

/* ---------- The meter beside the model chip (round 1's Mittari). ---------- */
function MeterFace({ s }: { s: Standing }) {
  const pct = s.kind === "ok" || s.kind === "near" ? s.pct : s.kind === "unknown" ? 0 : 100;
  const text =
    s.kind === "unknown" ? "Ei tietoa" : s.kind === "full" ? `Täynnä · ${clock(s.win.reset).replace("klo ", "")}` : s.kind === "carry" ? (s.win.id === "secondary" ? "Krediitit" : "Lisäkäyttö") : `${s.pct}\u00a0%`;
  const r = 6.5, c = 2 * Math.PI * r;
  const stale = (s.kind === "ok" || s.kind === "near") && s.stale;
  return (
    <span className="q-meter-face" data-tone={tone(s)} data-stale={stale || undefined}>
      <svg viewBox="0 0 16 16" aria-hidden width="16" height="16">
        <circle cx="8" cy="8" r={r} className="q-ring-bg" />
        {s.kind !== "unknown" && <circle cx="8" cy="8" r={r} className="q-ring" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 8 8)" />}
      </svg>
      <span>{text}</span>
      {stale && <Icon name="clock" />}
    </span>
  );
}

/* ---------- Popovers: one at a time, closed by an outside press or Escape. ---------- */
function Pop({ id, open, setOpen, trigger, label, children, wide }: {
  id: string; open: string | null; setOpen: (v: string | null) => void;
  trigger: ReactNode; label: string; children: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isOpen = open === id;
  useEffect(() => {
    if (!isOpen) return;
    const out = (e: PointerEvent) => { if (!e.composedPath().includes(ref.current!)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", out, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out, true); document.removeEventListener("keydown", esc); };
  }, [isOpen, setOpen]);
  return (
    <div className="q-pop-wrap" ref={ref}>
      <span onClickCapture={() => setOpen(isOpen ? null : id)} aria-expanded={isOpen}>{trigger}</span>
      {isOpen && (
        <div className={`md-pop md-pop-up q-pop${wide ? " q-wide" : ""}`} role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}

/* ---------- Direction 1: a page of its own in Settings › Tekoäly. ---------- */
function SettingsPage({ subs, unconnected, back, refreshed, refresh }: {
  subs: Sub[]; unconnected: Sub[]; back: () => void; refreshed: boolean; refresh: () => void;
}) {
  const shown = subs.map((s) => (refreshed && s.stale ? { ...s, source: "Päivitetty klo 12.00", stale: false } : s));
  return (
    <div className="q-settings">
      <section className="ah-account-settings s-page detail">
        <nav className="s-nav" inert>
          <h1>Asetukset</h1>
          {settingsSections.slice(0, 15).map((s) => (
            <span className="s-nav-i" key={s.id} aria-current={s.id === "tekoaly" ? "page" : undefined}><Icon name={s.icon} />{s.label}</span>
          ))}
        </nav>
        <div className="s-main" data-settings-page="tekoaly-kaytto">
          <button type="button" id="back" className="q-link q-back" onClick={back}>← Keskusteluun</button>
          <p className="q-crumb">Tekoäly ›</p>
          <h2>Tilausten käyttö</h2>
          <div className="s-stack">
            <Glance subs={shown} />
            <Surface pad="none" divided className="s-card">
              {shown.map((sub) => (
                <div key={sub.id} className="s-row q-card" data-sub={sub.id}>
                  <header><Mark sub={sub.id} /><strong>{sub.name}</strong></header>
                  <SubDetail sub={sub} refresh={refresh} />
                </div>
              ))}
            </Surface>
            {unconnected.length > 0 && (
              <p className="q-meta">
                Ei liitetty: {unconnected.map((s) => s.name).join(", ")}. Tilauksen voi liittää Tekoäly-sivulla, ja sen käyttö näkyy sen jälkeen tässä.
              </p>
            )}
            <p className="q-meta">Habitat hakee käytön palveluntarjoajilta omilla tunnuksillasi enintään 15 minuutin välein ja aina työn päätyttyä. Luvut ovat palveluntarjoajien omia.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------- Direction 2: the meter's panel holds every subscription. ---------- */
function AllPanel({ subs, model }: { subs: Sub[]; model: Model }) {
  const [openRow, setOpenRow] = useState<SubId | null>(null);
  const current = subs.find((s) => s.id === model.sub)!;
  const others = subs.filter((s) => s !== current);
  return (
    <div className="q-details">
      {subs.length > 1 && <Glance subs={subs} />}
      <section className="q-current">
        <header><Mark sub={current.id} /><strong>{current.name}</strong><span className="q-tag">Tämä malli</span></header>
        <SubDetail sub={current} model={model} />
      </section>
      {others.length > 0 && (
        <>
          <h4>Muut tilaukset</h4>
          <ul className="q-rows">
            {others.map((sub) => (
              <li key={sub.id}>
                <button type="button" className="q-line" data-row={sub.id} aria-expanded={openRow === sub.id} onClick={() => setOpenRow(openRow === sub.id ? null : sub.id)}>
                  <SubLine sub={sub} />
                  <Icon name={openRow === sub.id ? "up" : "down"} />
                </button>
                {openRow === sub.id && <div className="q-expand"><SubDetail sub={sub} /></div>}
              </li>
            ))}
          </ul>
        </>
      )}
      {subs.length === 1 && <p className="q-meta">Muita tilauksia ei ole liitetty. Liitä ne kohdassa Asetukset › Tekoäly.</p>}
    </div>
  );
}

/* ---------- Direction 3: a block in the rail, a sheet beside the conversation. ---------- */
function RailBlock({ subs, open }: { subs: Sub[]; open: () => void }) {
  return (
    <div className="q-rail" aria-label="Tilausten käyttö">
      <button type="button" className="q-rail-head" data-rail-open onClick={open}>
        <span>Tilaukset</span>
        <Icon name="forward" />
      </button>
      <ul>
        {subs.map((sub) => (
          <li key={sub.id}>
            <button type="button" className="q-line q-rail-line" data-rail-row={sub.id} onClick={open}>
              <SubLine sub={sub} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function Sheet({ subs, close }: { subs: Sub[]; close: () => void }) {
  return (
    <aside className="q-sheet" aria-label="Tilausten käyttö">
      <header>
        <h2>Tilausten käyttö</h2>
        <button type="button" id="sheet-close" className="q-icon-btn" aria-label="Sulje" onClick={close}><Icon name="cross" /></button>
      </header>
      <div className="q-sheet-body">
        <Glance subs={subs} />
        {subs.map((sub) => (
          <section key={sub.id} className="q-sheet-sub" data-sub={sub.id}>
            <header><Mark sub={sub.id} /><strong>{sub.name}</strong></header>
            <SubDetail sub={sub} />
          </section>
        ))}
        <p className="q-meta">{subs.length === 1 ? "Muita tilauksia ei ole liitetty. " : ""}Tilaukset liitetään kohdassa Asetukset › Tekoäly.</p>
      </div>
    </aside>
  );
}

/* ---------- The conversation shared by all directions. ---------- */
function App({ v }: { v: number }) {
  const [sc, setSc] = useState<ScenarioId>("plenty");
  const [conn, setConn] = useState<ConnId>("3");
  const [chosen, setChosen] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<"chat" | "settings">("chat");
  const [sheet, setSheet] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const data = scenario(sc);
  const ids = connections.find(([id]) => id === conn)![2] as readonly SubId[];
  const subs = order.filter((id) => ids.includes(id)).map((id) => data.subs[id]);
  const unconnected = order.filter((id) => !ids.includes(id)).map((id) => data.subs[id]);
  const models = allModels.filter((m) => ids.includes(m.sub));
  const model = models.find((m) => m.id === chosen) ?? models[0];
  const s = standing(model, data.subs);
  const long = draft.length > 120;
  const pick = (id: ScenarioId) => { setSc(id); setOpen(null); setRefreshed(false); setChosen(null); };

  /* Every route to the overview leads to the same place in each direction. */
  const showAll = () => {
    if (v === 0) { setOpen(null); setView("settings"); }
    else if (v === 1) setOpen("meter");
    else { setOpen(null); setSheet(true); }
  };

  const user = (id: string, text: string, time: string) => ({
    id, kind: "user",
    content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
  });
  const items = [
    user("u1", "Tee kassasivun virheilmoituksista selkeämmät ja lisää niille testit.", "11.02"),
    { id: "a1", kind: "assistant", content: (
      <AssistantMessage time="11.31" streamState="complete" onCopy={() => {}}>
        Virheilmoitukset kertovat nyt, mikä kenttä on väärin ja miten sen korjaa. Lisäsin yhdeksän testiä; kaikki menevät läpi.
      </AssistantMessage>
    ) },
    ...(data.hit ? [
      user("u2", "Hyvä. Tarkista vielä toimitusosoitteen lomake samalla tavalla.", "11.40"),
      { id: "n1", kind: "notice", content: (
        <div className="q-notice">
          <ServiceFailureRow
            data-testid="provider-limit"
            status="info"
            message="Käyttöraja täyttyi: Claude-tilaus"
            detail="Käyttöraja nollautuu: tänään klo 14.20"
            action={<ControlButton size="row" variant="secondary" onPress={showAll}>Kaikki tilaukset</ControlButton>}
          />
        </div>
      ) },
    ] : []),
    ...sent.map((t, i) => user(`s${i}`, t, "12.00")),
  ];

  const chip = (
    <span className="q-chip" data-chip>
      <ModelChip model={model.id} thinking="medium" models={models} />
    </span>
  );
  const choose = (m: Model) => { setChosen(m.id); setOpen(null); };
  const current = data.subs[model.sub];
  const meterPanel =
    v === 1 ? (
      <AllPanel key={conn + sc} subs={subs} model={model} />
    ) : (
      <div className="q-details">
        <header><Mark sub={current.id} /><strong>{current.name}</strong></header>
        <SubDetail sub={current} model={model} />
        <button type="button" className="q-link q-all" data-all onClick={showAll}>
          {subs.length > 1 ? `Kaikki tilaukset (${subs.length})` : "Tilausten käyttö"} ›
        </button>
      </div>
    );
  const modelControl = (
    <span className="q-controls">
      <Pop id="picker" open={open} setOpen={setOpen} trigger={chip} label="Malli">
        <div className="q-picker">
          {models.map((m) => (
            <button key={m.id} type="button" className="q-row" data-model={m.id} aria-pressed={m === model} onClick={() => choose(m)}>
              <Mark sub={m.sub} /><span className="q-name">{m.name}</span>
            </button>
          ))}
        </div>
      </Pop>
      <Pop id="meter" open={open} setOpen={setOpen} label="Tilausten käyttö" wide={v === 1}
        trigger={<button type="button" className="q-meter" data-meter aria-label={`Tilauksen käyttö: ${verdict(s)}`}><MeterFace s={s} /></button>}>
        {meterPanel}
      </Pop>
    </span>
  );

  /* The "riittääkö?" moment: a long draft with the chosen model short of room. */
  const alt = models.find((o) => o !== model && standing(o, data.subs).kind === "ok");
  const enough = (() => {
    switch (s.kind) {
      case "unknown":
        return `${model.short}: palveluntarjoaja ei kerro käyttöä etukäteen.`;
      case "full":
        return `${model.short} ei voi aloittaa: ${s.win.phrase} on täynnä ${s.win.reset} asti.`;
      case "carry":
        return `${cap(s.win.phrase)} on täynnä. Työ jatkuu ${current.carry?.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}, jäljellä ${s.left}.`;
      case "near":
        return `${model.short}: ${s.win.phrase} on ${s.pct}\u00a0% käytetty, uusiutuu ${s.win.reset}. Pitkä työ voi pysähtyä kesken.`;
      default:
        return s.stale ? `${model.short}: ${s.pct}\u00a0% käytetty klo 8.50. Uudempaa tietoa ei saatu.` : "";
    }
  })();
  const above =
    long && enough ? (
      <p className="q-above" data-tone={tone(s)} role="status">
        {enough}
        {alt && s.kind !== "unknown" && <button type="button" className="q-link" onClick={() => choose(alt)}>Vaihda: {alt.short}</button>}
        {subs.length > 1 && <button type="button" className="q-link" data-all-link onClick={showAll}>Kaikki tilaukset</button>}
      </p>
    ) : undefined;

  const send = (t = draft) => { if (t.trim()) setSent([...sent, t]); setDraft(""); };
  const conversation = (
    <ConversationFrame>
      <AgentHeader
        title="Kassasivun virheilmoitukset"
        workspaceLabel="verkkokauppa"
        workspaceHref="/"
        activityLabel="Odottaa"
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={() => {}}
        detailsFacts={[{ label: "Työtila", value: "verkkokauppa" }]}
      />
      <ConversationStream>
        <ConversationTimeline state="ready" items={items as never} onJumpToLatest={() => {}} />
      </ConversationStream>
      <div className="ah-composer-stack">
        <div className="ah-composer-hold">
          <Composer
            value={draft}
            onChange={setDraft}
            modelPicker={modelControl}
            beforeField={above}
            activity="idle"
            selectedWorkingMode="steer"
            onModeChange={() => {}}
            onSteer={send}
            onFollowUp={send}
            onSendNow={send}
          />
        </div>
      </div>
    </ConversationFrame>
  );

  const rail = (
    <WorkspaceRail
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/" }], search: { label: "Hae", keyHint: "/", onOpen: () => {} }, filter: false }}
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel="Yhdistetty"
      connectionTone="success"
      filterValue=""
      resultSummary="2 keskustelua"
      listState="ready"
      onToggle={() => {}}
      onFilter={() => {}}
      onRefresh={() => {}}
      sessionActions={v === 2 ? <RailBlock subs={subs} open={() => setSheet(true)} /> : undefined}
    >
      <AgentNavItem agentId="a" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Kassasivun virheilmoitukset" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" selected now={0} changedAt={0} />
      <AgentNavItem agentId="b" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Tuotekuvien pakkaus" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" now={0} changedAt={0} />
    </WorkspaceRail>
  );

  const main =
    v === 0 && view === "settings" ? (
      <SettingsPage subs={subs} unconnected={unconnected} back={() => setView("chat")} refreshed={refreshed} refresh={() => setRefreshed(true)} />
    ) : (
      <div className={`q-main${v === 2 && sheet ? " q-with-sheet" : ""}`}>
        {conversation}
        {v === 2 && sheet && <Sheet subs={subs} close={() => setSheet(false)} />}
      </div>
    );

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <div className="lab-row">
          <span className="lab-l">Tilaukset</span>
          {connections.map(([id, label]) => (
            <button key={id} id={`c-${id}`} type="button" aria-pressed={conn === id} onClick={() => { setConn(id); setOpen(null); setChosen(null); }}>{label}</button>
          ))}
          <span className="lab-sep" />
          <span className="lab-l">Tilanne</span>
          {scenarios.map(([id, label]) => (
            <button key={id} id={`s-${id}`} type="button" aria-pressed={sc === id} onClick={() => pick(id)}>{label}</button>
          ))}
          <span className="lab-sep" />
          <button id="long" type="button" onClick={() => setDraft(LONG)}>Kirjoita pitkä tehtävä</button>
        </div>
      </div>
      <AppShell mobileTitle="Kassasivun virheilmoitukset" navigationBadge={0} rail={rail} main={main} />
    </>
  );
}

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
const variants = names.map((_, v) => () => (
  <MemoryRouter key={++revision}><App v={v} /></MemoryRouter>
));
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
