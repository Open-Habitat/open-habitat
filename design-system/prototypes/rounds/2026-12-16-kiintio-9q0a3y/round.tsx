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
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  models, scenarios, scenario, standing, winsFor, extraLine, euros,
  type Model, type ScenarioId, type Standing, type Sub, type SubId, type Win,
} from "./quota";
import "./round.css";

export const title = "Kiintiö · Missä tilauksen käyttö näkyy?";
export const check = {
  ready: "#s-plenty",
  clicks: [
    ["#s-fable", "[data-chip]", "#s-five", "[data-chip]", "#s-unknown", "[data-chip]", "#long", "#s-extra-on", "[data-chip]"],
    ["#s-fable", "#long", "[data-meter]", "#s-stale", "[data-meter]", "#s-five", "[data-meter]", "#s-extra-out", "#s-unknown", "[data-meter]"],
    ["#s-fable", "#long", "[data-quota-link]", "#back", "#s-five", "[data-testid=provider-limit] button", "#s-stale", "#refresh", "#s-extra-out", "#back", "#s-extra-on"],
  ],
};
const names = ["Valitsin", "Mittari", "Asetukset"];

const LONG =
  "Käy läpi koko verkkokaupan tilausprosessi: lue kassan ja maksun koodi, kirjoita puuttuvat testit, korjaa löytämäsi virheet ja tee lopuksi yhteenveto muutoksista. Tämä voi viedä pari tuntia.";

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const byId = (id: string) => models.find((m) => m.id === id)!;
const tone = (s: Standing) =>
  s.kind === "full" ? "full" : s.kind === "near" || s.kind === "extra" ? "near" : s.kind === "unknown" ? "unknown" : "ok";

function Bar({ pct, label, extra }: { pct: number; label: string; extra?: boolean }) {
  // A full window that extra usage carries is a cost, not a stop.
  const t = extra ? "near" : pct >= 100 ? "full" : pct >= 80 ? "near" : "ok";
  return (
    <span className="q-bar" data-tone={t} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span style={{ inlineSize: `${Math.min(pct, 100)}%` }} />
    </span>
  );
}
function Mark({ sub }: { sub: SubId }) {
  const [mark, t] = ({ claude: ["C", 1], codex: ["O", 2], gemini: ["G", 3] } as const)[sub];
  return <LetterMark mark={mark} tone={t} small />;
}

/** The short verdict for one model: words first, colour only as a second cue. */
function verdict(s: Standing, m: Model) {
  switch (s.kind) {
    case "unknown":
      return "Ei tietoa etukäteen";
    case "full":
      return `Täynnä, ${s.win.reset.replace("tänään ", "")} asti`;
    case "extra":
      return `Lisäkäytöllä · ${euros(s.left)} jäljellä`;
    default:
      return `${s.pct} % käytetty${m.scoped && s.win.id === "weekly_scoped" ? " (Fable-raja)" : ""}`;
  }
}
/** One sentence for the moment before a long task. Habitat cannot know how
 * much a task will use, so it says what is left and when it renews, not a forecast. */
