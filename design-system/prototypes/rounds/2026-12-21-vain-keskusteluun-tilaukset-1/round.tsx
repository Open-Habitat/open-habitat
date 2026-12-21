import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Dialog, Heading, Modal, ModalOverlay, Tooltip, TooltipTriggerStateContext } from "react-aria-components";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import registry from "../../../../runtime/core/providerregistry/routes.json";
import { canOffer, conflictingPlan, connectionPriority, groupOf, placement, regionFirst } from "../../../../web/src/app/aiConnectionRoutes";
import type { ServerAIView } from "../../../../web/src/app/serverAI";
import { accountRegionAndPlan, routeKeyFits, routeKeyPrefix, routePresentation, routeProviderLink } from "../../../../web/src/components/aiRoutePresentation";
import { ChatOnlyMark, ChatOnlyUses } from "../../../../web/src/components/ChatOnlyMark";
import { ControlButton, ExternalLink } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { LetterMark } from "../../../../web/src/components/Integrations";
import type { RegisteredModelRoute, RouteGroup } from "../../../../web/src/components/modelRoutes";
import { RouteProviderMark } from "../../../../web/src/components/ProviderMark";
import { StatusMark } from "../../../../web/src/components/Status";
import { Surface } from "../../../../web/src/components/Surface";
import { liveText, setPersonalLanguage } from "../../../../web/src/i18n";
import { accountText } from "../../../../web/src/text/account";
import { aiConnectionsText } from "../../../../web/src/text/aiConnections";
import { chatOnlyText } from "../../../../web/src/text/chatOnly";
import { piCredentialsText } from "../../../../web/src/text/piCredentials";
import { serverAIText } from "../../../../web/src/text/serverAI";
import "./round.css";

// proto-chat-only-subscriptions: where a plan's chat-only limit appears
// before the person opens the plan, in Settings > Tekoäly > Kytke tilaus.
// 1 nowhere (the dialog says it), 2 a heading over the restricted plans,
// 3 a triangle inside the plan's own button.
// The dialog and its ChatOnlyUses, the connected row's mark, the order inside
// a group and the folds are the same in all three and follow production
// (AIConnections.tsx). Plans, regions and order come from the real registry;
// texts from the production catalogues. The account state is synthetic.

export const title = "Vain keskusteluihin tilausten kytkennässä · kierros 1";
export const check = {
  ready: '[data-testid="wide"]',
  clicks: [
    ['[data-testid="wide"] [data-testid="ai-quick-kimi-code"]', '[data-testid="fill"]', '[data-testid="api-key-save"]', "#world-west", '[data-testid="wide"] [data-testid="ai-other-subscription"] summary', "#have-now"],
    ['[data-testid="wide"] [data-testid="ai-quick-qwen-token-plan"]', '[data-testid="cancel"]', "#have-some", "#have-limited", "#have-none", "#world-cn"],
    ['[data-testid="wide"] [data-testid="why-qwen-token-plan"]', '[data-testid="wide"] [data-testid="ai-quick-qwen-token-plan"]', '[data-testid="cancel"]', "#have-limited", "#have-none", "#world-west", '[data-testid="wide"] [data-testid="ai-other-subscription"] summary'],
  ],
};

setPersonalLanguage("fi");
const t = liveText(aiConnectionsText);
const txt = liveText(piCredentialsText);
const account = liveText(accountText);
const ai = liveText(serverAIText);
const chat = liveText(chatOnlyText);

type V = 0 | 1 | 2 | "today";
const NAMES = ["1 Vasta ikkunassa", "2 Oma ryhmä", "3 Kolmio napissa"];
const LINES = [
  "Napeissa ei ole merkkiä. Rajan näkee vasta, kun tilauksen avaa, ennen avaimen tallentamista.",
  "Rajatut tilaukset ovat omassa ryhmässään, ja raja lukee ryhmän otsikossa kerran.",
  "Rajatun tilauksen napissa on varoituskolmio. Selitys aukeaa osoittimella, näppäimistöllä ja koskettamalla.",
];
type World = ServerAIView["world"];
type Have = "none" | "some" | "limited";
const WORLDS: [World, string][] = [["both", "Kaikki samassa"], ["west", "Länsimaiset ensin"], ["cn", "Kiinalaiset ensin"]];
const HAVES: [Have, string][] = [["none", "Ei mitään"], ["some", "ChatGPT ja Kimi Code"], ["limited", "Kaikki rajattomat"]];
const HAVE: Record<Have, string[]> = {
  none: [],
  some: ["openai-codex", "kimi-coding"],
  // GLM and MiniMax stay on offer until both regions are connected.
  limited: ["openai-codex", "claude-bridge", "zai", "zai-coding-cn", "minimax", "minimax-cn"],
};
/** Google AI Ultra is not offered as new, as on a server without it. */
const ROUTES = (registry as unknown as RegisteredModelRoute[]).filter((r) => r.provider !== "google-ai-ultra");
const serverOf = (world: World): ServerAIView => ({ schema_version: 1, region: "global", world, routes: ROUTES });
const nameOf = (r: RegisteredModelRoute) => (r.service === "chatgpt" ? account.chatgpt : r.service === "claude" ? "Claude-tilaus" : routePresentation(r)[0]);
const exampleKey = (r: RegisteredModelRoute) => (r.key_shape === "glm" ? "esimerkkiavain.esimerkki" : `${routeKeyPrefix(r)}${"esimerkki".repeat(4)}`);

