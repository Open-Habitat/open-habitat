import React, { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Editorin kuvake, kierros 1";
export const check = {
  ready: '[data-testid="ic-top"]',
  clicks: [
    ['[data-testid="ic-toggle-live"]', '[data-testid="ic-toggle-live"]'],
    ['[data-testid="ic-toggle-live"]'],
    ['[data-testid="ic-toggle-live"]'],
    ['[data-testid="ic-toggle-live"]'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/EditorSplit.css";
import "../../../../web/src/components/Settings.css";
import { RailPlaces, type RailPlace } from "../../../../web/src/components/AdaptiveRail";
import controls from "../../../../web/src/components/Controls.module.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { Glyph, type DirId } from "./icons";
import { T } from "./text";
import "./round.css";

// Editor icon, round 1 (proto-editor-icon): four directions for the icon of
// the workspace editor, each in the places it appears and beside its
// neighbours. Production's ControlButton, RailPlaces, Icon and ModelGlyph;
// only the editor glyph is the round's own. No iframes, no network.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const theme = initialTheme(["light", "dark"]) as "light" | "dark";

const PICKED: DirId[] = ["caret", "rows", "side", "nib"];
const LADDER: DirId[] = ["now", "caret", "rows", "side", "nib", "braces"];
const MODEL = "claude-bridge/claude-sonnet-5-5";

function Pane({ t, children, className = "" }: { t: "light" | "dark"; children: ReactNode; className?: string }) {
  return (
    <div data-theme={t} className={`ic-pane ${className}`}>
      <span className="ic-theme">{t === "light" ? T.day : T.night}</span>
      {children}
    </div>
  );
}
const Tag = () => <em className="ic-tag">{T.candidate}</em>;

// ---------- Places ----------

function HeaderStrip({ d, open, live }: { d: DirId; open: boolean; live?: boolean }) {
  const [on, setOn] = useState(open);
  const pressed = live ? on : open;
  return (
    <div className="ic-header">
      <span className="ic-hname">Aurinkokello</span>
      <span className="ic-chip">
        <ModelGlyph model={MODEL} thinking="medium" size={16} />
        <span>Sonnet</span>
      </span>
      <i className="ah-header-sep" aria-hidden="true" />
      <span className="ah-editor-controls">
        <ControlButton
          data-testid={live ? "ic-toggle-live" : undefined}
          size="row"
          variant="quiet"
          className={`ah-topbar-icon ah-editor-toggle${pressed ? " ah-editor-toggle-on" : ""}`}
          aria-label={pressed ? "Sulje editori" : "Editori"}
          title={pressed ? "Sulje editori" : "Avaa editori"}
          aria-pressed={pressed}
          onPress={live ? () => setOn(!on) : undefined}
        >
          <Glyph id={d} on={pressed} />
        </ControlButton>
      </span>
      {(["terminal", "explain", "recap"] as IconName[]).map((n) => (
        <ControlButton key={n} size="row" variant="quiet" className="ah-topbar-icon" aria-label={n} tabIndex={-1}>
          <Icon name={n} />
        </ControlButton>
      ))}
    </div>
  );
}

const PLACES: RailPlace[] = [
  { id: "home", testId: "ic-p-home", label: "Koti" },
  { id: "shares", testId: "ic-p-shares", label: "Tuotokset" },
  { id: "schedules", testId: "ic-p-schedules", label: "Ajastukset" },
  { id: "browser", testId: "ic-p-browser", label: "Oma selain", onOpen: () => {} },
  { id: "resources", testId: "ic-p-resources", label: "Resurssit" },
].map((p) => ({ ...p, onOpen: () => {} }) as RailPlace);
const SEARCH = { label: "Haku", keyHint: "Ctrl+K", onOpen: () => {} };

function Candidate({ d, tile }: { d: DirId; tile: boolean }) {
  return (
    <div className="ah-places ic-cand-places">
      <span className="ah-place-slot">
        <button
          type="button"
          tabIndex={-1}
          className={`${controls.link} ${controls.home} ah-rail-home ah-place ${tile ? "ah-place-tile" : "ah-place-icon"}`}
          aria-label="Editori"
        >
          <span className="ah-place-mark">
            <Glyph id={d} />
          </span>
          {tile ? <span className="ah-place-label">Editori</span> : null}
        </button>
      </span>
    </div>
  );
}

function Places({ d, t }: { d: DirId; t: "light" | "dark" }) {
  return (
    <Pane t={t} className="ic-places">
      <section>
        <h3>{T.headerLab}</h3>
        <HeaderStrip d={d} open={false} live={t === "light"} />
        <HeaderStrip d={d} open />
      </section>
      <section>
        <h3>{T.turnLab}</h3>
        <ControlButton size="inline" variant="secondary" onPress={() => {}}>
          <Glyph id={d} />
          Avaa editorissa · rivi 12
        </ControlButton>
      </section>
      <section>
        <h3>
          {T.railLab} <Tag />
        </h3>
        <div className="ic-rail">
          <RailPlaces step={0} places={PLACES} search={SEARCH} />
          <div className="ic-rail-cand">
            <Candidate d={d} tile={false} />
            <Candidate d={d} tile />
          </div>
        </div>
      </section>
      <section>
        <h3>{T.settingsLab}</h3>
        <div className="ic-settings">
          {(
            [
              ["bell", "Ilmoitukset", "Äänet ja hiljaiset tunnit"],
              [d, "Editori", "Työtilan editori · Puhelimessa aina CodeMirror 6"],
              ["disk", "Tallennustila", "Käyttö ja roskakori"],
            ] as [IconName | DirId, string, string][]
          ).map(([ic, label, desc]) => (
            <div key={label} className="s-result" aria-selected={label === "Editori"}>
              {label === "Editori" ? <Glyph id={d} /> : <Icon name={ic as IconName} />}
              <span className="s-result-text">
                <span className="s-result-label">{label}</span>
                <span className="s-result-path">{desc}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>
          {T.tabLab} <Tag />
        </h3>
        <div className="ic-tabs" role="presentation">
          <span className="ic-tab" data-on>
            <Glyph id={d} size={16} />
            lisaa.md
          </span>
          <span className="ic-tab">
            <Icon name="file" width={16} height={16} />
            muistio.txt
          </span>
        </div>
      </section>
    </Pane>
  );
}

// ---------- Ladder ----------

const SIZES = [16, 20, 24];
function Ladder({ current }: { current: DirId }) {
  return (
    <div className="ic-ladder">
      {LADDER.map((d) => (
        <div key={d} className="ic-lrow" data-current={d === current || undefined}>
          <div className="ic-lname">
            {d === "now" ? T.now : d === "braces" ? "Sulut (vertailu)" : T.names[PICKED.indexOf(d)].slice(2)}
          </div>
          {(["light", "dark"] as const).map((t) => (
            <Pane key={t} t={t} className="ic-lpane">
              {SIZES.map((s) => (
                <span key={s} className="ic-group" data-size={s}>
                  <Icon name="terminal" width={s} height={s} />
                  <Glyph id={d} size={s} className="ic-cand" />
                  <Icon name="file" width={s} height={s} />
                  <Icon name="folder" width={s} height={s} />
                  <ModelGlyph model={MODEL} thinking="medium" size={s} />
                </span>
              ))}
            </Pane>
          ))}
        </div>
      ))}
    </div>
  );
}

function Big({ d }: { d: DirId }) {
  return (
    <div className="ic-big">
      {(["light", "dark"] as const).map((t) => (
        <Pane key={t} t={t} className="ic-bigpane">
          <span className="ic-grid">
            <Glyph id={d} size={96} />
          </span>
          {d === "side" ? (
            <span className="ic-grid">
              <Glyph id={d} size={96} on />
            </span>
          ) : null}
          <span className="ic-grid ic-ghost">
            <Glyph id="now" size={96} />
          </span>
        </Pane>
      ))}
    </div>
  );
}

function Stage({ v }: { v: number }) {
  const d = PICKED[v - 1];
  return (
    <MemoryRouter>
      <div className="ic-review">
        <div className="ic-top" data-testid="ic-top">
          <p className="ic-line">
            <strong>{T.decides}</strong> <span className="ic-says"><b>{T.names[v - 1]}:</b> {T.short[v - 1]}</span>
          </p>
        </div>
        <section className="ic-block ic-recblock">
          <p className="ic-says-long"><b>{T.names[v - 1]}.</b> {T.says[v - 1]}</p>
          <p className="ic-rec">
            <strong>{T.recHead}.</strong> {T.rec}
          </p>
        </section>
        <section className="ic-block">
          <h2>{T.placesHead}</h2>
          <p className="ic-sub">{T.placesLine}</p>
          <div className="ic-two">
            <Places d={d} t="light" />
            <Places d={d} t="dark" />
          </div>
        </section>
        <section className="ic-block">
          <h2>{T.ladderHead}</h2>
          <p className="ic-sub">{T.ladderLine}</p>
          <Ladder current={d} />
          <p className="ic-sub">{T.extra}</p>
        </section>
        <section className="ic-block">
          <h2>{T.bigHead}</h2>
          <p className="ic-sub">{T.bigLine}</p>
          <Big d={d} />
        </section>
      </div>
    </MemoryRouter>
  );
}

window.fetch = async () => new Response("", { status: 404 });
document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const variants = T.names.map((_, i) => () => <Stage key={i} v={i + 1} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(T.names.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
T.names.forEach((n, i) => {
  const button = document.createElement("button");
  button.className = "proto-picker-item";
  button.textContent = n;
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
