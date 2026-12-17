import { useState, type ReactNode } from "react";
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
import { SectionCard, SectionLead } from "../../../../web/src/components/ServerSection";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import { AccountIdentity } from "../../../../web/src/components/Account";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  models, order, connections, scenarios, scenario, winsFor, forModel, forSrc, tone, pace, carryLine, judge,
  type ConnId, type Model, type ScenarioId, type Standing, type Src, type SrcId, type Win,
} from "./quota";
import "./round.css";

export const title = "Käyttö 3 · Asetukset › Käyttö";
export const check = {
  ready: "#s-plenty",
  clicks: [
    ["#s-fable", "#s-stale", "#refresh", "#s-five", "#c-claude", "#s-extra", "#c-all", "#to-chat", "#hint-usage", "#s-five", "#to-chat", "[data-testid=provider-limit] button"],
    ["[data-model=claude-fable-5]", "#s-fable", "[data-model=gpt-6-astra]", "#s-five", "[data-model=claude-sonnet-5]", "#s-stale", "#refresh", "#c-claude", "#s-extra", "#c-all", "#to-chat", "#hint-usage"],
    ["#s-fable", "[data-src-open=claude]", "#s-stale", "#refresh", "#c-claude", "#s-five", "#c-all", "#s-extra", "#to-chat", "#hint-usage"],
  ],
};
const names = ["Tilaukset", "Mallit", "Tahti"];

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const pctText = (n: number) => `${n} %`;

/* ---------- Small shared pieces ---------- */

function Gauge() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 17a8 8 0 1 1 15 0" />
      <path d="M12 13.5 15.5 9" />
      <circle cx="12" cy="14" r="1.2" />
    </svg>
  );
}
function Bar({ pct, label, t, passed }: { pct: number; label: string; t?: string; passed?: number }) {
  const tn = t ?? (pct >= 100 ? "full" : pct >= 80 ? "near" : "ok");
  return (
    <span className="k-bar" data-tone={tn} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span className="k-fill" style={{ inlineSize: `${Math.min(pct, 100)}%` }} />
      {passed !== undefined && <span className="k-tick" style={{ insetInlineStart: `${passed}%` }} aria-hidden />}
    </span>
  );
}
function Mark({ id }: { id: SrcId }) {
  if (id === "opencode") return <LetterMark mark="Go" tone={3} small />;
  if (id === "openrouter-key") return <LetterMark mark="OR" tone={1} small />;
  const provider = ({ claude: "anthropic", "anthropic-key": "anthropic", codex: "openai", gemini: "google" } as const)[id];
  return <span className="k-mark"><ProviderMark provider={provider} size={16} /></span>;
}
/** Where the figure came from and when, with Päivitä only when it is old. */
function Fresh({ src, refresh, short }: { src: Src; refresh: () => void; short?: boolean }) {
  if (src.unknown) return <p className="k-meta">{src.route}.</p>;
  return (
    <p className="k-meta k-fresh" data-stale={src.stale || undefined}>
      {src.stale && <Icon name="clock" />}
      <span>{src.stale ? `Tieto ${src.fetched}, 3 tuntia vanha. Uudempaa ei saatu.` : `Haettu ${src.fetched}`}</span>
      {!short && <span className="k-route">· {src.route}</span>}
      {src.stale && <button type="button" id="refresh" className="k-link" onClick={refresh}>Päivitä</button>}
    </p>
  );
}
/** The model-facing sentence: "Fablen viikkokiintiöstä käytetty 30 %". */
function sentence(s: Standing): { main: string; sub?: string } {
  switch (s.kind) {
    case "unknown":
      return { main: "Ei tietoa etukäteen", sub: "Raja näkyy vasta, kun se tulee vastaan." };
    case "spend":
      return s.spend.limit
        ? { main: `Käytetty ${s.spend.used} / ${s.spend.limit}`, sub: "Maksetaan käytöstä." }
        : { main: `${s.spend.used} ${s.spend.period} Habitatin keskusteluissa`, sub: "Maksetaan käytöstä. Avaimen rajaa ei tiedetä." };
    case "full":
      return { main: `${cap(s.win.of.replace(/st[aä]$/, ""))} täynnä`, sub: `Aukeaa ${s.win.reset}.` };
    case "carry":
      return { main: `${cap(s.win.of.replace(/st[aä]$/, ""))} täynnä, jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}`, sub: `Jäljellä ${s.left}. Jakso aukeaa ${s.win.reset}.` };
    default:
      return { main: `${cap(s.win.of)} käytetty ${pctText(s.pct)}`, sub: `Uusiutuu ${s.win.reset}.` };
  }
}
/** The first glance shared by the Tilaukset and Tahti pages. */
function Glance({ srcs }: { srcs: Src[] }) {
  const known = srcs.filter((s) => !s.unknown && !s.spend).map((src) => ({ src, s: forSrc(src) }));
  const rank = (s: Standing) => (s.kind === "full" ? 300 : s.kind === "carry" ? 200 : s.kind === "ok" || s.kind === "near" ? s.pct : -1);
  const c = known.length ? known.reduce((a, b) => (rank(b.s) > rank(a.s) ? b : a)) : undefined;
  const stale = srcs.filter((s) => s.stale);
  let head: ReactNode = "Yhdestäkään tilauksesta ei ole tietoa etukäteen.";
  if (c) {
    const s = c.s;
    head =
      s.kind === "full" ? <><strong>{c.src.name} on täynnä.</strong> {cap(s.win.of.replace(/st[aä]$/, ""))} aukeaa {s.win.reset}.</> :
      s.kind === "carry" ? <><strong>{c.src.name}: {s.win.of.replace(/st[aä]$/, "")} täynnä.</strong> Työ jatkuu {s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}, jäljellä {s.left}.</> :
      s.kind === "near" ? <><strong>Lähimpänä rajaa: {c.src.name}.</strong> {cap(s.win.of)} käytetty {pctText(s.pct)}, uusiutuu {s.win.reset}.</> :
      s.kind === "ok" ? <><strong>{known.length > 1 ? "Kaikissa tilauksissa on tilaa." : "Tilaa on."}</strong> Eniten käytetty: {c.src.name}, {s.win.short} {pctText(s.pct)}.</> : null;
  }
  return (
    <div className="k-glance" data-tone={c ? tone(c.s) : "unknown"} role="status">
      <p>{head}</p>
      {stale.map((s) => <p key={s.id} className="k-meta" data-stale><Icon name="clock" />{s.name}: luku on klo 8.50:ltä, uudempaa ei saatu.</p>)}
    </div>
  );
}

