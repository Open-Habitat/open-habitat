import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter, useNavigate } from "react-router";
import { Button as AriaButton, RootMenuTriggerStateContext, Tooltip, TooltipTrigger } from "react-aria-components";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import { AppShell, WorkspaceRail, WorkspaceNavRow, NowSections, AgentHeader, type AgentNavModel } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { ServiceFailureRow } from "../../../../web/src/components/ServiceFailureRow";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { SectionLead } from "../../../../web/src/components/ServerSection";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import { AccountIdentity } from "../../../../web/src/components/Account";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { accountText } from "../../../../web/src/text/account";
import { attentionSoundText } from "../../../../web/src/text/attentionSound";
import "../../../../web/src/components/AccountSheet.css";
import {
  models, order, scenarios, scenario, forModel, forSrc, tone, carryLine,
  type ScenarioId, type Standing, type Src, type SrcId, type Win,
} from "./quota";
import "./round.css";

export const title = "Käyttö 5 · Renkaat tilivalikossa";
export const check = {
  ready: "#s-plenty",
  clicks: [
    ["#s-fable", "#drawer", "[data-testid=account-menu-trigger]", "[data-ring=claude]", "#to-chat", "#mark-on", "#s-five", "#drawer", "[data-testid=account-menu-trigger]", "[data-ring=claude]", "#to-chat", "#s-signedout", "#drawer", "[data-testid=account-menu-trigger]", "[data-ring=codex]", "#relogin", "#to-chat", "#narrow", "#s-stale", "#drawer", "[data-testid=account-menu-trigger]", "[data-ring=claude]", "#refresh", "#to-chat", "#wide"],
    ["#s-five", "#mark-on", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-stale", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#refresh", "#to-chat", "#narrow", "#s-signedout", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#relogin", "#to-chat", "#wide"],
    ["#s-fable", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=q-claude]", "[data-menu-toggle=gemini]", "#to-chat", "#s-five", "#mark-on", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=q-claude]", "#to-chat", "#narrow", "#s-signedout", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=q-codex]", "#relogin", "#to-chat", "#s-stale", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=q-claude]", "#refresh", "#to-chat", "#wide"],
  ],
};
const names = ["Ylhäällä", "Kohdassa", "Riveinä"];
type Mode = "nested" | "tight" | "split";
const modes: Mode[] = ["nested", "tight", "split"];
const placements = ["row", "item", "lines"] as const;

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const pctText = (n: number) => `${n} %`;
const toneOf = (pct: number) => (pct >= 100 ? "full" : pct >= 80 ? "near" : "ok");

/* ---------- Which windows a ring shows ---------- */

/** The short (5-hour) window and the tightest long one (week, per-model week, month). */
function pair(src: Src): { short?: Win; long?: Win } {
  const short = src.windows.find((w) => w.len <= 24);
  const longs = src.windows.filter((w) => w.len > 24);
  const long = longs.length ? longs.reduce((a, b) => (b.pct > a.pct ? b : a)) : undefined;
  return { short, long };
}
const tightest = (src: Src) => (src.windows.length ? src.windows.reduce((a, b) => (b.pct > a.pct ? b : a)) : undefined);

/* ---------- The ring ---------- */

function Logo({ id, size }: { id: SrcId; size: number }) {
  if (id === "opencode") return <span className="r-letter" style={{ fontSize: Math.round(size * 0.62) }}>Go</span>;
  const provider = ({ claude: "anthropic", "anthropic-key": "anthropic", codex: "openai", gemini: "google" } as Record<string, "anthropic" | "openai" | "google">)[id];
  return <ProviderMark provider={provider} size={size} />;
}
function Mark({ id }: { id: SrcId }) {
  if (id === "opencode") return <LetterMark mark="Go" tone={3} small />;
  if (id === "openrouter-key") return <LetterMark mark="OR" tone={1} small />;
  return <span className="k-mark"><Logo id={id} size={16} /></span>;
}

/** A full circle from twelve o'clock, clockwise, filled to pct. */
function Arc({ r, c, pct, w, t }: { r: number; c: number; pct: number; w: number; t: string }) {
  return (
    <>
      <circle className="r-track" cx={c} cy={c} r={r} strokeWidth={w} />
      {pct > 0 && (
        <circle className="r-arc" data-tone={t} cx={c} cy={c} r={r} strokeWidth={w} pathLength={100}
          strokeDasharray={`${Math.min(pct, 100)} 100`} transform={`rotate(-90 ${c} ${c})`} />
      )}
    </>
  );
}
/** One half of the circle, filling from six o'clock upwards. */
function Half({ r, c, pct, w, side }: { r: number; c: number; pct: number; w: number; side: "left" | "right" }) {
  const gap = 0.16; // radians kept clear at top and bottom so the halves read as two
  const a0 = Math.PI / 2 + (side === "left" ? gap : -gap);
  const a1 = -Math.PI / 2 + (side === "left" ? -gap : gap);
  const pt = (a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  // In SVG's y-down space, left goes clockwise (sweep 1) from the bottom.
  const d = side === "left" ? `M ${pt(a0)} A ${r} ${r} 0 0 1 ${pt(a1 + 2 * Math.PI)}` : `M ${pt(a0)} A ${r} ${r} 0 0 0 ${pt(a1)}`;
  return (
    <>
      <path className="r-track" d={d} strokeWidth={w} />
      {pct > 0 && <path className="r-arc" data-tone={toneOf(pct)} d={d} strokeWidth={w} pathLength={100} strokeDasharray={`${Math.min(pct, 100)} 100`} />}
    </>
  );
}

function Ring({ src, mode, size, bare }: { src: Src; mode: Mode; size: number; bare?: boolean }) {
  const c = size / 2;
  const s = forSrc(src);
  const w = Math.max(2.5, Math.round(size / 10));
  const blank = src.unknown || src.signedOut || !src.windows.length;
  let arcs: ReactNode = <circle className="r-track" data-dashed cx={c} cy={c} r={c - w / 2} strokeWidth={w} />;
  if (!blank) {
    if (mode === "nested") {
      const { short, long } = pair(src);
      const r1 = c - w / 2;
      const r2 = r1 - w - 1;
      arcs = (
        <>
          {long && <Arc r={r1} c={c} pct={long.pct} w={w} t={toneOf(long.pct)} />}
          {short && <Arc r={long ? r2 : r1} c={c} pct={short.pct} w={w} t={toneOf(short.pct)} />}
        </>
      );
    } else if (mode === "tight") {
      const t = tightest(src)!;
      arcs = <Arc r={c - w / 2} c={c} pct={t.pct} w={w + 0.5} t={s.kind === "carry" ? "near" : toneOf(t.pct)} />;
    } else {
      const { short, long } = pair(src);
      arcs = (
        <>
          <Half r={c - w / 2} c={c} pct={short?.pct ?? 0} w={w} side="left" />
          <Half r={c - w / 2} c={c} pct={long?.pct ?? 0} w={w} side="right" />
        </>
      );
    }
  }
  const inner = mode === "nested" ? size - 4 * w - 3 : size - 2 * w - 4;
  const badge = src.signedOut ? "out" : src.stale ? "stale" : src.unknown ? "unknown" : s.kind === "carry" ? "carry" : undefined;
  return (
    <span className="r-ring" data-state={badge} style={{ inlineSize: size, blockSize: size }}>
      <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>{arcs}</svg>
      <span className="r-logo"><Logo id={src.id} size={Math.max(10, Math.round(inner * (mode === "nested" ? 0.9 : 0.72)))} /></span>
      {badge && !bare && (
        <span className="r-badge" data-badge={badge} aria-hidden>
          {badge === "out" ? "!" : badge === "unknown" ? "?" : badge === "carry" ? "+" : <Icon name="clock" />}
        </span>
      )}
    </span>
  );
}

/* ---------- What a ring says: label, tooltip, short line ---------- */

function says(src: Src): string {
  const s = forSrc(src);
  if (src.signedOut) return `${src.name}: kirjautuminen vanhentunut`;
  if (src.unknown) return `${src.name}: käyttöä ei tiedetä etukäteen`;
  const parts = src.windows.map((w) => `${w.label.toLowerCase()} ${w.pct >= 100 ? `täynnä, aukeaa ${w.reset}` : pctText(w.pct)}`);
  const carry = s.kind === "carry" ? `, jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}` : "";
  return `${src.name}: ${parts.join(", ")}${carry}${src.stale ? `. Tieto ${src.fetched}, vanha` : ""}`;
}
/** One line for the section rows (direction 3). */
function line(src: Src): { text: string; t: string } {
  const s = forSrc(src);
  if (src.signedOut) return { text: "Kirjaudu uudelleen", t: "out" };
  if (src.unknown) return { text: "Ei tietoa etukäteen", t: "unknown" };
  if (s.kind === "full") return { text: `Täynnä, aukeaa ${s.win.reset.replace("tänään ", "")}`, t: "full" };
  if (s.kind === "carry") return { text: `Täynnä, jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}`, t: "near" };
  const { short, long } = pair(src);
  const bits = [short && `5 h ${pctText(short.pct)}`, long && `${long.len > 200 ? "kk" : "vk"} ${pctText(long.pct)}`].filter(Boolean).join(" · ");
  return { text: src.stale ? `${bits} · ${src.fetched}` : bits, t: s.kind === "near" ? "near" : "ok" };
}

function Tip({ src }: { src: Src }) {
  return (
    <div className="r-tip-body">
      <p className="r-tip-head"><strong>{src.name}</strong> <span>{src.plan}</span></p>
      {src.signedOut ? (
        <p>Kirjautuminen on vanhentunut. Käyttöä ei voi hakea, eivätkä agentit voi käyttää tilausta.</p>
      ) : src.unknown ? (
        <p>Google ei kerro käyttöä etukäteen. {src.lastHit}</p>
      ) : (
        <ul className="r-tip-wins">
          {src.windows.map((w) => (
            <li key={w.id} data-tone={toneOf(w.pct)}>
              <span>{w.label}</span>
              <strong>{w.pct >= 100 ? "Täynnä" : pctText(w.pct)}</strong>
              <span className="r-tip-reset">{w.pct >= 100 ? "aukeaa" : "uusiutuu"} {w.reset}</span>
            </li>
          ))}
        </ul>
      )}
      {forSrc(src).kind === "carry" && <p>{carryLine(src)}</p>}
      {src.stale && <p className="r-tip-stale"><Icon name="clock" />Tieto {src.fetched}, 3 tuntia vanha.</p>}
      <p className="r-tip-foot">{src.fetched && !src.stale ? `Haettu ${src.fetched} · ` : ""}Avaa Käyttö painamalla</p>
    </div>
  );
}

/** The pressable ring with its tooltip. Hover or keyboard focus shows the
 * numbers; press opens Asetukset › Käyttö at this subscription. */
function RingButton({ src, mode, size, open, place, children, className }: {
  src: Src; mode: Mode; size: number; open: (id: SrcId) => void; place: "top" | "end"; children?: ReactNode; className?: string;
}) {
  return (
    <TooltipTrigger delay={250} closeDelay={100}>
      <AriaButton className={`r-btn ${className ?? ""}`} data-ring={src.id} data-tone={tone(forSrc(src))} aria-label={`${says(src)}. Avaa käyttö.`} onPress={() => open(src.id)}>
        <Ring src={src} mode={mode} size={size} />
        {children}
      </AriaButton>
      <Tooltip className="r-tip" placement={place} offset={10}>
        <Tip src={src} />
      </Tooltip>
    </TooltipTrigger>
  );
}

/* ---------- The Tilaukset page (round 3's direction, refined) ---------- */

function Fresh({ src, refresh, relogin }: { src: Src; refresh: () => void; relogin: () => void }) {
  if (src.signedOut)
    return (
      <p className="k-meta k-fresh" data-stale>
        <span>Kirjautuminen vanhentui ti 15.12.</span>
        <button type="button" id="relogin" className="k-link" onClick={relogin}>Kirjaudu uudelleen</button>
      </p>
    );
  if (src.unknown) return <p className="k-meta">{src.route}.</p>;
  return (
    <p className="k-meta k-fresh" data-stale={src.stale || undefined}>
      {src.stale && <Icon name="clock" />}
      <span>{src.stale ? `Tieto ${src.fetched}, 3 tuntia vanha. Uudempaa ei saatu.` : `Haettu ${src.fetched}`}</span>
      <span className="k-route">· {src.route}</span>
      {src.stale && <button type="button" id="refresh" className="k-link" onClick={refresh}>Päivitä</button>}
    </p>
  );
}
function Glance({ srcs }: { srcs: Src[] }) {
  const known = srcs.filter((s) => !s.unknown && !s.spend && !s.signedOut).map((src) => ({ src, s: forSrc(src) }));
  const rank = (s: Standing) => (s.kind === "full" ? 300 : s.kind === "carry" ? 200 : s.kind === "ok" || s.kind === "near" ? s.pct : -1);
  const c = known.length ? known.reduce((a, b) => (rank(b.s) > rank(a.s) ? b : a)) : undefined;
  const out = srcs.filter((s) => s.signedOut);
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
      {out.map((s) => <p key={s.id} className="k-meta" data-stale><Icon name="warning" />{s.name}: kirjautuminen on vanhentunut, käyttöä ei saada.</p>)}
      {srcs.filter((s) => s.stale).map((s) => <p key={s.id} className="k-meta" data-stale><Icon name="clock" />{s.name}: luku on {s.fetched}:ltä, uudempaa ei saatu.</p>)}
    </div>
  );
}
function WinRow({ src, w }: { src: Src; w: Win }) {
  const carrying = w.pct >= 100 && forSrc(src).kind === "carry";
  return (
    <li>
      <span className="k-wl">{w.label}</span>
      <span className="k-bar" data-tone={carrying ? "near" : toneOf(w.pct)} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={w.pct} aria-label={`${src.name}: ${w.label}`}>
        <span className="k-fill" style={{ inlineSize: `${Math.min(w.pct, 100)}%` }} />
      </span>
      <span className="k-wp">{w.pct >= 100 ? "Täynnä" : pctText(w.pct)}</span>
      <span className="k-wr">{w.pct >= 100 ? "Aukeaa" : "Uusiutuu"} {w.reset}</span>
    </li>
  );
}
function SrcCard({ src, mode, focus, shown, toggle, refresh, relogin }: {
  src: Src; mode: Mode; focus: boolean; shown?: boolean; toggle?: () => void; refresh: () => void; relogin: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: "center" });
  }, [focus]);
  const carry = carryLine(src);
  const uses = models.filter((m) => m.src === src.id).map((m) => m.short).join(", ");
  return (
    <section ref={ref} className="k-card" data-src={src.id} data-focus={focus || undefined} data-out={src.signedOut || undefined} id={`card-${src.id}`}>
      <header>
        {src.kind === "sub" ? <Ring src={src} mode={mode} size={36} /> : <Mark id={src.id} />}
        <span className="k-title"><strong>{src.name}</strong><span className="k-plan">{src.plan}</span></span>
        <span className="k-uses">{uses}</span>
        {toggle && (
          <label className="k-show">
            <input type="checkbox" data-menu-toggle={src.id} checked={!!shown} onChange={toggle} />
            Tilivalikossa
          </label>
        )}
      </header>
      {src.windows.length > 0 && <ul className="k-wins">{src.windows.map((w) => <WinRow key={w.id} src={src} w={w} />)}</ul>}
      {src.spend && (
        <div className="k-spend">
          {src.spend.pct !== undefined ? (
            <ul className="k-wins"><li>
              <span className="k-wl">Avaimen raja</span>
              <span className="k-bar" data-tone={toneOf(src.spend.pct)} role="meter" aria-valuenow={src.spend.pct} aria-label={`${src.name}: avaimen raja`}><span className="k-fill" style={{ inlineSize: `${src.spend.pct}%` }} /></span>
              <span className="k-wp">{src.spend.used}</span>
              <span className="k-wr">raja {src.spend.limit}, ei uusiudu</span>
            </li></ul>
          ) : (
            <p className="k-big"><strong>{src.spend.used}</strong> {src.spend.period}</p>
          )}
          <p className="k-meta">{src.spend.basis === "provider" ? "OpenRouterin oma luku avaimelle." : "Habitatin laskema, ei Anthropicin luku."}</p>
        </div>
      )}
      {carry && !src.signedOut && <p className="k-meta">{carry}</p>}
      {src.gap && <p className="k-gap"><span>{src.signedOut ? "Kirjautunut ulos" : "Ei tiedetä"}</span>{src.gap}</p>}
      {src.lastHit && <p className="k-meta">{src.lastHit}</p>}
      <Fresh src={src} refresh={refresh} relogin={relogin} />
    </section>
  );
}

