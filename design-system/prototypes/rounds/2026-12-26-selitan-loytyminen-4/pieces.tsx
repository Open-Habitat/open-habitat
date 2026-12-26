import { type ReactNode, useState } from "react";
import { PLACE_ICONS } from "../../../../web/src/components/AdaptiveRail";
import { ContextRing } from "../../../../web/src/components/ContextRing";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Composer } from "../../../../web/src/components/Conversation";
import { FileOfferCard } from "../../../../web/src/components/FileOffer";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { Tabs } from "../../../../web/src/components/Overlays";
import { PermissionQuestion } from "../../../../web/src/components/PermissionQuestion";
import { BrowserBar, BrowserFrame, BrowserPanel } from "../../../../web/src/components/ServerBrowser";
import { Surface } from "../../../../web/src/components/Surface";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import { CONVERSATIONS, OFFER, PERMISSION } from "./text";

// Production's components, filled with invented content. The sheet and the
// real view draw the same ones.

export const noop = () => {};
const pending = () => new Promise<never>(() => {});
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream in a view"); }, now: () => Date.now(), setInterval: (run: () => void, ms: number) => window.setInterval(run, ms), clearInterval: (i: number) => window.clearInterval(i) } } as never;
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: "kevatretki" } as never;
export const MODEL = "anthropic/claude-opus-5-5";
const USAGE = { phase: "known" as const, tokens: 88_000, window: 200_000, autoCompaction: true, reserve: 16_000, model: "Opus 5.5" };

export const navRow = (c: (typeof CONVERSATIONS)[number], current = "retki"): AgentNavModel => ({
  agentId: c.id, href: `/c/${c.id}`, title: c.title, workspaceId: c.ws, workspaceName: c.ws, detail: c.ws, controlLabel: "",
  activity: c.state === "working" ? "working" : c.state === "waiting" ? "waiting" : "idle",
  activityLabel: c.state === "working" ? "Työskentelee" : c.state === "waiting" ? "Odottaa sinua" : "Hiljainen",
  changedAt: Date.now() - c.age * 60_000, selected: c.id === current,
}) as unknown as AgentNavModel;
export const navRows = (state: string, current?: string) => CONVERSATIONS.filter((c) => c.state === state).map((c) => navRow(c, current));

export const Ring = ({ say = noop }: { say?: (s: string) => void }) => <ContextRing usage={USAGE} open={false} onToggle={() => say("Konteksti avautuisi tähän.")} />;
export const EditorButton = ({ say = noop }: { say?: (s: string) => void }) => <ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" title="Editori" onPress={() => say("Editori avautuisi keskustelun viereen.")}><Icon name="editor" /></ControlButton>;
export function TerminalButton({ on = false, say = noop }: { on?: boolean; say?: (s: string) => void }) {
  const [open, setOpen] = useState(on);
  return <ControlButton data-testid="toggle-terminal" size="row" variant="quiet" className="ah-topbar-icon ah-terminal-toggle" aria-label="Pääte" title="Pääte" aria-pressed={open} onPress={() => { setOpen(!open); say(open ? "Pääte sulkeutuisi." : "Pääte avautuisi keskustelun alle."); }}><Icon name="terminal" /></ControlButton>;
}
export function Field({ start = "", say = noop }: { start?: string; say?: (s: string) => void }) {
  const [value, setValue] = useState(start);
  const send = () => { if (value.trim()) { say("Viesti lähtisi agentille."); setValue(""); } };
  return (
    <div className="ah-composer-stack"><div className="ah-composer-hold">
      <Composer value={value} onChange={setValue} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </div></div>
  );
}
export const Offer = ({ say = noop }: { say?: (s: string) => void }) => <FileOfferCard offer={OFFER as never} state={{ state: "ready", manifest: { offer: OFFER, items: [{ path: OFFER.title, bytes: OFFER.bytes, kind: "csv", lines: 46, columns: 6 }] } } as never} onToggle={() => say("Tiedosto avautuisi keskustelun viereen.")} onTab={() => say("Tiedosto avautuisi omalle välilehdelle.")} />;
export const Question = ({ say = noop }: { say?: (s: string) => void }) => <PermissionQuestion requestId="r1" permission={PERMISSION as never} available onAnswer={(d) => say(d === "allow" ? "Agentti saisi luvan." : "Agentti ei saisi lupaa.")} onStop={() => say("Agentti pysähtyisi.")} />;