type S = { world: World; have: Have; connected: string[]; today: boolean };
const START: S = { world: "both", have: "none", connected: [], today: false };
type Editor = { route: RegisteredModelRoute; choices: RegisteredModelRoute[] };
type P = { v: V; s: S; open: (e: Editor) => void; connect: (provider: string) => void };

/* ---------- One plan's button ---------- */

function Mark({ route, size }: { route: RegisteredModelRoute; size: number }) {
  return <RouteProviderMark route={route.provider} size={size} fallback={<LetterMark mark={routePresentation(route)[1]} tone={groupOf(route) === "subscription" ? 2 : 3} small={size < 30} />} />;
}

function Quick({ route, press, describedBy }: { route: RegisteredModelRoute; press: () => void; describedBy?: string }) {
  return (
    <ControlButton className="s-ai-quick" size="row" aria-describedby={describedBy} data-testid={`ai-quick-${route.service}`} onPress={press}>
      <Mark route={route} size={22} />
      {nameOf(route)}
    </ControlButton>
  );
}

/** 3: one frame. The plan's name opens the plan; the triangle only explains.
 * The name is the one tab stop, and its focus shows the same explanation. */
function MarkedQuick({ route, press }: { route: RegisteredModelRoute; press: () => void }) {
  const [open, setOpen] = useState(false);
  const frame = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const id = useId();
  const later = (value: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(value), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !frame.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, [open]);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover help for the two buttons inside
    <span
      className="cs-plan"
      ref={frame}
      onPointerEnter={(e) => e.pointerType === "mouse" && later(true, 250)}
      onPointerLeave={(e) => e.pointerType === "mouse" && later(false, 100)}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <Quick route={route} describedBy={id} press={() => { clearTimeout(timer.current); setOpen(false); press(); }} />
      <button type="button" className="cs-why" tabIndex={-1} aria-label={`Näytä rajoitus: ${nameOf(route)}`} aria-expanded={open} data-testid={`why-${route.service}`}
        onPointerUp={(e) => { clearTimeout(timer.current); setOpen(e.pointerType === "mouse" || !open); }}>
        <Icon name="warning" />
      </button>
      <span className="cs-sr" id={id}>{chat.mark}. {chat.limit}</span>
      {/* Opened by three different means, so the state is ours, not a TooltipTrigger's. */}
      <TooltipTriggerStateContext.Provider value={{ isOpen: open, open: () => setOpen(true), close: () => setOpen(false) }}>
        <Tooltip className="cs-tip" triggerRef={frame} placement="bottom start" offset={6}>
          <strong>{chat.mark}</strong>
          {chat.limit}
        </Tooltip>
      </TooltipTriggerStateContext.Provider>
    </span>
  );
}

/* ---------- The offers: the only part that differs ---------- */

type Option = { route: RegisteredModelRoute; press: () => void };

function Plans({ v, entries }: { v: V; entries: Option[] }) {
  const id = useId();
  const row = (list: Option[]) => (
    <div className="s-ai-quicks">
      {list.map(({ route, press }) => (
        <div key={route.service}>
          {v === 2 && route.interactive_only ? <MarkedQuick route={route} press={press} /> : <Quick route={route} press={press} />}
          {v === "today" && route.interactive_only && <ChatOnlyMark />}
        </div>
      ))}
    </div>
  );
  if (v !== 1) return row(entries);
  const free = entries.filter((e) => !e.route.interactive_only);
  const limited = entries.filter((e) => e.route.interactive_only);
  return (
    <>
      {free.length > 0 && row(free)}
      {limited.length > 0 && (
        // biome-ignore lint/a11y/useSemanticElements: a named group of buttons, not a form fieldset
        <div className="cs-group" role="group" aria-labelledby={id} data-testid="chat-only-group">
          <h4 id={id}>{chat.mark}</h4>
          <p className="s-desc">{chat.limit}</p>
          {row(limited)}
        </div>
      )}
    </>
  );
}