function Gauge() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 17a8 8 0 1 1 15 0" />
      <path d="M12 13.5 15.5 9" />
      <circle cx="12" cy="14" r="1.2" />
    </svg>
  );
}
const nav = (() => {
  const list: { id: string; label: string; icon?: Parameters<typeof Icon>[0]["name"] }[] = [];
  for (const s of settingsSections.filter((s) => !("admin" in s && s.admin))) {
    list.push({ id: s.id, label: s.label, icon: s.icon });
    if (s.id === "tekoaly") list.push({ id: "kaytto", label: "Käyttö" });
  }
  return list;
})();

function UsagePage({ mode, srcs, focus, shown, toggle, back, refresh, relogin }: {
  mode: Mode; srcs: Src[]; focus: SrcId | null; shown: Set<SrcId>; toggle: (id: SrcId) => void; back: () => void; refresh: () => void; relogin: () => void;
}) {
  const subs = srcs.filter((s) => s.kind === "sub");
  const keys = srcs.filter((s) => s.kind === "key");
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
            <SectionLead>Paljonko kustakin tilauksesta ja avaimesta on käytetty, milloin rajat uusiutuvat ja mistä luvut tulevat. Tilaukset näkyvät renkaina myös tilivalikossa, joka aukeaa nimestäsi.</SectionLead>
            <Glance srcs={srcs} />
            <h3 className="s-h3 k-group">Tilaukset</h3>
            <div className="k-cards">{subs.map((s) => <SrcCard key={s.id} src={s} mode={mode} focus={focus === s.id} shown={shown.has(s.id)} toggle={() => toggle(s.id)} refresh={refresh} relogin={relogin} />)}</div>
            <p className="k-meta k-legend">
              {mode === "nested" && "Tilivalikon renkaassa ulkokaari on viikko (tai kuukausi, jos se on tiukempi) ja sisäkaari 5 tunnin jakso."}
              {mode === "tight" && "Tilivalikon Käyttö-rivin rengas näyttää sen jakson, joka on lähimpänä rajaa. Kun jokin vaatii huomiota, rivin alla sanotaan mikä."}
              {mode === "split" && "Tilivalikon renkaan vasen puolikas on 5 tunnin jakso ja oikea viikko; kumpikin täyttyy alhaalta ylös. Rivin luku on tiukempi jakso."}
            </p>
            <h3 className="s-h3 k-group">API-avaimet</h3>
            <p className="k-meta">Avaimilla ei ole jaksoja, joten niille ei ole rengasta tilivalikossa.</p>
            <div className="k-cards">{keys.map((s) => <SrcCard key={s.id} src={s} mode={mode} focus={focus === s.id} refresh={refresh} relogin={relogin} />)}</div>
            <details className="k-how">
              <summary>Miten luvut haetaan</summary>
              <p>Habitat kysyy käytön palveluntarjoajalta sinun omilla tunnuksillasi enintään 15 minuutin välein, kun selain on auki, ja aina agentin työn päätyttyä. Luvut ovat palveluntarjoajan omia, paitsi kun toisin sanotaan.</p>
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

/* ---------- Short words for the menu ---------- */

/** "tänään klo 14.20" → "14.20", "huomenna klo 9.10" → "huom. 9.10", a later day without its hour. */
const clock = (reset: string) =>
  /^(tänään|huomenna) /.test(reset) ? reset.replace(/^tänään klo /, "").replace(/^huomenna klo /, "huom. ") : reset.replace(/ klo .*$/, "");
const winShort = (w: Win) => (w.len <= 24 ? "5 h" : w.len > 200 ? "kk" : "vk");

/** What is off, if anything, in a word or two (direction 1's caption under a ring). */
function caption(src: Src): string | undefined {
  const s = forSrc(src);
  if (src.signedOut) return "Kirjaudu";
  if (s.kind === "full") return clock(s.win.reset);
  if (s.kind === "carry") return "lisä";
  if (s.kind === "near") return pctText(s.pct);
  if (src.stale) return src.fetched?.replace("klo ", "");
  return undefined;
}

/** Direction 3's line: the tightest window, its percentage and when it resets. */
function menuLine(src: Src): { text: string; t: string } {
  const s = forSrc(src);
  if (src.signedOut) return { text: "Kirjaudu uudelleen", t: "out" };
  if (src.unknown) return { text: "Ei tietoa etukäteen", t: "unknown" };
  if (s.kind === "full") return { text: `Täynnä · aukeaa ${clock(s.win.reset)}`, t: "full" };
  if (s.kind === "carry") return { text: `Täynnä · ${s.unit === "credits" ? "krediitit" : "lisäkäyttö"} kantaa`, t: "near" };
  if (s.kind === "ok" || s.kind === "near") {
    const text = `${winShort(s.win)} ${pctText(s.pct)} · nollautuu ${clock(s.win.reset)}`;
    return { text: src.stale ? `${text} · tieto ${src.fetched}` : text, t: src.stale ? "stale" : s.kind };
  }
  return { text: "", t: "ok" };
}

type Flag = "near" | "full" | "carry" | "out";
/** The subscription that most deserves a look, or none when all is well. */
function pressing(srcs: Src[], also: Flag[] = ["near", "full", "carry", "out"]): Src | undefined {
  const rank = (src: Src) => {
    const s = forSrc(src);
    if (s.kind === "full" && also.includes("full")) return 400;
    if (s.kind === "carry" && also.includes("carry")) return 300;
    if (s.kind === "out" && also.includes("out")) return 250;
    if (s.kind === "near" && also.includes("near")) return 100 + s.pct;
    return 0;
  };
  let top: Src | undefined;
  for (const s of srcs) if (rank(s) > (top ? rank(top) : 0)) top = s;
  return top;
}

/* ---------- Direction 1: a row of rings under the name ---------- */

function RingRow({ srcs, open }: { srcs: Src[]; open: (id: SrcId) => void }) {
  // The desktop menu owns its open state (production's Menu controls only
  // the sheet), so a ring outside the item list closes it as Äänet's link does.
  const menu = useContext(RootMenuTriggerStateContext);
  if (!srcs.length) return null;
  return (
    <div className="m1-row" role="group" aria-label="Tilausten käyttö">
      {srcs.map((s) => {
        const c = caption(s);
        return (
          <RingButton key={s.id} src={s} mode="nested" size={40} open={(id) => { menu?.close(); open(id); }} place="bottom" className="m1-item">
            <span className="m1-cap" data-tone={tone(forSrc(s))}>{c ?? " "}</span>
          </RingButton>
        );
      })}
    </div>
  );
}

/* ---------- Direction 2: the rings are the Käyttö item ---------- */

function UsageItemRings({ srcs }: { srcs: Src[] }) {
  const p = pressing(srcs);
  const s = p && forSrc(p);
  const note = !p || !s ? undefined :
    p.signedOut ? `${p.name}: kirjaudu uudelleen` :
    s.kind === "full" ? `${p.name} täynnä, aukeaa ${clock(s.win.reset)}` :
    s.kind === "carry" ? `${p.name} jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}` :
    s.kind === "near" ? `${p.name}: ${s.win.short} ${pctText(s.pct)}` : undefined;
  const stale = srcs.find((x) => x.stale);
  return (
    <>
      <span className="m2-rings" aria-hidden="true">
        {srcs.map((x) => <Ring key={x.id} src={x} mode="tight" size={24} />)}
      </span>
      {(note || stale) && (
        <span className="m2-note" data-tone={p ? tone(forSrc(p)) : "stale"}>
          {!note && <Icon name="clock" />}
          {note ?? `${stale!.name}: tieto ${stale!.fetched}`}
        </span>
      )}
    </>
  );
}

/* ---------- The account menu: production Menu and its quick choices ---------- */

type Placement = "row" | "item" | "lines";
function AccountMenu({ placement, srcs, open, mark, phone }: {
  placement: Placement; srcs: Src[]; open: (id: SrcId | null) => void; mark: boolean; phone: boolean;
}) {
  const t = useText(accountText);
  const st = useText(attentionSoundText);
  const [isOpen, setOpen] = useState(false);
  type Theme = "system" | "light" | "dark" | "contrast";
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme | undefined) ?? "system");
  const [work, setWork] = useState<"hidden" | "visible">("hidden");
  const [muted, setMuted] = useState(false);
  const profile = { name: "Aino Virtanen", email: "", avatar_url: "" };
  const go = (id: SrcId | null) => { setOpen(false); open(id); };
  const chooseTheme = (id: Theme) => {
    setTheme(id);
    document.documentElement.dataset.theme = id === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : id;
  };
  // The one restrained option for the name: a small ring only when a
  // subscription is near or at its limit; never for plenty, old or no data.
  const flag = mark ? pressing(srcs, ["near", "full", "carry"]) : undefined;
  const flagText = flag && (forSrc(flag).kind === "near" ? `${flag.name} lähellä rajaa` : `${flag.name} täynnä`);
  const themes: { id: Theme; label: string; icon: "system" | "sun" | "moon" | "contrast" }[] = [
    { id: "system", label: t.themeSystem, icon: "system" },
    { id: "light", label: t.themeLight, icon: "sun" },
    { id: "dark", label: t.themeDark, icon: "moon" },
    { id: "contrast", label: t.themeContrast, icon: "contrast" },
  ];
  const lead = pressing(srcs)?.id ?? null;
  type Item = Parameters<typeof Menu>[0]["items"][number];
  // Production's item takes a string description; the round puts rings
  // there, which is the one prop the implementation would widen.
  const usage: Item =
    placement === "item"
      ? { id: "usage", label: `Käyttö. ${srcs.map(says).join(". ")}`, displayLabel: "Käyttö", icon: <Gauge />, section: "Käyttö", description: (<UsageItemRings srcs={srcs} />) as unknown as string }
      : { id: "usage", label: "Käyttö", icon: <Gauge />, section: placement === "lines" ? "Käyttö" : t.groupPages };
  const lines: Item[] = placement === "lines"
    ? srcs.map((s) => {
        const l = menuLine(s);
        return {
          id: `q-${s.id}`, label: `${says(s)}. Avaa käyttö.`, displayLabel: s.name, section: "Käyttö",
          icon: <Ring src={s} mode="split" size={26} />,
          description: (<span className="m3-line" data-tone={l.t}>{s.stale && <Icon name="clock" />}{l.text}</span>) as unknown as string,
        };
      })
    : [];
  const items: Item[] = [
    { id: "settings", label: t.settings, icon: <Icon name="gear" />, section: t.groupPages },
    ...(placement === "row" ? [usage] : []),
    { id: "administration", label: t.administration, icon: <Icon name="server" />, section: t.groupPages },
    ...(placement !== "row" ? [usage, ...lines] : []),
    { id: "feedback", label: t.feedback, icon: <Icon name="message" />, section: t.groupHelp },
    { id: "logout", label: t.logout, icon: <Icon name="logout" />, danger: true },
  ];
  return (
    <div className="ah-account-shelf" data-account-controls data-placement={placement}>
      <Menu
        sheet={phone}
        isOpen={isOpen}
        onOpenChange={setOpen}
        label={t.accountMenu}
        triggerLabel={flagText ? `${t.accountMenuOf("Aino")}, ${flagText}` : t.accountMenuOf("Aino")}
        triggerPresentation="account"
        trigger={
          <span className="ah-account-trigger">
            <AccountIdentity profile={profile} compact />
            {flag && <span className="m-namemark" data-testid="quota-name-mark"><Ring src={flag} mode="tight" size={18} bare /></span>}
          </span>
        }
        heading={
          <>
            <AccountIdentity profile={profile} />
            {placement === "row" && <RingRow srcs={srcs} open={go} />}
          </>
        }
        betweenItems={
          <section className="ah-account-quick" aria-label={t.groupQuick}>
            <div className="ah-account-menu-theme-row">
              <span className="ah-account-row-label"><Icon name={themes.find((c) => c.id === theme)?.icon ?? "system"} />{t.theme}</span>
              <Segmented data-testid="theme-choice" label={t.theme} className="ah-account-menu-theme"
                options={themes.map(({ id, label, icon }) => ({ id, label, icon: <Icon name={icon} />, iconOnly: true }))}
                value={theme} onChange={chooseTheme} />
            </div>
            <div className="ah-account-menu-theme-row">
              <span className="ah-account-row-label"><Icon name="eye" />{t.agentWork}</span>
              <Segmented label={t.agentWork} className="ah-account-menu-theme"
                options={[{ id: "hidden" as const, label: t.hidden }, { id: "visible" as const, label: t.visible }]} value={work} onChange={setWork} />
            </div>
            <div className="ah-sound-menu">
              <div className="ah-account-menu-theme-row">
                <span className="ah-account-row-label"><Speaker muted={muted} />{st.menuRow}</span>
                <Segmented label={`${st.menuRow}, ${st.menuScope}`} className="ah-account-menu-theme"
                  options={[{ id: "plays" as const, label: st.plays }, { id: "quiet" as const, label: st.quiet }]}
                  value={muted ? "quiet" : "plays"} onChange={(v) => setMuted(v === "quiet")} />
              </div>
              <div><p className="ah-sound-state">{st.menuScope}</p></div>
            </div>
          </section>
        }
        popoverClassName="ah-account-menu"
        placement="top start"
        items={items}
        onAction={(id) => {
          if (id === "usage") go(placement === "item" ? lead : null);
          else if (id.startsWith("q-")) go(id.slice(2) as SrcId);
          else setOpen(false);
        }}
      />
    </div>
  );
}