export function Browser({ onClose = noop }: { onClose?: () => void }) {
  return (
    <BrowserPanel control="agent" bar={<BrowserBar control="agent" agent="idle" waiting={false} running keysOn={false} popup={false} mac={false} onTake={noop} onGiveKeep={noop} onClip={noop} onClosePopup={noop} onStop={onClose} onDone={onClose} onClose={onClose} onCancelWait={noop} onKeys={noop} />}>
      <BrowserFrame control="agent" agent="idle" waiting={false} onTakeNow={noop} onTakeAfter={noop} onMidCancel={noop} onKeep={noop}>
        <div className="pe-web"><p>bussiyhtio.example/varaukset</p><h3>Varaus 4417</h3>{[["Lähtö", "8.30 seurantalo"], ["Paikkoja", "49"], ["Tila", "Vahvistettu"]].map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
      </BrowserFrame>
    </BrowserPanel>
  );
}
export function FileTabs() {
  const [on, setOn] = useState("page");
  return <Tabs label="Näkymä" selected={on} onChange={setOn} tabs={[{ id: "page", label: "Sivu", panel: <div className="pe-doc"><h3>Retken ohjelma</h3><p>8.30 lähtö seurantalolta</p><p>10.00 kahvit huoltoasemalla</p><p>11.30 perillä</p></div> }, { id: "source", label: "Lähdekoodi ja tiedot", panel: <pre className="pe-doc">{"<h1>Retken ohjelma</h1>\n<p>8.30 lähtö seurantalolta</p>"}</pre> }]} />;
}
export function SoundRow() {
  const [on, setOn] = useState<"on" | "off">("off");
  return (
    <Surface level="card" pad="none" divided>
      <div className="s-row"><div className="s-lbl"><strong>Äänet</strong><span className="s-desc">Oletuksena pois. Koskee kaikkia laitteitasi.</span></div><div className="s-val"><Segmented size="row" data-testid="sound-enabled" label="Äänet" options={[{ id: "off", label: "Pois" }, { id: "on", label: "Päällä" }]} value={on} onChange={setOn} /></div></div>
    </Surface>
  );
}

/* ---------- The strip, as Paikkojen oma reuna 3's Kevyt draws it ---------- */

const WindowIcon = () => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" /></svg>;
const STRIP: [string, string, string, ReactNode][] = [
  ["home", "Etusivu", "home-link", <Icon key="i" name={PLACE_ICONS.home} />], ["search", "Haku", "search-door", <Icon key="i" name="search" />],
  ["shares", "Tuotokset", "rail-shares", <Icon key="i" name={PLACE_ICONS.shares} />], ["schedules", "Ajastukset", "rail-schedules", <Icon key="i" name={PLACE_ICONS.schedules} />],
  ["browser", "Selain", "browser-rail-row", <WindowIcon key="i" />], ["resources", "Käytössä", "rail-resources", <Icon key="i" name={PLACE_ICONS.resources} />],
];
export function Edge({ current = "", go = noop, only }: { current?: string; go?: (id: string) => void; only?: string[] }) {
  return <div className="pe-edge" role="group" aria-label="Paikat">{STRIP.filter(([id]) => !only || only.includes(id)).map(([id, name, test, icon]) => <button key={id} type="button" data-place={id} data-testid={test} aria-current={current === id ? "page" : undefined} onClick={() => go(id)}>{icon}<span>{name}</span></button>)}</div>;
}