function Offers({ v, s, group, options }: { v: V; s: S; group: RouteGroup; options: Option[] }) {
  const server = serverOf(s.world);
  const bucket = (where: string) => options.filter((o) => placement(server, o.route) === where).sort((a, b) => connectionPriority(server, a.route) - connectionPriority(server, b.route));
  const here = bucket("here");
  const other = bucket("other");
  return (
    <div className="s-ai-offers" data-testid={`ai-offers-${group}`}>
      {here.length > 0 && (
        <>
          <p className="s-desc">{group === "subscription" ? t.availableSubscriptions : t.availableKeys}</p>
          <Plans v={v} entries={here} />
        </>
      )}
      {other.length > 0 && (
        <details data-testid={`ai-other-${group}`}>
          <summary>{s.world === "west" ? t.otherChinese : t.otherWestern}</summary>
          <p className="s-desc">{t.otherReason}</p>
          <div className="s-stack"><Plans v={v} entries={other} /></div>
        </details>
      )}
      {group === "subscription" && <p className="s-desc">{t.superGrok(true)}</p>}
    </div>
  );
}

/* ---------- The page around them, as in production ---------- */

function Billing({ route }: { route: RegisteredModelRoute }) {
  const [name, , biller] = routePresentation(route);
  return (
    <div className="s-ai-billing s-desc">
      <span>{t.bills(biller)}</span>
      <ExternalLink href={routeProviderLink[route.provider]} target="_blank" rel="noopener noreferrer" aria-label={t.serviceLink(name)}>{t.serviceSite}</ExternalLink>
    </div>
  );
}

function ConnectedRow({ route }: { route: RegisteredModelRoute }) {
  const signIn = route.payment === "subscription";
  return (
    <div className="s-row s-marked" data-testid={`api-key-row-${route.provider}`}>
      <Mark route={route} size={36} />
      <div className="s-lbl">
        <strong className="s-key-name">{nameOf(route)}{!signIn && groupOf(route) === "subscription" && <StatusMark kind="pill" tone="neutral" label={t.subscriptionKey} />}</strong>
        {!signIn && <span className="s-desc">{accountRegionAndPlan(route)}</span>}
        {route.interactive_only && <ChatOnlyMark />}
        <Billing route={route} />
      </div>
      <div className="s-val"><StatusMark kind="success" tone="success" label={signIn ? account.signedIn : "Kytketty"} /></div>
    </div>
  );
}

function Settings({ v, s, open, connect }: P) {
  const server = serverOf(s.world);
  const connected = ROUTES.filter((r) => s.connected.includes(r.provider)).sort((a, b) => connectionPriority(server, a) - connectionPriority(server, b));
  const options = (group: RouteGroup): Option[] => {
    const services = new Map<string, RegisteredModelRoute[]>();
    for (const r of ROUTES)
      if (canOffer(r) && groupOf(r) === group && !s.connected.includes(r.provider)) services.set(r.service, [...(services.get(r.service) ?? []), r]);
    const list = [...services.values()].map((missing) => {
      const free = missing.filter((r) => !conflictingPlan(r, connected));
      const route = regionFirst(server, free.length ? free : missing);
      const choices = ROUTES.filter((r) => r.service === route.service && r.payment === route.payment);
      // Signing in is another round's subject; here it succeeds at once.
      return { route, press: () => (route.payment === "subscription" ? connect(route.provider) : open({ route, choices })) };
    });
    return list;
  };
  const section = (group: RouteGroup, heading: string) => (
    <section className="s-ai-connections">
      <h3 className="s-h3">{heading}</h3>
      <Surface pad="none" divided className="s-card">
        {connected.filter((r) => groupOf(r) === group).map((r) => <ConnectedRow key={r.provider} route={r} />)}
        <Offers v={v} s={s} group={group} options={options(group)} />
      </Surface>
    </section>
  );
  return <div className="s-stack">{section("subscription", account.subscriptions)}{section("key", txt.apiKeys)}</div>;
}

/* ---------- The dialog before the commitment: the same in every direction ---------- */

