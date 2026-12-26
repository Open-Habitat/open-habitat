import "./stage";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { stop } from "../../../../web/src/components/explainModeState";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../2026-12-25-selitan-loytyminen-2/round.css";
import { reset, useTrial } from "../2026-12-26-selitan-loytyminen-3/held-state";
import { stepInto } from "../2026-12-26-selitan-loytyminen-3/mode";
import { Wonder } from "../2026-12-26-selitan-loytyminen-3/wonder";
import { Product } from "./product";
import { Sheet } from "./sheet";
import { setSim } from "./stage";
import { GROUPS, inPlace, KINDS, kindOf, LINES, LOOKS, NAMES } from "./text";
import "./round.css";

// explain-mode-unnoticed, round 4: the pinned explanation as one component.
// The axis: how the box and the control belong together. A line, a beak, or
// one raised surface; each on every kind of control.

export const title = "Selitän löytyminen 4 · kiinnitetty selitys kaikissa kohdissa";
export const check = {
  ready: "[data-testid=sheet]",
  clicks: [
    ["#hover", "#pinned", "#view-place", "#next", "#view-sheet"],
    ["#hover", "#pinned", "#view-place", "#next", "#view-sheet"],
    ["#hover", "#pinned", "#view-place", "#next", "#view-sheet"],
  ],
};
setPersonalLanguage("fi");

/** A desktop's width when the view itself is narrower. */
const DESK = 1060;
const wide = () => document.documentElement.clientWidth > 600;
type Choice = { view: "sheet" | "place"; kind: string; phone: boolean; hover: boolean };
const asked = new URLSearchParams(location.search);
let choice: Choice = { view: asked.get("view") === "place" ? "place" : "sheet", kind: kindOf(asked.get("kind"))?.id ?? "header", phone: asked.get("device") === "phone", hover: asked.get("mode") === "hover" };

const REASONS: Record<string, string> = { close: "suljit sen", esc: "painoit Esc", press: "painoit kohtaa", send: "lähetit viestin", page: "sivu vaihtui", away: "kohdasta näkyy alle puolet", gone: "kohta poistui näytöltä", tap: "napautit muualle", others: "avasit selitystilan" };