/* ---------- Direction 1: one card per subscription and key ---------- */

function WinRow({ src, w }: { src: Src; w: Win }) {
  const carrying = w.pct >= 100 && forSrc(src).kind === "carry";
  return (
    <li>
      <span className="k-wl">{w.label}</span>
      <Bar pct={w.pct} label={`${src.name}: ${w.label}`} t={carrying ? "near" : undefined} />
      <span className="k-wp">{w.pct >= 100 ? "Täynnä" : pctText(w.pct)}</span>
      <span className="k-wr">{w.pct >= 100 ? "Aukeaa" : "Uusiutuu"} {w.reset}</span>
    </li>
  );
}
function SrcCard({ src, refresh }: { src: Src; refresh: () => void }) {
  const carry = carryLine(src);
  const uses = models.filter((m) => m.src === src.id).map((m) => m.short).join(", ");
  return (
    <section className="k-card" data-src={src.id}>
      <header>
        <Mark id={src.id} />
        <strong>{src.name}</strong>
        <span className="k-plan">{src.plan}</span>
        <span className="k-uses">{uses}</span>
      </header>
      {src.windows.length > 0 && <ul className="k-wins">{src.windows.map((w) => <WinRow key={w.id} src={src} w={w} />)}</ul>}
      {src.spend && (
        <div className="k-spend">
          {src.spend.pct !== undefined ? (
            <ul className="k-wins"><li>
              <span className="k-wl">Avaimen raja</span>
              <Bar pct={src.spend.pct} label={`${src.name}: avaimen raja`} />
              <span className="k-wp">{src.spend.used}</span>
              <span className="k-wr">raja {src.spend.limit}, ei uusiudu</span>
            </li></ul>
          ) : (
            <p className="k-big"><strong>{src.spend.used}</strong> {src.spend.period}</p>
          )}
          <p className="k-meta">{src.spend.basis === "provider" ? "OpenRouterin oma luku avaimelle." : "Habitatin laskema, ei Anthropicin luku."}</p>
        </div>
      )}
      {carry && <p className="k-meta">{carry}</p>}
      {src.gap && <p className="k-gap"><span>Ei tiedetä</span>{src.gap}</p>}
      {src.lastHit && <p className="k-meta">{src.lastHit}</p>}
      <Fresh src={src} refresh={refresh} />
    </section>
  );
}
function BySource({ srcs, refresh }: { srcs: Src[]; refresh: () => void }) {
  const subs = srcs.filter((s) => s.kind === "sub");
  const keys = srcs.filter((s) => s.kind === "key");
  return (
    <>
      <Glance srcs={srcs} />
      <h3 className="s-h3 k-group">Tilaukset</h3>
      <div className="k-cards">{subs.map((s) => <SrcCard key={s.id} src={s} refresh={refresh} />)}</div>
      {keys.length > 0 && (
        <>
          <h3 className="s-h3 k-group">API-avaimet</h3>
          <div className="k-cards">{keys.map((s) => <SrcCard key={s.id} src={s} refresh={refresh} />)}</div>
        </>
      )}
    </>
  );
}