function KeyDialog({ editor, s, connect, close }: { editor: Editor; s: S; connect: (provider: string) => void; close: () => void }) {
  const [chosen, setChosen] = useState(editor.route);
  const [key, setKey] = useState("");
  const [name] = routePresentation(chosen);
  const stored = s.connected.includes(chosen.provider);
  const fits = routeKeyFits(chosen, key);
  const wrong = key !== "" && !fits;
  const conflict = conflictingPlan(chosen, ROUTES.filter((r) => s.connected.includes(r.provider)));
  const prefix = routeKeyPrefix(chosen);
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) close(); }}>
      <Modal className="ah-modal s-key-dialog">
        <Dialog className="ah-dialog" data-testid="api-key-dialog">
          <Heading slot="title">{stored ? txt.replaceTitle(name) : t.add(name)}</Heading>
          <form className="s-editor" onSubmit={(e) => { e.preventDefault(); if (fits && !conflict) connect(chosen.provider); }}>
            {editor.choices.length > 1 ? (
              <label className="s-field">
                {chosen.plan ? ai.regionAndPlan : t.region}
                <select data-testid="ai-key-region" value={chosen.provider} onChange={(e) => { const next = editor.choices.find((r) => r.provider === e.target.value); if (next) { setChosen(next); setKey(""); } }}>
                  {editor.choices.map((r) => <option key={r.provider} value={r.provider}>{s.connected.includes(r.provider) ? t.connectedRegion(accountRegionAndPlan(r)) : accountRegionAndPlan(r)}</option>)}
                </select>
              </label>
            ) : <p className="s-desc">{t.region}: {accountRegionAndPlan(chosen)}</p>}
            <p className="s-desc">{t.providerId}: <code>{chosen.provider}</code></p>
            <Billing route={chosen} />
            {chosen.interactive_only && <ChatOnlyUses />}
            {chosen.service === "qwen-token-plan" && !conflict && <p className="s-desc">{t.qwenLimit}</p>}
            {conflict ? <p role="alert">{t.qwenConflict}</p> : (
              <>
                <label className="s-field">
                  {txt.apiKey(name, false)}
                  <input data-testid="api-key-input" type="password" autoComplete="off" spellCheck={false} value={key} placeholder={prefix ? `${prefix}…` : undefined} aria-invalid={wrong || undefined} onChange={(e) => setKey(e.target.value)} />
                </label>
                <button type="button" className="cs-fill" data-testid="fill" onClick={() => setKey(exampleKey(chosen))}>Liitä esimerkkiavain</button>
                <p className={`s-desc${wrong ? " s-bad" : ""}`}>{wrong ? <span role="alert">{txt.notThisKey(name, prefix ? txt.startsWith(prefix) : "")}</span> : chosen.interactive_only ? txt.firstInteractiveKey : txt.firstKey}</p>
              </>
            )}
            <div className="ah-dialog-actions">
              <ControlButton size="row" data-testid="cancel" onPress={close}>{txt.cancel}</ControlButton>
              <ControlButton size="row" variant="primary" type="submit" data-testid="api-key-save" isDisabled={!fits || conflict}>{txt.saveKey}</ControlButton>
            </div>
          </form>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/* ---------- The review page. The scene survives a change of direction. ---------- */

let kept = START;

function Choice<T extends string>({ label, prefix, options, value, onPick, children }: { label: string; prefix: string; options: readonly (readonly [T, string])[]; value?: T; onPick: (x: T) => void; children?: ReactNode }) {
  return (
    <div className="cs-choice" role="group" aria-label={label}>
      <span>{label}</span>
      {options.map(([id, l]) => <button key={id} id={`${prefix}-${id}`} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{l}</button>)}
      {children}
    </div>
  );
}

function Page({ v }: { v: 0 | 1 | 2 }) {
  const [s, setS] = useState(kept);
  const [editor, setEditor] = useState<Editor>();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  kept = { ...s, today: false };
  const connect = (provider: string) => {
    setEditor(undefined);
    setS((x) => ({ ...x, connected: [...x.connected, provider] }));
  };
  const p: P = { v: s.today ? "today" : v, s, open: setEditor, connect };
  return (
    <div className="cs-page">
      <header className="cs-lab">
        <ol className="cs-lines">{LINES.map((l, i) => <li key={l} data-current={i === v || undefined}><b>{NAMES[i]}</b> {l}</li>)}</ol>
        <Choice label="Palvelimen mallit" prefix="world" options={WORLDS} value={s.world} onPick={(world) => setS((x) => ({ ...x, world }))} />
        <Choice label="Jo kytketty" prefix="have" options={HAVES} value={s.have} onPick={(have) => setS((x) => ({ ...x, have, connected: HAVE[have] }))} />
        <Choice label="Teema" prefix="theme" options={[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]]} value={theme} onPick={(x) => { document.documentElement.dataset.theme = x; setTheme(x); }}>
          <button id="have-now" type="button" aria-pressed={s.today} onClick={() => setS((x) => ({ ...x, today: !x.today }))}>Näytä nykyinen</button>
        </Choice>
      </header>
      <main className="cs-cols">
        <section data-testid="wide"><h2>Asetukset › Tekoäly{s.today && <small>nykyinen tuotanto</small>}</h2><Settings {...p} /></section>
        <section className="cs-phone" data-testid="phone"><h2>Puhelimessa <small>390 px</small></h2><Settings {...p} /></section>
      </main>
      {editor && <KeyDialog key={editor.route.provider} editor={editor} s={s} connect={connect} close={() => setEditor(undefined)} />}
    </div>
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
const variants = NAMES.map((_, i) => () => <Page key={++revision} v={i as 0 | 1 | 2} />);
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
