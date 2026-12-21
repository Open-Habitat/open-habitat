import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { adminOrganisations, type MsLevelId } from "../../../../web/src/app/microsoftOrganisations";
import type { AppChange, IntegrationApps } from "../../../../web/src/app/serverIntegrations";
import { AccountShelf } from "../../../../web/src/components/Account";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { type MsKind, type MsLevel, msLevels } from "../../../../web/src/components/MicrosoftLevels";
import { AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { organisationName } from "../../../../web/src/components/MicrosoftOrganisations";
import { ServerIntegrations } from "../../../../web/src/components/ServerIntegrations";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { liveText, setPersonalLanguage } from "../../../../web/src/i18n";
import { microsoftLevelsText } from "../../../../web/src/text/microsoftLevels";
import { type Lang, TEXT, type Text } from "./text";
import { app, NAMES, ORG, PROVIDERS, SCENES, type SceneId, type Stop, sectionOf, tenant } from "./world";
import "./round.css";

export const title = "Microsoft 365: mitä on tallessa – kierros 1";
export const check = {
  ready: '[data-testid="si-row-microsoft"][data-settled]',
  clicks: [
    ["#s-taso", "#s-kesken", "#s-nimi", "#s-nimeton", "#s-rajattu", "#s-muunnettu", "#s-sekaisin", "#s-lista"],
    ["#s-taso", "#s-kesken", "#s-nimi", "#s-nimeton", "#s-rajattu", "#s-muunnettu", "#s-sekaisin", "#s-lista"],
  ],
};

// Production ServerIntegrations and its Levels dialog run unchanged: the
// round reads where the dialog is from its DOM and places its own parts into
// it. Saving is synthetic; nothing leaves the page.

const ltx = liveText(microsoftLevelsText);
const LEVELS = msLevels.map((m) => m.id);
const noop = () => {};
const q = (testId: string) => document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
const input = (testId: string) => { const el = q(testId); return (el instanceof HTMLInputElement ? el : el?.querySelector("input")) as HTMLInputElement | null | undefined; };

/* ---------- where production's dialog is ---------- */

type Guide = {
  open: boolean; page: "start" | "walk"; kind: MsKind;
  /** Levels ticked or being walked, not necessarily saved. */
  picked: MsLevel[];
  level?: MsLevel; step?: string; stepName?: string; part?: string; partName?: string;
  org?: string; just: boolean;
};
const CLOSED: Guide = { open: false, page: "start", kind: "own", picked: [], just: false };
function readGuide(prev: Guide): Guide {
  const d = q("ml-dialog");
  // A walk closed half way stays in production's memory; so does it here.
  if (!d) return prev.page === "walk" ? { ...prev, open: false } : CLOSED;
  const page = d.dataset.page as Guide["page"], kind = d.dataset.kind as MsKind;
  if (page === "start") return { open: true, page, kind, picked: LEVELS.filter((l) => input(`ml-pick-${l}`)?.checked), just: !!q("ml-just") };
  const name = q("ml-stepname"), panel = q("ml-panel");
  return {
    open: true, page, kind, just: false,
    picked: LEVELS.filter((l) => q(`ml-rail-${l}`)),
    level: name?.dataset.level as MsLevel, step: name?.dataset.step, stepName: name?.lastChild?.textContent?.trim(),
    part: panel?.dataset.part?.split(".")[2], partName: panel?.getAttribute("aria-label") ?? undefined,
    org: input("ml-field-org")?.value ?? (prev.page === "walk" ? prev.org : undefined),
  };
}
function useGuide() {
  const [guide, setGuide] = useState(CLOSED);
  const last = useRef(CLOSED);
  useEffect(() => {
    const f = () => {
      const next = readGuide(last.current);
      if (JSON.stringify(next) === JSON.stringify(last.current)) return;
      last.current = next;
      setGuide(next);
    };
    f();
    const o = new MutationObserver(f);
    o.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    const late = () => setTimeout(f);
    document.addEventListener("input", late);
    document.addEventListener("change", late);
    return () => { o.disconnect(); document.removeEventListener("input", late); document.removeEventListener("change", late); };
  }, []);
  return guide;
}

/** Renders its children beside or inside a production element, following it as it remounts. */
function Slot({ at, where, className, children }: { at: string; where: "append" | "prepend" | "before" | "after"; className: string; children: ReactNode }) {
  const [node] = useState(() => document.createElement("div"));
  useLayoutEffect(() => {
    node.className = className;
    const place = () => {
      const t = document.querySelector(at);
      if (!t) return node.remove();
      const ok = where === "append" ? t.lastElementChild === node : where === "prepend" ? t.firstElementChild === node
        : where === "before" ? t.previousElementSibling === node : t.nextElementSibling === node;
      if (!ok) t[where](node);
    };
    place();
    const o = new MutationObserver(place);
    o.observe(document.body, { childList: true, subtree: true });
    return () => { o.disconnect(); node.remove(); };
  }, [at, where, className, node]);
  return createPortal(children, node);
}

/* ---------- what the server holds, in the four words both directions share ---------- */

type Facts = { kinds: MsKind[]; approvals: string[] };
function factsOf(apps: IntegrationApps, l: MsLevel): Facts {
  const has = (k: MsKind) => apps.apps.some((a) => a.provider === sectionOf(k, l) && a.usable);
  return {
    kinds: (["own", "shared"] as const).filter(has),
    approvals: has("shared") ? others(apps).filter((o) => o.links.some((x) => x.level === (l as MsLevelId))).map((o) => organisationName(o)) : [],
  };
}
const others = (apps: IntegrationApps) => adminOrganisations(apps).filter((o) => !o.own);
const ownerOf = (apps: IntegrationApps) => apps.apps.find((a) => a.provider.startsWith("microsoft"))?.tenant_id;
const ownLabel = (apps: IntegrationApps) => apps.tenants.find((t) => t.tenant_id === ownerOf(apps))?.label;
const ownMissing = (apps: IntegrationApps) => apps.apps.some((a) => a.provider.startsWith("microsoft_shared")) && !ownLabel(apps);
const isSaved = (apps: IntegrationApps, kind: MsKind, l: MsLevel) => factsOf(apps, l).kinds.includes(kind);
const list = (names: string[], t: Text) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + t.and + names.at(-1);

function Line({ icon, tone, children }: { icon: IconName; tone?: "ok" | "warn" | "now"; children: ReactNode }) {
  return <p className="ms-line" data-tone={tone}><Icon name={icon} /><span>{children}</span></p>;
}
/** What Habitat cannot know, said once for a set of approvals. */
function Unknown({ approvals, t }: { approvals: string[]; t: Text }) {
  return <>{approvals.length > 0 && <Line icon="question">{t.approval(list(approvals, t))}</Line>}<Line icon="question">{t.untested}</Line></>;
}

/** The heading Entra shows on the page a guide item is about. */
function entraHeading(step?: string, part?: string): string | undefined {
  if (part === "new" || part === "find") return "App registrations";
  if (step === "register") return part === "done" || part === "publisher" ? undefined : "Register an application";
  if (step === "convert") return part === "publisher" ? "Branding & properties" : "Authentication (Preview)";
  if (step === "public") return "Authentication (Preview)";
  if (step === "permissions" || part === "grant") return "API permissions";
  if (step === "consent") return "Overview";
  return undefined;
}
// The items where the guide moves to another Entra page.
const ARRIVALS = ["register.new", "register.name", "convert.find", "convert.accounts", "convert.publisher", "public.auth", "permissions.menu", "consent.grant", "consent.client"];

/* ---------- direction 1: on the row and in each step ---------- */

function RowResult({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const saved = LEVELS.map((l) => ({ l, ...factsOf(apps, l) })).filter((x) => x.kinds.length);
  const approvals = [...new Set(saved.flatMap((x) => x.approvals))];
  const half = g.page === "walk" && !g.open && g.level && !isSaved(apps, g.kind, g.level);
  return (
    <div className="ms-row" data-testid="ms-row">
      {saved.length > 0 && <Line icon="check" tone="ok"><strong>{t.rowSaved}</strong> {saved.map((x) => `${ltx.short[x.l]} (${x.kinds.map((k) => t[k]).join(" + ")})`).join(", ")} · {t.rowListed(apps.tenants.length)}</Line>}
      {ownMissing(apps) && <Line icon="warning" tone="warn">{t.ownMissing}</Line>}
      {saved.length > 0 && <Unknown approvals={approvals} t={t} />}
      {half && g.level && <Line icon="clock" tone="now">{t.rowOpen(ltx.short[g.level], g.stepName ?? "")}</Line>}
    </div>
  );
}

function StartCost({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const n = g.picked.filter((l) => !isSaved(apps, g.kind, l)).length, o = others(apps).length;
  return <p className="ml-quiet ms-cost" data-testid="ms-cost">{t.cost}{g.kind === "shared" && n > 0 && o > 0 && <> <strong>{t.costNow(n, o)}</strong></>}</p>;
}

function CopyId({ id, name, t }: { id: string; name: string; t: Text }) {
  const [done, setDone] = useState(false);
  return (
    <ControlButton size="row" variant="quiet" presentation="icon" aria-label={t.copyId(name)}
      onPress={() => { void navigator.clipboard?.writeText(id).catch(noop); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      <Icon name={done ? "check" : "copy"} />
    </ControlButton>
  );
}
function Directories({ apps, t }: { apps: IntegrationApps; t: Text }) {
  return (
    <ul className="ms-dirs">
      {apps.tenants.map((o) => <li key={o.tenant_id}><span>{o.label}<code>{o.tenant_id}</code></span><CopyId id={o.tenant_id} name={o.label} t={t} /></li>)}
    </ul>
  );
}

/** What this item saves or leaves to Entra, said at the item itself. */
function StepNotes({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const l = g.level;
  if (!l || !g.open || g.page !== "walk") return null;
  const heading = ARRIVALS.includes(`${g.step}.${g.part}`) ? entraHeading(g.step, g.part) : undefined;
  const label = ownLabel(apps), done = isSaved(apps, g.kind, l);
  const away = g.kind === "shared" ? others(apps).map((o) => organisationName(o)) : [];
  const panel = '[data-testid="ml-panel"]';
  return (
    <>
      {heading && <Slot at={panel} where="before" className="ms-slot"><Line icon="search">{t.heading(heading).map((x, i) => (i === 1 ? <em key={x}>{x}</em> : x))}</Line></Slot>}
      {g.part === "publisher" && <Slot at={`${panel} .ml-idfield, [data-testid="ml-org-known"]`} where="after" className="ms-slot"><Line icon="server">{label ? t.nameKnown : t.nameNew}</Line></Slot>}
      {g.part === "tenants" && apps.tenants.length > 0 && <Slot at={`${panel} > .ml-act`} where="after" className="ms-box"><p>{t.tenantsLead}</p><Directories apps={apps} t={t} /></Slot>}
      {(g.part === "ids" || g.part === "tenant") && (
        <Slot at={panel} where="before" className="ms-box">
          <h3>{done ? t.savedNow : t.whenSaved}</h3>
          {done ? <Line icon="check" tone="ok">{ltx.short[l]}, {t[g.kind]}: {t.saved}</Line> : <Line icon="server">{t.willSave(ltx.short[l], t[g.kind])}</Line>}
          {g.kind === "shared" && (label ? <Line icon="check" tone="ok">{t.onList(label)}</Line> : <Line icon={done ? "warning" : "plus"} tone={done ? "warn" : undefined}>{done ? t.ownMissing : t.willList(g.org ?? "")}</Line>)}
          <h3>{t.after}</h3>
          <Unknown approvals={away} t={t} />
        </Slot>
      )}
    </>
  );
}

function Local({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const approvals = [...new Set(LEVELS.flatMap((l) => (isSaved(apps, g.kind, l) ? factsOf(apps, l).approvals : [])))];
  return (
    <>
      <Slot at='[data-testid="si-row-microsoft"] .ah-people-person' where="append" className="ms-slot"><RowResult apps={apps} g={g} t={t} /></Slot>
      <Slot at=".ml-lead > .ml-act" where="after" className="ms-slot"><StartCost apps={apps} g={g} t={t} /></Slot>
      {g.just && <Slot at='[data-testid="ml-just"]' where="after" className="ms-slot"><div className="ms-stack"><Unknown approvals={g.kind === "shared" ? approvals : []} t={t} /></div></Slot>}
      <StepNotes apps={apps} g={g} t={t} />
    </>
  );
}

/* ---------- direction 2: one summary, in the same place throughout ---------- */

function useNarrow() {
  const [m] = useState(() => matchMedia("(max-width: 1000px)"));
  const [on, set] = useState(m.matches);
  useEffect(() => { const f = () => set(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [m]);
  return on;
}

function LevelFacts({ apps, g, l, t, onRemove }: { apps: IntegrationApps; g: Guide; l: MsLevel; t: Text; onRemove: (k: MsKind, l: MsLevel) => void }) {
  const f = factsOf(apps, l);
  const pending = g.picked.includes(l) && !f.kinds.includes(g.kind);
  const now = g.page === "walk" && g.level === l;
  const heading = now ? entraHeading(g.step, g.part) : undefined;
  return (
    <li data-now={now || undefined} data-idle={(!f.kinds.length && !pending) || undefined} data-testid={`ms-level-${l}`}>
      <h4>{ltx.short[l]}{!f.kinds.length && !pending && <small>{t.notPicked}</small>}</h4>
      {f.kinds.map((k) => (
        <div className="ms-app" key={k}>
          <Line icon="check" tone="ok">{t[k]}: <strong>{t.saved}</strong></Line>
          {g.page === "start" && <ControlButton size="row" variant="quiet" presentation="icon" aria-label={t.remove(ltx.short[l], t[k])} onPress={() => onRemove(k, l)}><Icon name="trash" /></ControlButton>}
        </div>
      ))}
      {pending && <Line icon={now ? "clock" : "plus"} tone="now">{t[g.kind]}: <strong>{now ? t.under(g.stepName ?? "") : g.page === "start" ? t.ticked : t.picked}</strong></Line>}
      {heading && <Line icon="search">{t.entraPage}: <em>{heading}</em></Line>}
      {f.kinds.length > 0 && <Unknown approvals={f.approvals} t={t} />}
    </li>
  );
}

function Summary({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const narrow = useNarrow();
  const [toggled, setToggled] = useState<{ page: string; open: boolean }>();
  // On a phone the summary folds to one line while the guide is walked.
  const open = !narrow || (toggled?.page === g.page ? toggled.open : g.page === "start");
  const saved = LEVELS.filter((l) => factsOf(apps, l).kinds.length).length;
  const waiting = g.picked.filter((l) => !isSaved(apps, g.kind, l));
  const approvals = g.kind === "shared" ? waiting.length * others(apps).length : 0;
  const remove = async (k: MsKind, l: MsLevel) => {
    q("ml-kind")?.querySelectorAll<HTMLElement>('[role="radio"], button, input')[k === "own" ? 0 : 1]?.click();
    (await until(() => q(`ml-remove-${l}`)))?.click();
  };
  const head = <><span>{t.title}</span><small>{t.summaryLine(saved, g.page === "walk" ? waiting.length : 0)}</small></>;
  return (
    <aside className="ms-summary" data-testid="ms-summary" aria-label={t.title}>
      {narrow
        ? <button type="button" className="ms-sumhead" data-testid="ms-toggle" aria-expanded={open} onClick={() => setToggled({ page: g.page, open: !open })}>{head}<Icon name={open ? "up" : "down"} /></button>
        : <h3 className="ms-sumhead">{head}</h3>}
      {open && (
        <div className="ms-sumbody">
          <ul className="ms-levels">{LEVELS.map((l) => <LevelFacts key={l} apps={apps} g={g} l={l} t={t} onRemove={(k, x) => void remove(k, x)} />)}</ul>
          {approvals > 0 && <p className="ms-cost">{t.cost} <strong>{t.costNow(waiting.length, others(apps).length)}</strong></p>}
          <div className="ms-orgs">
            <h4>{t.orgs}</h4>
            {ownMissing(apps) && <Line icon="warning" tone="warn">{t.ownMissing}</Line>}
            {apps.tenants.length ? <Directories apps={apps} t={t} /> : !ownMissing(apps) && <p className="ms-quiet">{t.orgsEmpty}</p>}
            <p className="ms-quiet">{t.orgsNote}</p>
          </div>
        </div>
      )}
    </aside>
  );
}
function Persistent({ apps, g, t }: { apps: IntegrationApps; g: Guide; t: Text }) {
  const narrow = useNarrow();
  if (!g.open) return null;
  return narrow && g.page === "start"
    ? <Slot key="in" at='[data-testid="ml-start"]' where="prepend" className="ms-slot"><Summary apps={apps} g={g} t={t} /></Slot>
    : <Slot key="beside" at='[data-testid="ml-dialog"] > h2, [data-testid="ml-dialog"] > [slot="title"]' where="after" className="ms-aside"><Summary apps={apps} g={g} t={t} /></Slot>;
}

/* ---------- bringing production's dialog to a scene ---------- */

async function until<T>(f: () => T | null | undefined | false, ms = 3000): Promise<T | undefined> {
  for (let i = 0; i < ms / 20; i++) {
    const v = f();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 20));
  }
  return undefined;
}
const pause = () => new Promise((r) => setTimeout(r, 30));
async function drive(stop: Stop, peek: boolean, live: () => boolean) {
  const openLevels = async () => { (await until(() => q("si-setup-microsoft")))?.click(); await until(() => q("ml-dialog")); };
  if (stop.at === "rest") { if (peek) await openLevels(); return; }
  await openLevels();
  // A server with only own apps opens on them; these scenes convert.
  if (live() && q("ml-dialog")?.dataset.kind === "own") {
    const o = q("ml-kind")?.querySelectorAll<HTMLElement>('[role="radio"], button, input');
    o?.[1]?.click();
    await until(() => q("ml-dialog")?.dataset.kind === "shared");
  }
  for (const l of LEVELS) {
    const box = input(`ml-pick-${l}`);
    if (live() && box && box.checked !== stop.pick.includes(l)) { box.click(); await pause(); }
  }
  if (stop.at === "start") return;
  q("ml-begin")?.click();
  await until(() => q("ml-panel"));
  for (let i = 0; i < 40 && live(); i++) {
    const [step, , part] = (q("ml-panel")?.dataset.part ?? "").split(".");
    if (step === stop.step && part === stop.part) break;
    const org = input("ml-field-org");
    if (org && !org.value) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(org, stop.org ?? ORG);
      org.dispatchEvent(new Event("input", { bubbles: true }));
      await pause();
    }
    const before = q("ml-panel")?.dataset.part;
    q("ml-next")?.click();
    await until(() => q("ml-panel")?.dataset.part !== before, 1000);
  }
  if (!live()) return;
  if (stop.save) { q("ml-save")?.click(); await until(() => q("ml-refusal")); }
  if (stop.close) {
    q("ml-close")?.click();
    await until(() => !q("ml-dialog"));
    if (peek && live()) await openLevels();
  }
}

/* ---------- the page ---------- */

const keep: { scene: SceneId; lang: Lang } = { scene: "luku", lang: new URLSearchParams(location.search).get("lang") === "en" ? "en" : "fi" };
setPersonalLanguage(keep.lang);

function Rail({ t }: { t: Text }) {
  const row = { agentId: "a1", href: "/c/a1", title: t.chat, workspaceId: "w", workspaceName: t.workspace, changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: false };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{ places: [], search: { label: keep.lang === "en" ? "Search" : "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Kaisa Example", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={<section className="ah-now" aria-label={t.workspace}><h2 className="ah-rail-section-head">{t.workspace}</h2><ul><AgentNavItem {...(row as never as Parameters<typeof AgentNavItem>[0])} now={Date.now()} /></ul></section>}>
      <WorkspaceNavRow name={t.workspace} href="/workspaces/w" />
    </WorkspaceRail>
  );
}

function Scene({ d, scene, t }: { d: number; scene: SceneId; t: Text }) {
  const [apps, setApps] = useState(SCENES[scene].apps);
  const now = useRef(apps);
  const fails = useRef(Boolean(SCENES[scene].listFails));
  const g = useGuide();
  const answer = (f: (a: IntegrationApps) => IntegrationApps) => new Promise<AppChange>((r) => setTimeout(() => {
    now.current = f(now.current);
    setApps(now.current);
    r({ kind: "changed", view: now.current });
  }, 250));
  useEffect(() => {
    let on = true;
    q("si-row-microsoft")?.removeAttribute("data-settled");
    void drive(SCENES[scene].stop, d === 1, () => on).then(() => { if (on) q("si-row-microsoft")?.setAttribute("data-settled", ""); });
    return () => { on = false; };
  }, [scene, d]);
  const nav: IconName[] = ["server", "access", "plug", "disk"];
  return (
    <>
      <AppShell mobileTitle={t.settings} rail={<Rail t={t} />}
        main={<div className="ah-state">
          <section className="ah-account-settings s-page s-server-area detail">
            <nav className="s-nav" aria-label={t.area}>
              <h1>{t.area}</h1>
              <div className="s-server-links">{nav.map((icon, i) => <a key={icon} className="s-nav-i" href="#x" onClick={(e) => e.preventDefault()} aria-current={i === 2 ? "page" : undefined}><Icon name={icon} />{t.nav[i]}</a>)}</div>
            </nav>
            <div className="s-main">
              <h2>{t.nav[2]}</h2>
              <ServerIntegrations providers={PROVIDERS} apps={apps} names={NAMES} onboardingHref="#x" onRefresh={noop}
                onSave={(section, f) => answer((a) => {
                  const l = LEVELS.find((x) => sectionOf("own", x) === section || sectionOf("shared", x) === section);
                  const made = l ? app(sectionOf("own", l) === section ? "own" : "shared", l, f.client_id, f.tenant_id) : undefined;
                  return made ? { ...a, apps: [...a.apps.filter((x) => x.provider !== section), made] } : a;
                })}
                onRemove={(section) => void answer((a) => ({ ...a, apps: a.apps.filter((x) => x.provider !== section) }))}
                onTenantSet={(id, label) => {
                  // The first list write of the failing scene is refused; the retry goes through.
                  if (fails.current) { fails.current = false; return new Promise((r) => setTimeout(() => r({ kind: "refused", code: "unavailable" }), 250)); }
                  return answer((a) => ({ ...a, tenants: [...a.tenants.filter((x) => x.tenant_id !== id), tenant(id, label)] }));
                }}
                onTenantRemove={(id) => answer((a) => ({ ...a, tenants: a.tenants.filter((x) => x.tenant_id !== id) }))} />
            </div>
          </section>
        </div>} />
      {d === 0 ? <Local apps={apps} g={g} t={t} /> : <Persistent apps={apps} g={g} t={t} />}
    </>
  );
}

function App({ d }: { d: number }) {
  const [scene, setScene] = useState(keep.scene);
  const [lang, setLang] = useState(keep.lang);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [run, setRun] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const t = TEXT[lang];
  useLayoutEffect(() => {
    document.documentElement.dataset.d = String(d + 1);
    const el = bar.current;
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, [d]);
  const go = (id: SceneId) => { keep.scene = id; setScene(id); setRun((n) => n + 1); };
  const speak = (l: Lang) => { keep.lang = l; setPersonalLanguage(l); document.documentElement.lang = l; setLang(l); setRun((n) => n + 1); };
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Lab" data-react-aria-top-layer="true">
          <p className="lab-axis"><b>{t.names[d]}.</b> {t.axes[d]}</p>
          <div className="lab-row">
            <span className="lab-l">{t.scene}</span>
            {(Object.keys(SCENES) as SceneId[]).map((id) => <button key={id} id={`s-${id}`} type="button" aria-pressed={scene === id} onClick={() => go(id)}>{t.scenes[id]}</button>)}
          </div>
          <div className="lab-row">
            {(["fi", "en"] as const).map((l) => <button key={l} id={`lang-${l}`} type="button" aria-pressed={lang === l} onClick={() => speak(l)}>{l === "fi" ? "Suomi" : "English"}</button>)}
            <span className="lab-sep" />
            {(["light", "dark", "contrast"] as const).map((x) => <button key={x} id={`theme-${x}`} type="button" aria-pressed={theme === x} onClick={() => { document.documentElement.dataset.theme = x; setTheme(x); }}>{t.themes[x]}</button>)}
          </div>
        </div>
        <div className="ms-stage"><Scene key={`${scene}${lang}${run}`} d={d} scene={scene} t={t} /></div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

document.documentElement.lang = keep.lang;
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
let revision = 0;
const variants = [0, 1].map((d) => () => <App key={++revision} d={d} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
// The production dialog is modal; the review controls stay usable over it.
picker.setAttribute("data-react-aria-top-layer", "true");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + TEXT.fi.names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
});
