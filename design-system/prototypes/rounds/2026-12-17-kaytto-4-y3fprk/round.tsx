import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter, useNavigate } from "react-router";
import { Button as AriaButton, Tooltip, TooltipTrigger } from "react-aria-components";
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
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import { AccountIdentity } from "../../../../web/src/components/Account";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  models, order, scenarios, scenario, forModel, forSrc, tone, carryLine,
  type ScenarioId, type Standing, type Src, type SrcId, type Win,
} from "./quota";
import "./round.css";

export const title = "Käyttö 4 · Renkaat sivupalkissa";
export const check = {
  ready: "#s-plenty",
  clicks: [
    ["#s-fable", "#drawer", "[data-ring=claude]", "#s-five", "#to-chat", "#drawer", "[data-ring=claude]", "#s-signedout", "#relogin", "#to-chat", "#narrow", "#s-stale", "#drawer", "[data-ring=claude]", "#refresh", "#to-chat", "#wide"],
    ["#s-five", "#drawer", "[data-ring=claude]", "#s-signedout", "#to-chat", "#narrow", "#drawer", "[data-ring=codex]", "#relogin", "#s-stale", "#to-chat", "#wide", "#drawer", "[data-ring=gemini]"],
    ["#s-fable", "#drawer", "[data-ring=opencode]", "[data-rail-toggle=gemini]", "#to-chat", "#s-five", "#s-signedout", "#narrow", "#drawer", "[data-ring=claude]", "#s-stale", "#refresh", "#to-chat", "#wide"],
  ],
};
const names = ["Alhaalla", "Ylhäällä", "Osiona"];
type Mode = "nested" | "tight" | "split";
const modes: Mode[] = ["nested", "tight", "split"];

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

function Ring({ src, mode, size }: { src: Src; mode: Mode; size: number }) {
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
      {badge && (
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

/* ---------- Direction 1: beside the account, nested rings ---------- */

function FootRings({ srcs, open, narrow, phone }: { srcs: Src[]; open: (id: SrcId) => void; narrow: boolean; phone: boolean }) {
  return (
    <div className="r1-foot" data-narrow={narrow || undefined}>
      <AccountMenu go={() => open("claude")} />
      {srcs.length > 0 && (
        <div className="r1-rings" role="group" aria-label="Tilaukset">
          {srcs.map((s) => <RingButton key={s.id} src={s} mode="nested" size={phone ? 38 : 32} open={open} place={narrow ? "end" : "top"} />)}
        </div>
      )}
    </div>
  );
}

/* ---------- Direction 2: under the places, the tightest window ---------- */

function caption(src: Src): string | undefined {
  const s = forSrc(src);
  if (src.signedOut) return "Kirjaudu";
  if (s.kind === "full") return s.win.reset.replace(/^tänään klo /, "").replace(/^huomenna klo /, "huom. ");
  if (s.kind === "carry") return "lisä";
  if (src.stale) return src.fetched?.replace("klo ", "");
  return undefined;
}
function TopRings({ srcs, open, narrow, phone }: { srcs: Src[]; open: (id: SrcId) => void; narrow: boolean; phone: boolean }) {
  if (!srcs.length) return null;
  return (
    <div className="r2-top" data-narrow={narrow || undefined} role="group" aria-label="Tilaukset">
      {srcs.map((s) => {
        const cap = caption(s);
        return (
          <RingButton key={s.id} src={s} mode="tight" size={phone ? 36 : narrow ? 30 : 32} open={open} place="end" className="r2-item">
            {cap && (!narrow || cap.length <= 5) && <span className="r2-cap" data-tone={tone(forSrc(s))}>{cap}</span>}
          </RingButton>
        );
      })}
    </div>
  );
}

/* ---------- Direction 3: a Tilaukset section under the workspaces ---------- */

function SectionRings({ srcs, open, narrow }: { srcs: Src[]; open: (id: SrcId) => void; narrow: boolean }) {
  return (
    <div className="r3-foot" data-narrow={narrow || undefined}>
      {srcs.length > 0 && (
        <section className="r3-sec" aria-labelledby="r3-h">
          {!narrow && <h2 id="r3-h" className="r3-h">Tilaukset</h2>}
          <ul>
            {srcs.map((s) => {
              const l = line(s);
              return (
                <li key={s.id}>
                  <RingButton src={s} mode="split" size={narrow ? 30 : 26} open={open} place="end" className="r3-row">
                    {!narrow && (
                      <>
                        <span className="r3-name">{s.name}</span>
                        <span className="r3-line" data-tone={l.t}>{s.stale && <Icon name="clock" />}{l.text}</span>
                      </>
                    )}
                  </RingButton>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <AccountMenu go={() => open("claude")} />
    </div>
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
            <input type="checkbox" data-rail-toggle={src.id} checked={!!shown} onChange={toggle} />
            Sivupalkissa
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
            <SectionLead>Paljonko kustakin tilauksesta ja avaimesta on käytetty, milloin rajat uusiutuvat ja mistä luvut tulevat. Tilaukset näkyvät renkaina myös sivupalkissa.</SectionLead>
            <Glance srcs={srcs} />
            <h3 className="s-h3 k-group">Tilaukset</h3>
            <div className="k-cards">{subs.map((s) => <SrcCard key={s.id} src={s} mode={mode} focus={focus === s.id} shown={shown.has(s.id)} toggle={() => toggle(s.id)} refresh={refresh} relogin={relogin} />)}</div>
            <p className="k-meta k-legend">
              {mode === "nested" && "Sivupalkin renkaassa ulkokaari on viikko (tai kuukausi, jos se on tiukempi) ja sisäkaari 5 tunnin jakso."}
              {mode === "tight" && "Sivupalkin rengas näyttää sen jakson, joka on lähimpänä rajaa. Kun jakso on täynnä, renkaan alla on aukeamisaika."}
              {mode === "split" && "Sivupalkin renkaan vasen puolikas on 5 tunnin jakso ja oikea viikko; kumpikin täyttyy alhaalta ylös."}
            </p>
            <h3 className="s-h3 k-group">API-avaimet</h3>
            <p className="k-meta">Avaimilla ei ole jaksoja, joten niille ei ole rengasta sivupalkissa.</p>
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

/* ---------- Account menu (round 3: Käyttö between Asetukset and ylläpito) ---------- */

function AccountMenu({ go }: { go: () => void }) {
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
        onAction={(id) => { if (id === "usage") go(); }}
      />
    </div>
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
        pages={v === 1 ? <TopRings srcs={ringSrcs} open={openUsage} narrow={narrow} phone={phone} /> : undefined}
        now={
          <NowSections
            yours={[row("a", "Kassasivun virheilmoitukset", "verkkokauppa", "waiting", chat, 2, "Uusi vastaus")]}
            running={[row("b", "Tuotekuvien pakkaus", "verkkokauppa", "working", false, 1), row("c", "Joulukampanjan laskeutumissivu", "kotisivu", "working", false, 6)]}
            workspaces={[{ id: "verkkokauppa", name: "verkkokauppa" }, { id: "kotisivu", name: "kotisivu" }]}
            collapsed={narrow}
          />
        }
        sessionActions={
          v === 0 ? <FootRings srcs={ringSrcs} open={openUsage} narrow={narrow} phone={phone} /> :
          v === 2 ? <SectionRings srcs={ringSrcs} open={openUsage} narrow={narrow} /> :
          <AccountMenu go={() => openUsage(null)} />
        }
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