/** Production's speaker mark (Account.tsx keeps it private). */
function Speaker({ muted }: { muted?: boolean }) {
  return (
    <svg className="ah-speaker" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" />
      {muted ? <path d="M10.5 6l3.5 4M14 6l-3.5 4" /> : <path d="M10.6 5.6a3.2 3.2 0 0 1 0 4.8M12.4 4a5.6 5.6 0 0 1 0 8" />}
    </svg>
  );
}
/* ---------- Frame ---------- */

const chipModels = models.map((m) => ({
  provider: ({ claude: "claude-bridge", codex: "openai-codex", gemini: "google-ai-ultra", opencode: "opencode-go", "anthropic-key": "anthropic", "openrouter-key": "openrouter" } as const)[m.src],
  id: m.id, name: m.name, thinking_levels: ["off", "low", "medium", "high"],
}));
const row = (id: string, title: string, ws: string, activity: AgentNavModel["activity"], selected: boolean, ago: number, attention?: string): AgentNavModel => ({
  agentId: id, href: `/c/${id}`, title, workspaceId: ws, workspaceName: ws, activity,
  activityLabel: activity === "working" ? "Työskentelee" : "Odottaa", controlLabel: "", attentionLabel: attention,
  changedAt: Date.now() - ago * 60_000, selected,
} as AgentNavModel);

