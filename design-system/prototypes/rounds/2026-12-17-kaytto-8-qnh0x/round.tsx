import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createPortal, flushSync } from "react-dom";
import { MemoryRouter, useNavigate } from "react-router";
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
  models, order, scenarios, scenario, forModel, forSrc, tone, carryLine, follow, paceOf, span,
  type Follow, type Pace, type ScenarioId, type Standing, type Src, type SrcId, type Win,
} from "./quota";
import "./round.css";

export const title = "Käyttö 8 · Kun kiintiö loppuu ennen aikaa";
export const check = {
  ready: "#s-runout",
  clicks: [
    ["#to-chat", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-far", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-behind", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#narrow", "#s-runout", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#wide", "#to-specimen"],
    ["#to-chat", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-ahead", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-session", "#follow-week", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#follow-hurry", "#narrow", "#s-stale", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#refresh", "#to-chat", "#wide"],
    ["#to-chat", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-onpace", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-early", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#narrow", "#s-signedout", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#relogin", "#to-chat", "#wide"],
    ["#to-chat", "#mark-on", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#s-five", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#narrow", "#s-runout", "#drawer", "[data-testid=account-menu-trigger]", "[data-menu-item=usage]", "#to-chat", "#wide", "#mark-off", "#to-specimen"],
  ],
};
const names = ["Ylitys", "Ohitus", "Ennuste", "Kellonaika"];
/** Round 7 chose Hiusviiva (a 1 px muted line at the elapsed-time position).
 * Every direction keeps it; they differ in how the warning case reads, when
 * use runs ahead of time so far that the window fills before it renews:
 * only the part of the arc ahead of the line turns amber (over); the whole
 * arc turns amber and the line itself flips into a cut with an amber flag
 * (pass); a faint continuation shows where use ends up at reset (proj); or
 * the moment it runs out is written under the ring (time). */
type Dir = "over" | "pass" | "proj" | "time";
const dirs: Dir[] = ["over", "pass", "proj", "time"];

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const pctText = (n: number) => `${n} %`;
const toneOf = (pct: number) => (pct >= 100 ? "full" : pct >= 80 ? "near" : "ok");
/** A ring's colour: full is red; amber only when, at this pace, the window
 * fills before it renews. A high but on-pace window stays calm (round 7 lit
 * that case amber and left "ahead" grey, which was backwards). */
const paceTone = (p?: Pace) => (!p ? "ok" : p.band === "full" ? "full" : p.out ? "near" : "ok");
/** The run-out moment under a 24 px ring: "23.10", "huom.", "la". */
const atShort = (t: string) => (t.startsWith("tänään klo ") ? t.slice(11) : t.startsWith("huomenna ") ? "huom." : t.slice(0, 2));
/** "huomenna klo 13.40" → "huomenna noin klo 13.40": a projection, not a promise. */
const about = (t: string) => t.replace(" klo ", " noin klo ");
const clock = (reset: string) =>
  /^(tänään|huomenna) /.test(reset) ? reset.replace(/^tänään klo /, "").replace(/^huomenna klo /, "huom. ") : reset.replace(/ klo .*$/, "");
const winName = (w: Win) => (w.len <= 24 ? "5 h" : w.only ? "Fable-viikko" : w.len > 200 ? "kuukausi" : "viikko");

/** The pace in a sentence, for tooltips, cards and screen readers. */
function paceSentence(p: Pace, short = false): string {
  switch (p.band) {
    case "full": return `täynnä, aukeaa ${p.win.reset}`;
    case "early": return short ? "jakso vasta alkoi" : "jakso alkoi juuri, tahtia ei vielä arvioida";
    case "behind": return short ? "riittää hyvin" : `käytetty ${-p.diff} pistettä ajan kulua vähemmän, riittää hyvin uusiutumiseen asti`;
    case "on": return short ? "tahdissa" : "kuluu ajan tahtia, riittää uusiutumiseen asti";
    case "ahead":
    case "far": return short ? `loppuu ${about(p.fullAt!)}` : `kuluu ${p.diff} pistettä ajan tahtia nopeammin: tällä tahdilla loppuu ${about(p.fullAt!)}, ${span(p.early!)} ennen uusiutumista`;
  }
}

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
function Arc({ r, c, pct, w, t, track = true, cls = "r-arc" }: { r: number; c: number; pct: number; w: number; t: string; track?: boolean; cls?: string }) {
  return (
    <>
      {track && <circle className="r-track" cx={c} cy={c} r={r} strokeWidth={w} />}
      {pct > 0 && (
        <circle className={cls} data-tone={t} cx={c} cy={c} r={r} strokeWidth={w} pathLength={100}
          strokeDasharray={`${Math.min(pct, 100)} 100`} transform={`rotate(-90 ${c} ${c})`} />
      )}
    </>
  );
}

/** Kohdassa's ring: one arc for the window the pace follows, and the pace
 * shown the direction's way. */
function Ring({ src, size, dir, rule, bare }: { src: Src; size: number; dir: Dir; rule: Follow; bare?: boolean }) {
  const c = size / 2;
  const maskId = `cut${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const s = forSrc(src);
  const p = follow(src, rule);
  const w = Math.max(2.5, Math.round(size / 10)) + 0.5;
  let arcs: ReactNode = <circle className="r-track" data-dashed cx={c} cy={c} r={c - w / 2} strokeWidth={w} />;
  let inner = size - 2 * w - 4;
  if (p) {
    const t = s.kind === "carry" ? "near" : paceTone(p);
    const judged = !bare && p.band !== "full" && p.band !== "early";
    const r = c - w / 2;
    const ang = ((p.passed / 100) * 360 - 90) * (Math.PI / 180);
    const pt = (rr: number) => [c + rr * Math.cos(ang), c + rr * Math.sin(ang)].map((n) => n.toFixed(2));
    const out = judged && !!p.out;
    let body: ReactNode = <Arc r={r} c={c} pct={p.win.pct} w={w} t={t} />;
    let mark: ReactNode = null;
    // The hairline every direction keeps: 1 px muted ink from the ring's
    // inner edge to just past its outer edge.
    const over = size >= 32 ? 2.5 : 1.75;
    if (judged) {
      const [x0, y0] = pt(c - w - 0.25), [x1, y1] = pt(c + over);
      mark = <line className="r-hair" data-band={p.band} x1={x0} y1={y0} x2={x1} y2={y1} />;
    }
    if (out && dir === "over") {
      // Calm ink up to the line, amber for what is used ahead of time. The
      // ink arc's round end covers the amber start, so the seam sits on the line.
      body = (
        <>
          <circle className="r-track" cx={c} cy={c} r={r} strokeWidth={w} />
          <circle className="r-arc" data-tone="near" cx={c} cy={c} r={r} strokeWidth={w} pathLength={100}
            strokeDasharray={`0 ${p.passed} ${p.win.pct - p.passed} 100`} transform={`rotate(-90 ${c} ${c})`} />
          <Arc r={r} c={c} pct={p.passed} w={w} t="ok" track={false} />
        </>
      );
    } else if (out && dir === "pass") {
      // The arc has passed the line: the line becomes a cut through the arc
      // in the surface colour and a longer amber flag outside the ring.
      const [x0, y0] = pt(c - w - 0.25), [x1, y1] = pt(c + 0.25);
      const [x2, y2] = pt(c - 0.25), [x3, y3] = pt(c + (size >= 32 ? 4.5 : 3.5));
      // A mask, so whatever is behind the ring (menu, hover, card) shows through.
      body = (
        <>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={-4} y={-4} width={size + 8} height={size + 8}>
              <rect x={-4} y={-4} width={size + 8} height={size + 8} fill="#fff" />
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#000" strokeWidth={size >= 32 ? 1.75 : 1.5} />
            </mask>
          </defs>
          <g mask={`url(#${maskId})`}>{body}</g>
        </>
      );
      mark = <line className="r-flag" x1={x2} y1={y2} x2={x3} y2={y3} strokeWidth={size >= 32 ? 2 : 1.5} />;
    } else if (judged && dir === "proj") {
      // Where use ends up at reset at this pace: a faint continuation of the
      // arc. Calm: it stops short of the top (what is left over) or just
      // reaches it. Warning: amber, and it closes the ring.
      const end = Math.min(p.proj ?? p.win.pct, 100);
      if (end > p.win.pct + 1)
        body = (
          <>
            <circle className="r-track" cx={c} cy={c} r={r} strokeWidth={w} />
            <circle className="r-proj" data-out={out || undefined} cx={c} cy={c} r={r} strokeWidth={out ? w : Math.max(1.25, w * 0.5)} pathLength={100}
              strokeDasharray={`0 ${p.win.pct} ${end - p.win.pct} 100`} transform={`rotate(-90 ${c} ${c})`} />
            <Arc r={r} c={c} pct={p.win.pct} w={w} t={t} track={false} />
          </>
        );
    }
    arcs = <>{body}{mark}</>;
  }
  const badge = src.signedOut ? "out" : src.stale ? "stale" : src.unknown ? "unknown" : s.kind === "carry" ? "carry" : undefined;
  return (
    <span className="r-ring" data-state={badge} style={{ inlineSize: size, blockSize: size }}>
      <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox={`0 0 ${size} ${size}`} overflow="visible">{arcs}</svg>
      <span className="r-logo"><Logo id={src.id} size={Math.max(9, Math.round(inner * 0.72))} /></span>
      {badge && !bare && (
        <span className="r-badge" data-badge={badge} aria-hidden>
          {badge === "out" ? "!" : badge === "unknown" ? "?" : badge === "carry" ? "+" : <Icon name="clock" />}
        </span>
      )}
    </span>
  );
}

/* ---------- What a ring says: label, tooltip ---------- */

function says(src: Src, rule: Follow): string {
  const s = forSrc(src);
  if (src.signedOut) return `${src.name}: kirjautuminen vanhentunut`;
  if (src.unknown) return `${src.name}: käyttöä ei tiedetä etukäteen`;
  const p = follow(src, rule);
  const parts = src.windows.map((w) => `${w.label.toLowerCase()} ${w.pct >= 100 ? `täynnä, aukeaa ${w.reset}` : pctText(w.pct)}`);
  const carry = s.kind === "carry" ? `, jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}` : "";
  const pace = p && p.band !== "full" ? `. ${cap(winName(p.win))}: aikaa kulunut ${pctText(p.passed)}, ${paceSentence(p)}` : "";
  return `${src.name}: ${parts.join(", ")}${carry}${pace}${src.stale ? `. Tieto ${src.fetched}, vanha` : ""}`;
}

/** The ring's hover card: every window with its pace, the followed one marked. */
function Tip({ src, dir, rule }: { src: Src; dir: Dir; rule: Follow }) {
  const p = follow(src, rule);
  return (
    <div className="r-tip-body">
      <p className="r-tip-head"><strong>{src.name}</strong> <span>{src.plan}</span></p>
      {src.signedOut ? (
        <p>Kirjautuminen on vanhentunut. Käyttöä ei voi hakea, eivätkä agentit voi käyttää tilausta.</p>
      ) : src.unknown ? (
        <p>Google ei kerro käyttöä etukäteen, joten tahtia ei voi laskea. {src.lastHit}</p>
      ) : (
        <ul className="k-wins r-tip-wins">
          {src.windows.map((w) => <WinRow key={w.id} src={src} w={w} dir={dir} followed={p?.win.id === w.id} compact />)}
        </ul>
      )}
      {forSrc(src).kind === "carry" && <p>{carryLine(src)}</p>}
      {src.stale && <p className="r-tip-stale"><Icon name="clock" />Tieto {src.fetched}, 3 tuntia vanha; tahti on laskettu siitä.</p>}
      <p className="r-tip-foot">{src.fetched && !src.stale ? `Haettu ${src.fetched} · ` : ""}Avaa Käyttö painamalla</p>
    </div>
  );
}

/** Hover only, outside the menu item's semantics: the item's own name carries
 * the same facts for keyboard and screen reader, and the page carries them
 * for touch. Portalled so the menu's scroll box does not clip it. */
function HoverTip({ src, dir, rule, children }: { src: Src; dir: Dir; rule: Follow; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  // Beside the menu, centred on the ring, kept inside the window.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el || !at) return;
    const h = el.offsetHeight, wd = el.offsetWidth;
    el.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, at.y - h / 2))}px`;
    el.style.left = `${Math.min(at.x, innerWidth - wd - 8)}px`;
  }, [at]);
  return (
    <span ref={ref} className="m6-hover" data-ring={src.id}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = ref.current!.getBoundingClientRect();
        const menu = ref.current!.closest(".ah-account-menu")?.getBoundingClientRect();
        setAt({ x: (menu?.right ?? r.right) + 12, y: r.top + r.height / 2 });
      }}
      onPointerLeave={() => setAt(null)}>
      {children}
      {at && createPortal(
        <div ref={tip} className="r-tip m6-tip" role="presentation" style={{ left: at.x, top: at.y }}>
          <Tip src={src} dir={dir} rule={rule} />
        </div>,
        document.body,
      )}
    </span>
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
function Glance({ srcs, rule }: { srcs: Src[]; rule: Follow }) {
  const known = srcs.filter((s) => !s.unknown && !s.spend && !s.signedOut).map((src) => ({ src, s: forSrc(src), p: follow(src, rule) }));
  const rank = (s: Standing) => (s.kind === "full" ? 300 : s.kind === "carry" ? 200 : s.kind === "ok" || s.kind === "near" ? s.pct : -1);
  const c = known.length ? known.reduce((a, b) => (rank(b.s) > rank(a.s) ? b : a)) : undefined;
  // The pace worth a sentence: whoever is furthest ahead, if anyone is.
  const hurry = known.filter((k) => k.p?.out).sort((a, b) => a.p!.toFull! - b.p!.toFull!)[0];
  const out = srcs.filter((s) => s.signedOut);
  let head: ReactNode = "Yhdestäkään tilauksesta ei ole tietoa etukäteen.";
  if (c) {
    const s = c.s;
    head =
      s.kind === "full" ? <><strong>{c.src.name} on täynnä.</strong> {cap(s.win.of.replace(/st[aä]$/, ""))} aukeaa {s.win.reset}.</> :
      s.kind === "carry" ? <><strong>{c.src.name}: {s.win.of.replace(/st[aä]$/, "")} täynnä.</strong> Työ jatkuu {s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}, jäljellä {s.left}.</> :
      hurry ? <><strong>{hurry.src.name}: {winName(hurry.p!.win)} loppuu tällä tahdilla {about(hurry.p!.fullAt!)}.</strong> Käytetty {pctText(hurry.p!.win.pct)}, aikaa kulunut {pctText(hurry.p!.passed)}; se uusiutuu vasta {hurry.p!.win.reset}, {span(hurry.p!.early!)} myöhemmin.</> :
      <><strong>Kaikki tilaukset riittävät uusiutumiseen asti tällä tahdilla.</strong> Eniten käytetty: {c.src.name}, {s.kind === "ok" || s.kind === "near" ? `${s.win.short} ${pctText(s.pct)}` : ""}.</>;
  }
  const t = c ? (c.s.kind === "full" ? "full" : c.s.kind === "carry" || hurry ? "near" : "ok") : "unknown";
  return (
    <div className="k-glance" data-tone={t} role="status">
      <p>{head}</p>
      {out.map((s) => <p key={s.id} className="k-meta" data-stale><Icon name="warning" />{s.name}: kirjautuminen on vanhentunut, käyttöä ei saada.</p>)}
      {srcs.filter((s) => s.stale).map((s) => <p key={s.id} className="k-meta" data-stale><Icon name="clock" />{s.name}: luku on {s.fetched}:ltä, uudempaa ei saatu; tahti on laskettu siitä.</p>)}
    </div>
  );
}

/** A window's use bar with the direction's mark at the elapsed-time position. */
function Bar({ src, w, dir }: { src: Src; w: Win; dir: Dir }) {
  const p = paceOf(w);
  const judged = p.band !== "full" && p.band !== "early";
  const out = judged && !!p.out;
  const t = w.pct >= 100 && forSrc(src).kind === "carry" ? "near" : out && dir === "over" ? "ok" : paceTone(p);
  const end = Math.min(p.proj ?? w.pct, 100);
  return (
    <span className="k-bar" data-tone={t} data-dir={dir} data-mark={judged || undefined} data-out={out || undefined} style={judged ? ({ "--at": `${p.passed}%` } as CSSProperties) : undefined}
      role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={w.pct} aria-label={`${src.name}: ${w.label}, käytetty`}>
      {judged && dir === "proj" && end > w.pct + 1 && (
        <span className="k-proj" data-out={out || undefined} style={{ insetInlineStart: `${w.pct}%`, inlineSize: `${end - w.pct}%` }} />
      )}
      <span className="k-fill" data-over={out && dir === "over" ? "" : undefined}
        style={{ inlineSize: `${Math.min(w.pct, 100)}%`, ...(out && dir === "over" ? ({ "--atf": `${(p.passed / w.pct) * 100}%` } as CSSProperties) : {}) }} />
      {judged && <span className="k-hair" data-band={p.band} data-pass={out && dir === "pass" ? "" : undefined} />}
    </span>
  );
}

/** One window: the use bar and the pace, the direction's way. */
function WinRow({ src, w, dir, followed, compact }: { src: Src; w: Win; dir: Dir; followed?: boolean; compact?: boolean }) {
  const p = paceOf(w);
  const hurry = !!p.out;
  const reset = `${w.pct >= 100 ? "Aukeaa" : "Uusiutuu"} ${w.reset}`;
  return (
    <li data-band={p.band} data-followed={followed || undefined}>
      <span className="k-wl">{w.label}{followed && <span className="k-follow" title="Tilivalikon rengas näyttää tämän jakson">renkaassa</span>}</span>
      <span className="k-bars">
        <Bar src={src} w={w} dir={dir} />
      </span>
      <span className="k-wp">{w.pct >= 100 ? "Täynnä" : pctText(w.pct)}{dir === "time" && hurry && <span className="k-at" data-soon={p.soon || undefined}>loppuu {atShort(p.fullAt!)}</span>}</span>
        <span className="k-wr">
          {reset}
          {p.band !== "full" && ` · aikaa kulunut ${pctText(p.passed)}`}
          {p.band === "early" && " · jakso alkoi juuri"}
          {hurry && <span className="k-warn" data-band={p.band}>Kuluu ajan tahtia nopeammin: loppuu {about(p.fullAt!)}, {span(p.early!)} ennen uusiutumista.</span>}
        </span>
    </li>
  );
}
function SrcCard({ src, dir, rule, focus, shown, toggle, refresh, relogin }: {
  src: Src; dir: Dir; rule: Follow; focus: boolean; shown?: boolean; toggle?: () => void; refresh: () => void; relogin: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: "center" });
  }, [focus]);
  const carry = carryLine(src);
  const uses = models.filter((m) => m.src === src.id).map((m) => m.short).join(", ");
  const p = follow(src, rule);
  return (
    <section ref={ref} className="k-card" data-src={src.id} data-focus={focus || undefined} data-out={src.signedOut || undefined} id={`card-${src.id}`}>
      <header>
        {src.kind === "sub" ? <Ring src={src} size={36} dir={dir} rule={rule} /> : <Mark id={src.id} />}
        <span className="k-title"><strong>{src.name}</strong><span className="k-plan">{src.plan}</span></span>
        <span className="k-uses">{uses}</span>
        {toggle && (
          <label className="k-show">
            <input type="checkbox" data-menu-toggle={src.id} checked={!!shown} onChange={toggle} />
            Tilivalikossa
          </label>
        )}
      </header>
      {src.windows.length > 0 && <ul className="k-wins">{src.windows.map((w) => <WinRow key={w.id} src={src} w={w} dir={dir} followed={src.windows.length > 1 && p?.win.id === w.id} />)}</ul>}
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

const legend: Record<Dir, string> = {
  over: "Ohut viiva renkaassa ja palkissa on kohta, jossa käytön pitäisi olla, jos jakso kuluisi tasaisesti. Jos käyttö menee viivan ohi niin paljon, että kiintiö loppuu ennen uusiutumista, viivan ohittava osa on oranssi.",
  pass: "Ohut viiva renkaassa ja palkissa on kohta, jossa käytön pitäisi olla, jos jakso kuluisi tasaisesti. Kun kiintiö tällä tahdilla loppuu ennen uusiutumista, kaari muuttuu oranssiksi ja viiva leikkaa sen läpi oranssilla kärjellä.",
  proj: "Ohut viiva renkaassa ja palkissa on kohta, jossa käytön pitäisi olla, jos jakso kuluisi tasaisesti. Haalea jatke näyttää, mihin käyttö tällä tahdilla päätyy uusiutumiseen mennessä; oranssi jatke sulkee renkaan: kiintiö loppuu ennen uusiutumista.",
  time: "Ohut viiva renkaassa ja palkissa on kohta, jossa käytön pitäisi olla, jos jakso kuluisi tasaisesti. Kun kiintiö tällä tahdilla loppuu ennen uusiutumista, kaari on oranssi ja sen alla lukee, milloin se loppuu.",
};

function UsagePage({ dir, rule, srcs, focus, shown, toggle, back, refresh, relogin }: {
  dir: Dir; rule: Follow; srcs: Src[]; focus: SrcId | null; shown: Set<SrcId>; toggle: (id: SrcId) => void; back: () => void; refresh: () => void; relogin: () => void;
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
            <Glance srcs={srcs} rule={rule} />
            <h3 className="s-h3 k-group">Tilaukset</h3>
            <div className="k-cards">{subs.map((s) => <SrcCard key={s.id} src={s} dir={dir} rule={rule} focus={focus === s.id} shown={shown.has(s.id)} toggle={() => toggle(s.id)} refresh={refresh} relogin={relogin} />)}</div>
            <p className="k-meta k-legend">
              {legend[dir]}
              {rule === "hurry" ? " Rengas seuraa sitä jaksoa, joka on eniten tahtiaan edellä; tasatilanteessa viikkoa." : " Rengas seuraa aina viikkoa (tai tiukinta pitkää jaksoa); 5 tunnin jakso näkyy renkaassa vain täynnä."}
            </p>
            <h3 className="s-h3 k-group">API-avaimet</h3>
            <p className="k-meta">Avaimilla ei ole jaksoja, joten niille ei ole rengasta tilivalikossa.</p>
            <div className="k-cards">{keys.map((s) => <SrcCard key={s.id} src={s} dir={dir} rule={rule} focus={focus === s.id} refresh={refresh} relogin={relogin} />)}</div>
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

/* ---------- Näyte: every band side by side, in every theme ---------- */

/** One Claude week per band; 46 % of the week has passed except in "early". */
/** One Claude week per band, the warning cases first. 46 % of the week has
 * passed except where the band needs another moment. */
const bands: { id: string; label: string; pct: number; left: number }[] = [
  { id: "runout", label: "Loppuu ennen uusiutumista", pct: 92, left: 40 },
  { id: "far", label: "Paljon tahtia nopeammin", pct: 75, left: 91 },
  { id: "ahead", label: "Tahtia nopeammin", pct: 58, left: 91 },
  { id: "full", label: "Täynnä", pct: 100, left: 22 },
  { id: "on", label: "Tahdissa", pct: 49, left: 91 },
  { id: "late", label: "Lähes käytetty, mutta riittää", pct: 86, left: 17 },
  { id: "behind", label: "Riittää hyvin", pct: 22, left: 91 },
  { id: "early", label: "Jakso alkoi juuri", pct: 6, left: 160 },
];
function bandSrc(base: Src, b: (typeof bands)[number]): Src {
  const w = { ...base.windows[1], pct: b.pct, left: b.left };
  return { ...base, stale: false, windows: [w] };
}
function Specimen({ dir, base }: { dir: Dir; base: Src }) {
  const themes = [["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]] as const;
  return (
    <div className="k-settings">
      <section className="s-page n-page">
        <h2>Kun kiintiö loppuu ennen aikaa</h2>
        <p className="k-meta">Sama viikkojakso eri tilanteissa, varoitukset ensin: kolme ylintä kuluvat ajan tahtia nopeammin ja loppuvat ennen uusiutumista. Muut ovat rauhallisia; lähes käytetty mutta tahdissa pysyvä viikko ei ole varoitus. Rengas 24 px kuten tilivalikossa (ja suurennettuna), 36 px kuten Käyttö-sivun kortissa, ja kortin palkki. Täynnä ja juuri alkaneessa jaksossa viivaa ei ole, koska tahtia ei arvioida.</p>
        <div className="n-themes">
          {themes.map(([id, label]) => (
            <div key={id} className="n-theme" data-theme={id}>
              <h3 className="s-h3">{label}</h3>
              <ul className="n-rows">
                {bands.map((b) => {
                  const src = bandSrc(base, b);
                  const p = paceOf(src.windows[0]);
                  return (
                    <li key={b.id} data-band={b.id} data-out={p.out || undefined}>
                      <span className="n-label">{b.label} <small>{b.pct >= 100 ? "· täynnä" : `· käytetty ${b.pct} %, aikaa kulunut ${p.passed} %${p.out ? `, loppuu ${about(p.fullAt!)}` : ""}`}</small></span>
                      <span className="n-ring"><MenuRing src={src} dir={dir} rule="hurry" /></span>
                      <span className="n-zoom"><Ring src={src} size={24} dir={dir} rule="hurry" /></span>
                      <span className="n-ring"><Ring src={src} size={36} dir={dir} rule="hurry" /></span>
                      <span className="n-bar"><Bar src={src} w={src.windows[0]} dir={dir} /></span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------- Kohdassa: the rings are the Käyttö item ---------- */

/** A projected moment in a menu line: "n. 14.20", "huomenna n. 13.40", "la 19.12.". */
const when = (t: string) =>
  t.startsWith("tänään klo ") ? `n. ${t.slice(11)}` : t.startsWith("huomenna klo ") ? `huomenna n. ${t.slice(13)}` : t.replace(/ klo .*$/, "");

type Flag = "full" | "carry" | "out" | "pace";
/** The subscription that most deserves a look, or none when all is well.
 * Far ahead of pace counts: it will run out before it renews. */
function pressing(srcs: Src[], rule: Follow, also: Flag[] = ["full", "carry", "out", "pace"]): Src | undefined {
  const rank = (src: Src) => {
    const s = forSrc(src);
    const p = follow(src, rule);
    if (s.kind === "full" && also.includes("full")) return 400;
    if (s.kind === "carry" && also.includes("carry")) return 300;
    if (s.kind === "out" && also.includes("out")) return 250;
    // Runs out before it renews; the sooner, the higher.
    if (p?.out && also.includes("pace")) return 100 + (p.soon ? 100 : 0) + Math.max(0, 99 - p.toFull!);
    return 0;
  };
  let top: Src | undefined;
  for (const s of srcs) if (rank(s) > (top ? rank(top) : 0)) top = s;
  return top;
}

/** The second line of the item: only when something needs attention. */
function itemNote(srcs: Src[], dir: Dir, rule: Follow): { text: string; t: string; clockIcon?: boolean } | undefined {
  const p = pressing(srcs, rule);
  const s = p && forSrc(p);
  const pc = p && follow(p, rule);
  if (p && s) {
    if (p.signedOut) return { text: `${p.name}: kirjaudu uudelleen`, t: "out" };
    if (s.kind === "full") return { text: `${p.name} täynnä, aukeaa ${clock(s.win.reset)}`, t: "full" };
    if (s.kind === "carry") return { text: `${p.name} jatkuu ${s.unit === "credits" ? "krediiteillä" : "lisäkäytöllä"}`, t: "near" };
    if (pc?.out) return { text: `${p.name}: ${winName(pc.win)} loppuu ${when(pc.fullAt!)}`, t: "near" };
  }
  const stale = srcs.find((x) => x.stale);
  if (stale) return { text: `${stale.name}: tieto ${stale.fetched}`, t: "stale", clockIcon: true };
  return undefined;
}

/** The 24 px ring as the menu shows it; Kellonaika writes the run-out
 * moment under the ring that will run out. */
function MenuRing({ src, dir, rule }: { src: Src; dir: Dir; rule: Follow }) {
  const p = follow(src, rule);
  return (
    <span className="m6-ring" aria-hidden="true">
      <Ring src={src} size={24} dir={dir} rule={rule} />
      {dir === "time" && p?.out && <span className="m8-at" data-soon={p.soon || undefined}>{atShort(p.fullAt!)}</span>}
    </span>
  );
}

function UsageItemRings({ srcs, dir, rule }: { srcs: Src[]; dir: Dir; rule: Follow }) {
  const note = itemNote(srcs, dir, rule);
  return (
    <>
      <span className="m2-rings" data-dir={dir}>
        {srcs.map((x) => (
          <HoverTip key={x.id} src={x} dir={dir} rule={rule}>
            <MenuRing src={x} dir={dir} rule={rule} />
          </HoverTip>
        ))}
      </span>
      {note && (
        <span className="m2-note" data-tone={note.t}>
          {note.clockIcon && <Icon name="clock" />}
          {note.text}
        </span>
      )}
    </>
  );
}

/* ---------- The account menu: production Menu and its quick choices ---------- */

function AccountMenu({ dir, rule, srcs, open, mark, phone }: {
  dir: Dir; rule: Follow; srcs: Src[]; open: (id: SrcId | null) => void; mark: boolean; phone: boolean;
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
  const flag = mark ? pressing(srcs, rule, ["full", "carry", "pace"]) : undefined;
  const flagText = flag && (forSrc(flag).kind === "full" || forSrc(flag).kind === "carry" ? `${flag.name} täynnä` : `${flag.name} loppuu ennen uusiutumista`);
  const themes: { id: Theme; label: string; icon: "system" | "sun" | "moon" | "contrast" }[] = [
    { id: "system", label: t.themeSystem, icon: "system" },
    { id: "light", label: t.themeLight, icon: "sun" },
    { id: "dark", label: t.themeDark, icon: "moon" },
    { id: "contrast", label: t.themeContrast, icon: "contrast" },
  ];
  const lead = pressing(srcs, rule)?.id ?? null;
  type Item = Parameters<typeof Menu>[0]["items"][number];
  // Production's item takes a string description; the round puts rings
  // there, which is the one prop the implementation would widen.
  const usage: Item = { id: "usage", label: `Käyttö. ${srcs.map((x) => says(x, rule)).join(". ")}`, displayLabel: "Käyttö", icon: <Gauge />, section: "Käyttö", description: (<UsageItemRings srcs={srcs} dir={dir} rule={rule} />) as unknown as string };
  const items: Item[] = [
    { id: "settings", label: t.settings, icon: <Icon name="gear" />, section: t.groupPages },
    { id: "administration", label: t.administration, icon: <Icon name="server" />, section: t.groupPages },
    usage,
    { id: "feedback", label: t.feedback, icon: <Icon name="message" />, section: t.groupHelp },
    { id: "logout", label: t.logout, icon: <Icon name="logout" />, danger: true },
  ];
  return (
    <div className="ah-account-shelf" data-account-controls data-dir={dir}>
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
            {flag && <span className="m-namemark" data-testid="quota-name-mark"><Ring src={flag} size={18} dir={dir} rule={rule} bare /></span>}
          </span>
        }
        heading={
          <>
            <AccountIdentity profile={profile} />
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
          if (id === "usage") go(lead);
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
  const dir = dirs[v];
  const navigate = useNavigate();
  const phone = usePhone();
  const [sc, setSc] = useState<ScenarioId>("runout");
  const [view, setView] = useState<"chat" | "usage" | "specimen">("specimen");
  const [focus, setFocus] = useState<SrcId | null>(null);
  const [narrowPick, setNarrow] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const [relogged, setRelogged] = useState(false);
  const [shown, setShown] = useState<Set<SrcId>>(() => new Set(subsOrder));
  const [draft, setDraft] = useState("");
  const [mark, setMark] = useState(false);
  const [rule, setRule] = useState<Follow>("hurry");
  const narrow = narrowPick && !phone;
  const data = scenario(sc);
  const all = Object.fromEntries(
    Object.entries(data.srcs).map(([k, s]) => {
      let x = refreshed && s.stale ? { ...s, stale: false, fetched: "klo 12.00" } : s;
      if (relogged && x.signedOut) x = { ...scenario("behind").srcs[k as SrcId], fetched: "klo 12.00" };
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
  // The composer's line: full, carried on, or running out before it renews.
  const pace = follow(all.claude, "hurry");
  const hint =
    s.kind === "full" || s.kind === "carry" || pace?.out ? (
      <p className="k-hint" data-tone={s.kind === "full" ? "full" : "near"} role="status">
        <span>{model.short}: {s.kind === "full" ? `täynnä, aukeaa ${s.win.reset}.` : s.kind === "carry" ? "jatkuu lisäkäytöllä." : `${winName(pace!.win)} loppuu tällä tahdilla ${about(pace!.fullAt!)}, ${span(pace!.early!)} ennen uusiutumista.`}</span>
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
        sessionActions={<AccountMenu dir={dir} rule={rule} srcs={ringSrcs} open={openUsage} mark={mark} phone={phone} />}
      >
        {["kotisivu", "verkkokauppa", "varasto"].map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />)}
      </WorkspaceRail>
    </div>
  );
  const main = view === "specimen" ? <Specimen dir={dir} base={scenario("behind").srcs.claude} /> : view === "usage"
    ? <UsagePage dir={dir} rule={rule} srcs={srcs} focus={focus} shown={shown}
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
          <button id="to-specimen" type="button" aria-pressed={view === "specimen"} title="Varoitus ja rauhalliset tilat kaikissa teemoissa rinnakkain" onClick={() => { setView("specimen"); navigate("/settings/kaytto"); }}>Näyte</button>
          <span className="lab-sep" />
          <span className="lab-l">Sivupalkki</span>
          <button id="wide" type="button" aria-pressed={!narrowPick} onClick={() => setNarrow(false)}>Leveä</button>
          <button id="narrow" type="button" aria-pressed={narrowPick} onClick={() => setNarrow(true)}>Kapea</button>
          <button id="drawer" type="button" title="Puhelimessa avaa sivupalkin laatikon" onClick={openDrawer}>Avaa valikko (puhelin)</button>
          <span className="lab-sep" />
          <span className="lab-l">Nimessä</span>
          <button id="mark-off" type="button" aria-pressed={!mark} onClick={() => setMark(false)}>Ei merkkiä</button>
          <button id="mark-on" type="button" aria-pressed={mark} title="Pieni rengas nimen kohdalla vain, kun tilaus on täynnä tai loppuu ennen uusiutumista" onClick={() => setMark(true)}>Rengas kun loppuu</button>
          <span className="lab-sep" />
          <span className="lab-l">Tahti seuraa</span>
          <button id="follow-hurry" type="button" aria-pressed={rule === "hurry"} title="Sitä jaksoa, joka on eniten tahtiaan edellä" onClick={() => setRule("hurry")}>Kiireisintä</button>
          <button id="follow-week" type="button" aria-pressed={rule === "week"} title="Aina viikkoa; 5 tuntia vain täynnä" onClick={() => setRule("week")}>Viikkoa</button>
          <span className="lab-sep" />
          <span className="lab-l">Tilanne</span>
          {scenarios.map(([id, label]) => (
            <button key={id} id={`s-${id}`} type="button" aria-pressed={sc === id} onClick={() => pick(id)}>{label}</button>
          ))}
        </div>
      </div>
      <AppShell mobileTitle={view === "usage" ? "Käyttö" : view === "specimen" ? "Näyte" : "Kassasivun virheilmoitukset"} navigationBadge={1} rail={rail} main={main} />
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