/* ---------- Direction 2: one row per model, grouped by what it means now ---------- */

const groups = [
  ["ok", "Voit aloittaa", "Tilaa on. Pitkäkin työ mahtuu todennäköisesti."],
  ["near", "Lähellä rajaa", "Lyhyt työ onnistuu; pitkä voi pysähtyä kesken tai maksaa."],
  ["full", "Odottaa", "Ei voi aloittaa ennen kuin jakso aukeaa."],
  ["unknown", "Ei tietoa etukäteen", "Palveluntarjoaja ei kerro käyttöä."],
  ["spend", "Maksetaan käytöstä", "API-avain: ei kiintiötä, vaan lasku."],
] as const;
const group = (s: Standing) => (s.kind === "spend" ? "spend" : s.kind === "carry" ? "near" : tone(s));

function ModelRow({ m, srcs, open, toggle, refresh }: { m: Model; srcs: Record<SrcId, Src>; open: boolean; toggle: () => void; refresh: () => void }) {
  const src = srcs[m.src];
  const s = forModel(m, srcs);
  const say = sentence(s);
  const wins = winsFor(m, src);
  return (
    <li className="k-mrow" data-open={open || undefined}>
      <button type="button" className="k-mhead" data-model={m.id} aria-expanded={open} onClick={toggle}>
        <Mark id={m.src} />
        <span className="k-mname">{m.name}{m.dflt && <span className="k-tag">Oletus</span>}</span>
        <span className="k-msay" data-tone={tone(s)}>
          <strong>{src.stale && <Icon name="clock" />}{say.main}</strong>
          {say.sub && <span>{say.sub}</span>}
        </span>
        <span className="k-mfrom">{src.name} · {src.plan}</span>
        <Icon name={open ? "up" : "down"} />
      </button>
      {open && (
        <div className="k-mbody">
          {wins.length > 0 && (
            <>
              <p className="k-meta">{wins.length > 1 ? `${m.short} käyttää ${wins.length} rajaa; tiukin ratkaisee.` : `${m.short} käyttää yhtä rajaa.`}</p>
              <ul className="k-wins">{wins.map((w) => <WinRow key={w.id} src={src} w={w} />)}</ul>
            </>
          )}
          {carryLine(src) && <p className="k-meta">{carryLine(src)}</p>}
          {src.gap && <p className="k-gap"><span>Ei tiedetä</span>{src.gap}</p>}
          {src.lastHit && <p className="k-meta">{src.lastHit}</p>}
          <Fresh src={src} refresh={refresh} />
        </div>
      )}
    </li>
  );
}
function ByModel({ srcs, ids, refresh }: { srcs: Record<SrcId, Src>; ids: readonly SrcId[]; refresh: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = models.filter((m) => ids.includes(m.src));
  const by = (g: string) => shown.filter((m) => group(forModel(m, srcs)) === g);
  const best = by("ok")
    .map((m) => ({ m, s: forModel(m, srcs) }))
    .sort((a, b) => (a.s.kind === "ok" && b.s.kind === "ok" ? a.s.pct - b.s.pct : 0))[0];
  const dflt = shown.find((m) => m.dflt);
  const ds = dflt && forModel(dflt, srcs);
  return (
    <>
      <div className="k-glance" data-tone={ds ? tone(ds) : "ok"} role="status">
        <p>
          {dflt && ds && (
            <><strong>Oletusmalli {dflt.short}: {sentence(ds).main}.</strong>{" "}</>
          )}
          {best && best.m !== dflt && best.s.kind === "ok" && <>Eniten tilaa nyt: {best.m.short} ({best.s.win.short} {pctText(best.s.pct)}).</>}
        </p>
        {Object.values(srcs).filter((s) => s.stale && ids.includes(s.id)).map((s) => (
          <p key={s.id} className="k-meta" data-stale><Icon name="clock" />{s.name}-mallien luvut ovat klo 8.50:ltä.</p>
        ))}
      </div>
      {groups.map(([g, label, desc]) => {
        const ms = by(g);
        if (!ms.length) return null;
        return (
          <section key={g} className="k-mgroup" data-group={g}>
            <h3 className="s-h3 k-group">{label}<span>{desc}</span></h3>
            <ul className="k-mlist">
              {ms.map((m) => <ModelRow key={m.id} m={m} srcs={srcs} open={open === m.id} toggle={() => setOpen(open === m.id ? null : m.id)} refresh={refresh} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}

/* ---------- Direction 3: pace against the clock, and what opens next ---------- */

function PaceRow({ src, w }: { src: Src; w: Win }) {
  const p = pace(w);
  const carrying = w.pct >= 100 && forSrc(src).kind === "carry";
  const verdict =
    p.kind === "full" ? (carrying ? `Täynnä; työ jatkuu ${src.carry?.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}. Aukeaa ${w.reset}.` : `Täynnä. Aukeaa ${w.reset}.`) :
    p.kind === "ahead" ? `Tällä tahdilla täyttyy ${p.when}, ennen uusiutumista (${w.reset}).` :
    `Tahti riittää: käytetty ${pctText(w.pct)}, aikaa kulunut ${pctText(p.passedPct)}.`;
  const t = p.kind === "full" ? (carrying ? "near" : "full") : p.kind === "ahead" ? "near" : "ok";
  return (
    <li className="k-pace" data-tone={t}>
      <span className="k-wl">{w.label}</span>
      <Bar pct={w.pct} passed={p.passedPct} t={t} label={`${src.name}: ${w.label}, käytetty ${w.pct} %, aikaa kulunut ${p.passedPct} %`} />
      <span className="k-wp">{w.pct >= 100 ? "Täynnä" : pctText(w.pct)}</span>
      <span className="k-verdict">{verdict}</span>
    </li>
  );
}
function ByPace({ srcs, refresh }: { srcs: Src[]; refresh: () => void }) {
  const [open, setOpen] = useState<SrcId | null>(null);
  const timed = srcs.filter((s) => s.windows.length);
  const upcoming = timed
    .flatMap((src) => src.windows.filter((w) => w.left <= 100).map((w) => ({ src, w })))
    .sort((a, b) => a.w.left - b.w.left);
  const keys = srcs.filter((s) => s.kind === "key" || s.unknown);
  return (
    <>
      <Glance srcs={srcs} />
      <p className="k-legend">
        <span className="k-bar k-demo" aria-hidden><span className="k-fill" style={{ inlineSize: "40%" }} /><span className="k-tick" style={{ insetInlineStart: "55%" }} /></span>
        Palkki on käytetty osuus, pystyviiva kohta, jossa jakso nyt on. Kun palkki on viivan edellä, kiintiö loppuu ennen jakson loppua, jos käyttö jatkuu samaa tahtia.
      </p>
      <div className="k-pacecards">
        {timed.map((src) => {
          const worst = src.windows.map(pace).some((p) => p.kind !== "fits");
          return (
            <section key={src.id} className="k-card" data-src={src.id}>
              <header>
                <Mark id={src.id} />
                <strong>{src.name}</strong>
                <span className="k-plan">{src.plan}</span>
                <button type="button" className="k-link k-more" data-src-open={src.id} aria-expanded={open === src.id} onClick={() => setOpen(open === src.id ? null : src.id)}>
                  {open === src.id ? "Vähemmän" : "Lähde ja ehdot"}
                </button>
              </header>
              <ul className="k-wins">{src.windows.map((w) => <PaceRow key={w.id} src={src} w={w} />)}</ul>
              {open === src.id && (
                <div className="k-moreinfo">
                  {carryLine(src) && <p className="k-meta">{carryLine(src)}</p>}
                  <p className="k-meta">Tahti on suora viiva jakson alusta tähän hetkeen. Se ei ennusta yksittäistä työtä eikä tiedä, milloin teet töitä.</p>
                </div>
              )}
              <Fresh src={src} refresh={refresh} short={!worst && open !== src.id} />
            </section>
          );
        })}
      </div>
      <h3 className="s-h3 k-group">Seuraavaksi aukeaa</h3>
      <ol className="k-timeline">
        <li className="k-now"><span>nyt, to klo 12.00</span></li>
        {upcoming.map(({ src, w }) => (
          <li key={src.id + w.id} data-tone={w.pct >= 100 ? "full" : undefined}>
            <span className="k-when">{w.reset}</span>
            <span className="k-what"><Mark id={src.id} />{src.name}, {w.label.toLowerCase()} <span className="k-meta">{w.pct >= 100 ? "täynnä nyt" : `nyt ${pctText(w.pct)}`}</span></span>
          </li>
        ))}
      </ol>
      {keys.length > 0 && (
        <>
          <h3 className="s-h3 k-group">Ilman jaksoja</h3>
          <SectionCard>
            {keys.map((src) => {
              const s = judge(src, src.windows);
              const say = sentence(s);
              return (
                <div key={src.id} className="s-row k-flat" data-src={src.id}>
                  <div className="s-lbl"><strong><Mark id={src.id} /> {src.name} <span className="k-plan">{src.plan}</span></strong><span className="s-desc">{say.main}. {say.sub} {src.gap ?? ""} {src.lastHit ?? ""}</span></div>
                </div>
              );
            })}
          </SectionCard>
        </>
      )}
    </>
  );
}

/* ---------- Settings frame with the new Käyttö section ---------- */

const nav = (() => {
  const list: { id: string; label: string; icon?: Parameters<typeof Icon>[0]["name"] }[] = [];
  for (const s of settingsSections.filter((s) => !("admin" in s && s.admin))) {
    list.push({ id: s.id, label: s.label, icon: s.icon });
    if (s.id === "tekoaly") list.push({ id: "kaytto", label: "Käyttö" });
  }
  return list;
})();

function UsagePage({ v, srcs, all, ids, back, refresh }: {
  v: number; srcs: Src[]; all: Record<SrcId, Src>; ids: readonly SrcId[]; back: () => void; refresh: () => void;
}) {
  const unconnected = order.filter((id) => !ids.includes(id)).map((id) => all[id].name);
  return (
    <div className="k-settings">
      <section className="ah-account-settings s-page detail">
        <nav className="s-nav" aria-label="Asetusten osiot">
          <h1>Asetukset</h1>
          {nav.map((s) => (
            <span className="s-nav-i" key={s.id} aria-current={s.id === "kaytto" ? "page" : undefined} data-nav={s.id}>
              {s.icon ? <Icon name={s.icon} /> : <Gauge />}{s.label}
            </span>
          ))}
        </nav>
        <div className="s-main" data-settings-page="kaytto">
          <button type="button" id="back" className="k-link k-back" onClick={back}>← Keskusteluun</button>
          <h2>Käyttö</h2>
          <div className="s-stack">
            <SectionLead>
              {v === 0 && "Paljonko kustakin tilauksesta ja avaimesta on käytetty, milloin rajat uusiutuvat ja mistä luvut tulevat."}
              {v === 1 && "Mitä kullakin mallilla voi aloittaa nyt: tiukin raja, joka mallia koskee, ja milloin se aukeaa."}
              {v === 2 && "Riittääkö kiintiö jakson loppuun samalla tahdilla, ja milloin seuraava jakso aukeaa."}
            </SectionLead>
            {v === 0 && <BySource srcs={srcs} refresh={refresh} />}
            {v === 1 && <ByModel srcs={all} ids={ids} refresh={refresh} />}
            {v === 2 && <ByPace srcs={srcs} refresh={refresh} />}
            {unconnected.length > 0 && (
              <p className="k-meta">Ei liitetty: {unconnected.join(", ")}. Tilauksen tai avaimen voi liittää kohdassa Tekoäly, ja sen käyttö näkyy sen jälkeen tässä.</p>
            )}
            <details className="k-how">
              <summary>Miten luvut haetaan</summary>
              <p>Habitat kysyy käytön palveluntarjoajalta sinun omilla tunnuksillasi, kun tämä sivu on auki (enintään 15 minuutin välein) ja aina agentin työn päätyttyä. Luvut ovat palveluntarjoajan omia, paitsi kun toisin sanotaan. Tunnuksia ei lähetetä minnekään muualle.</p>
              <ul>
                <li>Claude: Agent SDK:n käyttöraportti (<code>usage_report</code>)</li>
                <li>ChatGPT: Codexin app-server (<code>account/rateLimits/read</code>)</li>
                <li>OpenCode Go: <code>/inference/go/v1/usage</code></li>
                <li>OpenRouter: <code>/api/v1/key</code></li>
                <li>Anthropic-avain: Habitatin omista keskusteluista laskettu</li>
                <li>Google AI Ultra: ei reittiä</li>
              </ul>
            </details>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------- The account menu with Käyttö between Asetukset and ylläpito ---------- */

function AccountMenu({ go }: { go: (to: "settings" | "usage") => void }) {
  const profile = { name: "Aino Virtanen", email: "", avatar_url: "" };
  return (
    <div className="ah-account-shelf" data-account-controls>
      <Menu
        label="Tilivalikko"
        triggerLabel="Aino, Tilivalikko"
        triggerPresentation="account"
        trigger={<span className="ah-account-trigger"><AccountIdentity profile={profile} compact /></span>}
        heading={<AccountIdentity profile={profile} />}
        popoverClassName="ah-account-menu"
        placement="top start"
        items={[
          { id: "settings", label: "Asetukset", icon: <Icon name="gear" />, section: "Sivut" },
          { id: "usage", label: "Käyttö", icon: <Gauge />, section: "Sivut" },
          { id: "administration", label: "Palvelimen ylläpito", icon: <Icon name="server" />, section: "Sivut" },
          { id: "feedback", label: "Palaute Habitatista…", icon: <Icon name="message" />, section: "Apua" },
          { id: "logout", label: "Kirjaudu ulos…", icon: <Icon name="logout" />, danger: true, section: "Loppu" },
        ]}
        onAction={(id) => { if (id === "usage") go("usage"); }}
      />
    </div>
  );
}

/* ---------- Frame: lab bar, rail, conversation or the page ---------- */

const chipModels = models.map((m) => ({
  provider: ({ claude: "claude-bridge", codex: "openai-codex", gemini: "google-ai-ultra", opencode: "opencode-go", "anthropic-key": "anthropic", "openrouter-key": "openrouter" } as const)[m.src],
  id: m.id, name: m.name, thinking_levels: ["off", "low", "medium", "high"],
}));

function App({ v }: { v: number }) {
  const [sc, setSc] = useState<ScenarioId>("plenty");
  const [conn, setConn] = useState<ConnId>("all");
  const [view, setView] = useState<"chat" | "usage">("usage");
  const [refreshed, setRefreshed] = useState(false);
  const [draft, setDraft] = useState("");
  const data = scenario(sc);
  const ids = connections.find(([id]) => id === conn)![2] as readonly SrcId[];
  const all: Record<SrcId, Src> = Object.fromEntries(
    Object.entries(data.srcs).map(([k, s]) => [k, refreshed && s.stale ? { ...s, stale: false, fetched: "klo 12.00" } : s]),
  ) as Record<SrcId, Src>;
  const srcs = order.filter((id) => ids.includes(id)).map((id) => all[id]);
  const model = models[0];
  const s = forModel(model, all);
  const pick = (id: ScenarioId) => { setSc(id); setRefreshed(false); };
  const toUsage = () => setView("usage");

  const user = (id: string, text: string, time: string) => ({
    id, kind: "user", content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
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
        <div className="k-notice">
          <ServiceFailureRow data-testid="provider-limit" status="info" message="Käyttöraja täyttyi: Claude-tilaus" detail="Käyttöraja nollautuu: tänään klo 14.20"
            action={<ControlButton size="row" variant="secondary" onPress={toUsage}>Näytä käyttö</ControlButton>} />
        </div>
      ) },
    ] : []),
  ];
  // The only hint outside the page: one line above the field when the
  // chosen model is near or at a limit, linking to Käyttö.
  const hint =
    s.kind === "near" || s.kind === "full" || s.kind === "carry" ? (
      <p className="k-hint" data-tone={tone(s)} role="status">
        <span>{model.short}: {sentence(s).main}. {sentence(s).sub}</span>
        <button type="button" id="hint-usage" className="k-link" onClick={toUsage}>Käyttö ›</button>
      </p>
    ) : undefined;

  const conversation = (
    <ConversationFrame>
      <AgentHeader title="Kassasivun virheilmoitukset" workspaceLabel="verkkokauppa" workspaceHref="/" activityLabel="Odottaa" controlLabel=""
        detailsExpanded={false} onToggleDetails={() => {}} detailsFacts={[{ label: "Työtila", value: "verkkokauppa" }]} />
      <ConversationStream>
        <ConversationTimeline state="ready" items={items as never} onJumpToLatest={() => {}} />
      </ConversationStream>
      <div className="ah-composer-stack">
        <div className="ah-composer-hold">
          <Composer value={draft} onChange={setDraft} modelPicker={<ModelChip model={model.id} thinking="medium" models={chipModels as never} />}
            beforeField={hint} activity="idle" selectedWorkingMode="steer" onModeChange={() => {}}
            onSteer={() => setDraft("")} onFollowUp={() => setDraft("")} onSendNow={() => setDraft("")} />
        </div>
      </div>
    </ConversationFrame>
  );
  const rail = (
    <WorkspaceRail
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/" }], search: { label: "Hae", keyHint: "/", onOpen: () => {} }, filter: false }}
      collapsed={false} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="2 keskustelua"
      listState="ready" onToggle={() => {}} onFilter={() => {}} onRefresh={() => {}}
      sessionActions={<AccountMenu go={(to) => to === "usage" && toUsage()} />}
    >
      <AgentNavItem agentId="a" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Kassasivun virheilmoitukset" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" selected={view === "chat"} now={0} changedAt={0} />
      <AgentNavItem agentId="b" workspaceId="shop" workspaceName="verkkokauppa" href="/" title="Tuotekuvien pakkaus" activity="waiting" activityLabel="Odottaa" controlLabel="" detail="verkkokauppa" now={0} changedAt={0} />
    </WorkspaceRail>
  );
  const main = view === "usage"
    ? <UsagePage v={v} srcs={srcs} all={all} ids={ids} back={() => setView("chat")} refresh={() => setRefreshed(true)} />
    : <div className="k-main">{conversation}</div>;

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <div className="lab-row">
          <span className="lab-l">Näkymä</span>
          <button id="to-usage" type="button" aria-pressed={view === "usage"} onClick={toUsage}>Käyttö</button>
          <button id="to-chat" type="button" aria-pressed={view === "chat"} onClick={() => setView("chat")}>Keskustelu</button>
          <span className="lab-sep" />
          <span className="lab-l">Liitetty</span>
          {connections.map(([id, label]) => (
            <button key={id} id={`c-${id}`} type="button" aria-pressed={conn === id} onClick={() => setConn(id)}>{label}</button>
          ))}
          <span className="lab-sep" />
          <span className="lab-l">Tilanne</span>
          {scenarios.map(([id, label]) => (
            <button key={id} id={`s-${id}`} type="button" aria-pressed={sc === id} onClick={() => pick(id)}>{label}</button>
          ))}
        </div>
      </div>
      <AppShell mobileTitle={view === "usage" ? "Käyttö" : "Kassasivun virheilmoitukset"} navigationBadge={0} rail={rail} main={main} />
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