function Lab({ v, set }: { v: number; set: (next: Partial<Choice>) => void }) {
  const c = choice;
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const { phase, reason } = useTrial();
  const bar = useRef<HTMLDivElement>(null);
  const phone = c.phone || !wide();
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${Math.ceil(el.getBoundingClientRect().height)}px`));
    document.documentElement.style.setProperty("--lab-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const button = (id: string, label: string, pressed: boolean | undefined, run: () => void) => <button key={id} id={id} type="button" aria-pressed={pressed} onClick={run}>{label}</button>;
  const list = KINDS.filter((k) => inPlace(k, phone));
  const at = Math.max(0, list.findIndex((k) => k.id === c.kind));
  const step = (n: number) => set({ kind: list[(at + n + list.length) % list.length].id });
  return (
    <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
      <p className="lab-line"><b>{NAMES[v]}.</b> {LINES[v]}</p>
      <div className="lab-row">
        {button("view-sheet", "Kaikki kohdat", c.view === "sheet", () => set({ view: "sheet" }))}
        {button("view-place", "Oikeassa näkymässä", c.view === "place", () => set({ view: "place" }))}<i />
        {button("pinned", "Kiinnitetty", !c.hover, () => set({ hover: false }))}
        {button("hover", "Pelkkä hiiri", c.hover, () => set({ hover: true }))}<i />
        {c.view === "place" && wide() ? <>{button("d-desk", "Tietokone", !c.phone, () => set({ phone: false }))}{button("d-phone", "Puhelin", c.phone, () => set({ phone: true }))}<i /></> : null}
        {([["light", "Päivä"], ["dark", "Yö"]] as const).map(([t, l]) => button(`t-${t}`, l, theme === t, () => { document.documentElement.dataset.theme = t; setTheme(t); }))}
      </div>
      {c.view === "place" ? (
        <div className="lab-row lab-kinds">
          {button("prev", "‹", undefined, () => step(-1))}
          <select id="kind" aria-label="Kohta" value={list[at].id} onChange={(e) => set({ kind: e.target.value })}>{GROUPS.map(([g, l]) => { const own = list.filter((k) => k.group === g); return own.length ? <optgroup key={g} label={l}>{own.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</optgroup> : null; })}</select>
          {button("next", "›", undefined, () => step(1))}
          {c.hover ? null : button("again", "Kiinnitä uudelleen", undefined, () => { reset("start"); window.dispatchEvent(new Event("pn-again")); })}
          <span className="lab-say">{c.hover ? (phone ? "Paina kohtaa pitkään." : "Pidä hiirtä painikkeen päällä sekunti.") : phase === "let-go" && reason ? `Lähti, koska ${REASONS[reason] ?? "se päästettiin"}.` : (list[at].note ?? "")}</span>
        </div>
      ) : c.hover ? <p className="lab-say">{phone ? "Paina kohtaa pitkään." : "Pidä hiirtä painikkeen tai rivin päällä sekunti."} Muut kuin painikkeet ja linkit eivät vastaa hiireen.</p> : null}
    </div>
  );
}

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return url.startsWith("data:") ? realFetch(input, init) : new Response("", { status: 404 });
};
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const productRoot = createRoot(document.getElementById("root")!);
const labHost = document.createElement("div");
document.documentElement.append(labHost);
const labRoot = createRoot(labHost);
let revision = 0;
let shownV = 0;
let sheetAt = 0;
const set = (next: Partial<Choice>) => { choice = { ...choice, ...next }; draw(shownV); };
function draw(v: number) {
  const old = document.querySelector(".ps-sheet");
  if (old) sheetAt = old.scrollTop;
  shownV = v;
  revision++;
  const phone = choice.phone || !wide();
  if (choice.view === "place" && !inPlace(kindOf(choice.kind)!, phone)) choice = { ...choice, kind: phone ? "send" : "header" };
  const place = choice.view === "place";
  const root = document.documentElement;
  const simPhone = place && choice.phone && wide();
  const simDesk = !simPhone && wide() && root.clientWidth < DESK;
  setSim(simPhone ? { width: 390, touch: true } : simDesk ? { width: DESK } : null);
  root.toggleAttribute("data-sim-phone", simPhone);
  root.toggleAttribute("data-sim-desk", simDesk && place);
  root.toggleAttribute("data-narrow", !wide());
  root.scrollLeft = 0;
  stop();
  reset("start");
  flushSync(() => labRoot.render(<Lab v={v} set={set} />));
  flushSync(() => productRoot.render(place
    ? <Product key={revision} look={LOOKS[v]} kind={kindOf(choice.kind)!} hover={choice.hover} />
    : <MemoryRouter key={revision}><StatusBellProvider items={[]}><Sheet look={LOOKS[v]} hover={choice.hover} phone={phone} go={(kind) => set({ view: "place", kind, phone: kindOf(kind)?.phone === "only" })} others={(kind) => { set({ view: "place", kind, phone: kindOf(kind)?.phone === "only" }); setTimeout(() => { reset("start"); stepInto(); }, 900); }} />{choice.hover ? <Wonder dir={9} /> : null}</StatusBellProvider></MemoryRouter>));
  const now = document.querySelector(".ps-sheet");
  // Changing the version keeps the place on the sheet.
  if (now) now.scrollTop = sheetAt;
}
let was = [wide(), document.documentElement.clientWidth < DESK].join();
window.addEventListener("resize", () => { const now = [wide(), document.documentElement.clientWidth < DESK].join(); if (now !== was) { was = now; draw(shownV); } });

/** For a video or a check: any version, kind and place in one call. */
(window as unknown as { round4: unknown }).round4 = {
  kinds: KINDS.map((k) => ({ id: k.id, label: k.label, desk: inPlace(k, false), phone: inPlace(k, true) })),
  show(next: Partial<Choice> & { v?: number }) {
    const { v, ...rest } = next;
    choice = { ...choice, ...rest };
    if (v && v - 1 !== shownV) document.querySelectorAll<HTMLElement>(".proto-picker-item")[v - 1].click();
    else draw(shownV);
  },
};

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${NAMES.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.documentElement.append(picker);
// The sheet stays in place between versions, so it is redrawn, not emptied.
const stage = { set innerHTML(view: unknown) { if (view !== "") draw(view as number); } };
new Function("stage", "variants", "history", pickerSource)(stage, NAMES.map((_, v) => () => v), {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