function usePhone() {
  const q = "(max-width: 800px)";
  const [phone, setPhone] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setPhone(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return phone;
}

const subsOrder: SrcId[] = ["claude", "codex", "gemini", "opencode"];

function App({ v }: { v: number }) {
  const mode = modes[v];
  const navigate = useNavigate();
  const phone = usePhone();
  const [sc, setSc] = useState<ScenarioId>("plenty");
  const [view, setView] = useState<"chat" | "usage">("chat");
  const [focus, setFocus] = useState<SrcId | null>(null);
  const [narrowPick, setNarrow] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const [relogged, setRelogged] = useState(false);
  const [shown, setShown] = useState<Set<SrcId>>(() => new Set(subsOrder));
  const [draft, setDraft] = useState("");
  const [mark, setMark] = useState(false);
  const narrow = narrowPick && !phone;
  const data = scenario(sc);
  const all = Object.fromEntries(
    Object.entries(data.srcs).map(([k, s]) => {
      let x = refreshed && s.stale ? { ...s, stale: false, fetched: "klo 12.00" } : s;
      if (relogged && x.signedOut) x = { ...scenario("plenty").srcs[k as SrcId], fetched: "klo 12.00" };
      return [k, x];
    }),
  ) as Record<SrcId, Src>;
  const srcs = order.map((id) => all[id]);
  const ringSrcs = subsOrder.filter((id) => shown.has(id)).map((id) => all[id]);
  const model = models[0];
  const s = forModel(model, all);
  const pick = (id: ScenarioId) => { setSc(id); setRefreshed(false); setRelogged(false); };
  const openUsage = (id: SrcId | null) => {
    setFocus(id);
    setView("usage");
    navigate(`/settings/kaytto${id ? `#${id}` : ""}`);
  };
  const toChat = () => { setView("chat"); navigate("/c/a"); };
  const openDrawer = () => {
    // Phone only: the production toolbar's menu button opens the drawer.
    const b = document.querySelector<HTMLElement>(".ah-mobile-toolbar .ah-navigation-open");
    if (b && b.offsetParent) b.click();
  };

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
            action={<ControlButton size="row" variant="secondary" onPress={() => openUsage("claude")}>Näytä käyttö</ControlButton>} />
        </div>
      ) },
    ] : []),
  ];
  const hint =
    s.kind === "near" || s.kind === "full" || s.kind === "carry" ? (
      <p className="k-hint" data-tone={tone(s)} role="status">
        <span>{model.short}: {s.kind === "near" ? `${cap(s.win.of)} käytetty ${pctText(s.pct)}.` : s.kind === "full" ? `täynnä, aukeaa ${s.win.reset}.` : "jatkuu lisäkäytöllä."}</span>
        <button type="button" id="hint-usage" className="k-link" onClick={() => openUsage("claude")}>Käyttö ›</button>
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
  const chat = view === "chat";
  const rail = (
    <div className="r-rail" data-v={v + 1}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (a) { e.preventDefault(); e.stopPropagation(); if (a.getAttribute("href")?.startsWith("/c/")) toChat(); }
      }}>
      <WorkspaceRail
        phoneLayout={phone}
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: () => {} }, filter: false }}
        collapsed={narrow} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="3"
        listState="ready" onToggle={() => setNarrow(!narrowPick)} onFilter={() => {}} onRefresh={() => {}}
        now={
          <NowSections
            yours={[row("a", "Kassasivun virheilmoitukset", "verkkokauppa", "waiting", chat, 2, "Uusi vastaus")]}
            running={[row("b", "Tuotekuvien pakkaus", "verkkokauppa", "working", false, 1), row("c", "Joulukampanjan laskeutumissivu", "kotisivu", "working", false, 6)]}
            workspaces={[{ id: "verkkokauppa", name: "verkkokauppa" }, { id: "kotisivu", name: "kotisivu" }]}
            collapsed={narrow}
          />
        }
        sessionActions={<AccountMenu placement={placements[v]} srcs={ringSrcs} open={openUsage} mark={mark} phone={phone} />}
      >
        {["kotisivu", "verkkokauppa", "varasto"].map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />)}
      </WorkspaceRail>
    </div>
  );
  const main = view === "usage"
    ? <UsagePage mode={mode} srcs={srcs} focus={focus} shown={shown}
        toggle={(id) => setShown((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
        back={toChat} refresh={() => setRefreshed(true)} relogin={() => setRelogged(true)} />
    : <div className="k-main">{conversation}</div>;

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <div className="lab-row">
          <span className="lab-l">Näkymä</span>
          <button id="to-chat" type="button" aria-pressed={view === "chat"} onClick={toChat}>Keskustelu</button>
          <button id="to-usage" type="button" aria-pressed={view === "usage"} onClick={() => openUsage(null)}>Käyttö</button>
          <span className="lab-sep" />
          <span className="lab-l">Sivupalkki</span>
          <button id="wide" type="button" aria-pressed={!narrowPick} onClick={() => setNarrow(false)}>Leveä</button>
          <button id="narrow" type="button" aria-pressed={narrowPick} onClick={() => setNarrow(true)}>Kapea</button>
          <button id="drawer" type="button" title="Puhelimessa avaa sivupalkin laatikon" onClick={openDrawer}>Avaa valikko (puhelin)</button>
          <span className="lab-sep" />
          <span className="lab-l">Nimessä</span>
          <button id="mark-off" type="button" aria-pressed={!mark} onClick={() => setMark(false)}>Ei merkkiä</button>
          <button id="mark-on" type="button" aria-pressed={mark} title="Pieni rengas nimen kohdalla vain, kun tilaus on lähellä rajaa tai täynnä" onClick={() => setMark(true)}>Rengas kun lähellä</button>
          <span className="lab-sep" />
          <span className="lab-l">Tilanne</span>
          {scenarios.map(([id, label]) => (
            <button key={id} id={`s-${id}`} type="button" aria-pressed={sc === id} onClick={() => pick(id)}>{label}</button>
          ))}
        </div>
      </div>
      <AppShell mobileTitle={view === "usage" ? "Käyttö" : "Kassasivun virheilmoitukset"} navigationBadge={1} rail={rail} main={main} />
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
  <MemoryRouter key={++revision} initialEntries={["/c/a"]}><App v={v} /></MemoryRouter>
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