function enoughLine(m: Model, s: Standing, subs: Record<SubId, Sub>) {
  const alt = models.find((o) => o !== m && ["ok"].includes(standing(o, subs).kind));
  const altTxt = alt ? ` Mallilla ${alt.short} on tilaa.` : "";
  switch (s.kind) {
    case "unknown":
      return `${m.short}: Google ei kerro käyttöä etukäteen. Jos raja tulee vastaan, Habitat kertoo, milloin se nollautuu.`;
    case "full":
      return `${m.short} ei voi aloittaa: ${s.win.phrase} on täynnä ${s.win.reset} asti.${altTxt}`;
    case "extra":
      return `${cap(s.win.phrase)} on täynnä. Työ jatkuu lisäkäytöllä, jota on jäljellä ${euros(s.left)} tässä kuussa.`;
    case "near":
      return `${m.short}: ${s.win.phrase} on ${s.pct} % käytetty, uusiutuu ${s.win.reset}. Pitkä työ voi pysähtyä kesken.${altTxt}`;
    default:
      return s.stale
        ? `${m.short}: ${s.pct} % käytetty klo 8.50. Uudempaa tietoa ei saatu.`
        : `${m.short}: ${s.pct} % käytetty. Tilaa on.`;
  }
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

function Windows({ sub, model }: { sub: Sub; model?: Model }) {
  if (sub.unknown)
    return <p className="q-meta">Google kertoo rajasta vasta, kun se tulee vastaan. Silloin Habitat näyttää, milloin raja nollautuu.</p>;
  const wins = model ? winsFor(model, sub) : [...sub.windows, ...(sub.scoped ? [sub.scoped] : [])];
  return (
    <ul className="q-wins">
      {wins.map((w) => (
        <li key={w.id}>
          <span className="q-wl">{w.label}</span>
          <Bar pct={w.pct} label={w.label} />
          <span className="q-wp">{w.pct >= 100 ? "Täynnä" : `${w.pct} %`}</span>
          <span className="q-wr">{w.pct >= 100 ? "Nollautuu" : "Uusiutuu"} {w.reset}</span>
        </li>
      ))}
    </ul>
  );
}
function Fresh({ sub, refresh }: { sub: Sub; refresh?: () => void }) {
  return (
    <p className="q-meta" data-stale={sub.stale || undefined}>
      {sub.stale && <Icon name="clock" />}
      {sub.source}
      {sub.stale && ". Uudempaa tietoa ei saatu."}
      {refresh && !sub.unknown && sub.id === "claude" && (
        <button type="button" id="refresh" className="q-link" onClick={refresh}>Päivitä</button>
      )}
    </p>
  );
}

/* ---------- Direction 1: the quota lives in the model picker. ---------- */
function PickerList({ subs, model, choose, draft }: { subs: Record<SubId, Sub>; model: Model; choose: (m: Model) => void; draft: string }) {
  const s = standing(model, subs);
  return (
    <div className="q-picker">
      {draft.length > 120 && <p className="q-enough" data-tone={tone(s)}>{enoughLine(model, s, subs)} Habitat ei tiedä etukäteen, paljonko tehtävä kuluttaa.</p>}
      {(["claude", "codex", "gemini"] as SubId[]).map((id) => {
        const sub = subs[id];
        return (
          <section key={id} className="q-group">
            <header>
              <Mark sub={id} />
              <strong>{sub.name}</strong>
              <span className="q-meta" data-stale={sub.stale || undefined}>{sub.stale && <Icon name="clock" />}{sub.source}</span>
            </header>
            {!sub.unknown && (
              <p className="q-meta">
                {sub.windows.map((w) => `${w.short} ${w.pct >= 100 ? "täynnä" : `${w.pct} %`}`).join(" · ")} · viikko uusiutuu {sub.windows[1].reset}
              </p>
            )}
            {models.filter((m) => m.sub === id).map((m) => {
              const st = standing(m, subs);
              const pct = st.kind === "ok" || st.kind === "near" ? st.pct : st.kind === "full" || st.kind === "extra" ? 100 : undefined;
              return (
                <button key={m.id} type="button" className="q-row" data-model={m.id} aria-pressed={m === model} data-tone={tone(st)} onClick={() => choose(m)}>
                  <span className="q-name">{m.name}</span>
                  {pct !== undefined ? <Bar pct={pct} label={`${m.name} käyttö`} extra={st.kind === "extra"} /> : <span className="q-bar q-none" aria-hidden />}
                  <span className="q-verdict">{verdict(st, m)}</span>
                </button>
              );
            })}
            {sub.extra && (sub.extra.on || sub.windows.some((w) => w.pct >= 100)) && <p className="q-meta">{extraLine(sub.extra)}</p>}
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Direction 2: a meter beside the model, details on demand. ---------- */
function MeterFace({ s }: { s: Standing }) {
  const pct = s.kind === "ok" || s.kind === "near" ? s.pct : s.kind === "unknown" ? 0 : 100;
  const text =
    s.kind === "unknown" ? "Ei tietoa" : s.kind === "full" ? `Täynnä · ${s.win.reset.replace("tänään klo ", "")}` : s.kind === "extra" ? "Lisäkäyttö" : `${s.pct} %`;
  const r = 6.5, c = 2 * Math.PI * r;
  return (
    <span className="q-meter-face" data-tone={tone(s)} data-stale={(s.kind === "ok" || s.kind === "near") && s.stale ? true : undefined}>
      <svg viewBox="0 0 16 16" aria-hidden width="16" height="16">
        <circle cx="8" cy="8" r={r} className="q-ring-bg" />
        {s.kind !== "unknown" && <circle cx="8" cy="8" r={r} className="q-ring" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 8 8)" />}
      </svg>
      <span>{text}</span>
      {(s.kind === "ok" || s.kind === "near") && s.stale && <Icon name="clock" />}
    </span>
  );
}
function MeterDetails({ subs, model }: { subs: Record<SubId, Sub>; model: Model }) {
  const sub = subs[model.sub];
  return (
    <div className="q-details">
      <header><Mark sub={sub.id} /><strong>{sub.name}</strong></header>
      <Fresh sub={sub} />
      <Windows sub={sub} model={model} />
      {sub.extra && <p className="q-meta">{extraLine(sub.extra)}</p>}
      <h4>Muut tilaukset</h4>
      <ul className="q-others">
        {models.filter((m) => m.sub !== model.sub && !(m.sub === "claude" && m !== models[1])).filter((m, i, a) => a.findIndex((o) => o.sub === m.sub) === i).map((m) => {
          const st = standing(m, subs);
          return <li key={m.sub}><Mark sub={m.sub} /> {subs[m.sub].name}<span data-tone={tone(st)}>{st.kind === "ok" || st.kind === "near" ? `${st.pct} %` : verdict(st, m)}</span></li>;
        })}
      </ul>
    </div>
  );
}

/* ---------- Direction 3: Settings › Tekoäly carries the report. ---------- */
function SettingsPage({ subs, back, refreshed, refresh }: { subs: Record<SubId, Sub>; back: () => void; refreshed: boolean; refresh: () => void }) {
  return (
    <div className="q-settings">
      <section className="ah-account-settings s-page detail">
        <nav className="s-nav" inert>
          <h1>Asetukset</h1>
          {settingsSections.slice(0, 15).map((s) => (
            <span className="s-nav-i" key={s.id} aria-current={s.id === "tekoaly" ? "page" : undefined}><Icon name={s.icon} />{s.label}</span>
          ))}
        </nav>
        <div className="s-main" data-settings-page="tekoaly">
          <button type="button" id="back" className="q-link q-back" onClick={back}>← Keskusteluun</button>
          <h2>Tekoäly</h2>
          <div className="s-stack">
            <p className="s-intro">Mallit, joita agentit käyttävät, ja tilaukset tai avaimet, joilla ne saadaan.</p>
            <section>
              <h3 className="s-h3">Tilausten käyttö</h3>
              <Surface pad="none" divided className="s-card">
                {(["claude", "codex", "gemini"] as SubId[]).map((id) => {
                  const sub = refreshed && id === "claude" ? { ...subs.claude, source: "Päivitetty klo 12.00", stale: false } : subs[id];
                  return (
                    <div key={id} className="s-row q-card">
                      <header><Mark sub={id} /><strong>{sub.name}</strong></header>
                      <Fresh sub={sub} refresh={refresh} />
                      <Windows sub={sub} />
                      {sub.extra && <p className="q-meta">{extraLine(sub.extra)}</p>}
                      {id === "codex" && <p className="q-meta">ChatGPT kertoo käytön jokaisen vastauksen mukana, joten luku on yhtä tuore kuin viimeisin vastaus.</p>}
                    </div>
                  );
                })}
              </Surface>
              <p className="q-meta q-foot">Habitat hakee Clauden käytön tililtäsi tunnuksillasi enintään 15 minuutin välein. Luvut ovat palveluntarjoajan omia.</p>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------- The conversation shared by all directions. ---------- */
function App({ v }: { v: number }) {
  const [sc, setSc] = useState<ScenarioId>("plenty");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<"chat" | "settings">("chat");
  const [refreshed, setRefreshed] = useState(false);
  const data = scenario(sc);
  const subs = data.subs;
  const model = byId(chosen[sc] ?? data.model);
  const s = standing(model, subs);
  const long = draft.length > 120;
  const pick = (id: ScenarioId) => { setSc(id); setOpen(null); setRefreshed(false); };


  const user = (id: string, text: string, time: string) => ({
    id, kind: "user",
    content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
  });
  const limitNotice = data.hit && (
    <ServiceFailureRow
      data-testid="provider-limit"
      status="info"
      message="Käyttöraja täyttyi: Claude-tilaus"
      detail="Käyttöraja nollautuu: tänään klo 14.20"
      action={
        v === 0 ? (
          <ControlButton size="row" variant="secondary" onPress={() => setOpen("picker")}>Vaihda malli</ControlButton>
        ) : v === 1 ? (
          <ControlButton size="row" variant="secondary" onPress={() => setOpen("meter")}>Näytä kiintiö</ControlButton>
        ) : (
          <ControlButton size="row" variant="secondary" onPress={() => setView("settings")}>Kiintiöt</ControlButton>
        )
      }
    />
  );
  const items = [
    user("u1", "Tee kassasivun virheilmoituksista selkeämmät ja lisää niille testit.", "11.02"),
    { id: "a1", kind: "assistant", content: (
      <AssistantMessage time="11.31" streamState="complete" onCopy={() => {}}>
        Virheilmoitukset kertovat nyt, mikä kenttä on väärin ja miten sen korjaa. Lisäsin yhdeksän testiä; kaikki menevät läpi.
      </AssistantMessage>
    ) },
    ...(data.hit ? [
      user("u2", "Hyvä. Tarkista vielä toimitusosoitteen lomake samalla tavalla.", "11.40"),
      { id: "n1", kind: "notice", content: <div className="q-notice">{limitNotice}</div> },
    ] : []),
    ...sent.map((t, i) => user(`s${i}`, t, "12.00")),
  ];

  /* What each direction puts beside or above the composer. */
  const chip = (
    <span className="q-chip" data-chip>
      <ModelChip model={model.id} thinking="medium" models={models} />
      {v === 0 && (s.kind === "near" || s.kind === "full") && (
        <span className="q-badge" data-tone={tone(s)}>{s.kind === "full" ? "täynnä" : `${s.pct} %`}</span>
      )}
    </span>
  );
  const choose = (m: Model) => { setChosen({ ...chosen, [sc]: m.id }); setOpen(null); };
  const modelControl =
    v === 0 ? (
      <Pop id="picker" open={open} setOpen={setOpen} trigger={chip} label="Malli ja kiintiöt" wide>
        <PickerList subs={subs} model={model} choose={choose} draft={draft} />
      </Pop>
    ) : (
      <span className="q-controls">
        <Pop id="picker" open={open} setOpen={setOpen} trigger={chip} label="Malli">
          <div className="q-picker">
            {models.map((m) => (
              <button key={m.id} type="button" className="q-row q-plain" data-model={m.id} aria-pressed={m === model} onClick={() => choose(m)}>
                <Mark sub={m.sub} /><span className="q-name">{m.name}</span>
              </button>
            ))}
          </div>
        </Pop>
        {v === 1 && (
          <Pop id="meter" open={open} setOpen={setOpen} label="Tilauksen käyttö"
            trigger={<button type="button" className="q-meter" data-meter aria-label={`Tilauksen käyttö: ${verdict(s, model)}`}><MeterFace s={s} /></button>}>
            <MeterDetails subs={subs} model={model} />
          </Pop>
        )}
      </span>
    );
  const altFor = models.find((o) => o.sub !== "gemini" && o !== model && standing(o, subs).kind === "ok");
  const above =
    v === 1 && long && s.kind !== "ok" ? (
      <p className="q-above" data-tone={tone(s)} role="status">
        {enoughLine(model, s, subs)}
        {altFor && s.kind !== "unknown" && <button type="button" className="q-link" onClick={() => choose(altFor)}>Vaihda: {altFor.short}</button>}
      </p>
    ) : v === 2 && (s.kind === "near" || (s.kind === "full" && !data.hit) || s.kind === "extra") ? (
      <p className="q-above q-quiet" data-tone={tone(s)} role="status">
        {s.kind === "extra" ? `${cap(s.win.phrase)} on täynnä; työ jatkuu lisäkäytöllä.` : enoughLine(model, s, subs).split(" Pitkä")[0]}
        <button type="button" className="q-link" data-quota-link onClick={() => setView("settings")}>Kiintiöt</button>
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
    >
      <AgentNavItem agentId="a" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Kassasivun virheilmoitukset" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" selected now={0} changedAt={0} />
      <AgentNavItem agentId="b" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Tuotekuvien pakkaus" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" now={0} changedAt={0} />
    </WorkspaceRail>
  );

  const main = v === 2 && view === "settings"
    ? <SettingsPage subs={subs} back={() => setView("chat")} refreshed={refreshed} refresh={() => setRefreshed(true)} />
    : conversation;

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <span className="lab-l">Tilanne</span>
        <div className="lab-row">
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
