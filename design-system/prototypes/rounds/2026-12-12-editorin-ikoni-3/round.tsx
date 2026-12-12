import React, { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Editorin kuvake, kierros 3";
export const check = {
  ready: '[data-testid="ic-top"]',
  clicks: [
    ['[data-testid="ic-toggle-live"]', '[data-testid="ic-toggle-live"]'],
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
import { FAMILIES, NAMES, REC, SAYS, T } from "./text";
import "./round.css";

// Editor icon, round 3 (proto-editor-icon): a fist holding a pen and more
// Kursori variations for the icon of the workspace editor, each
// in the places it appears and beside its neighbours. Production's ControlButton, RailPlaces, Icon and ModelGlyph;
// only the editor glyph is the round's own. No iframes, no network.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const theme = initialTheme(["light", "dark"]) as "light" | "dark";

const MODEL = "claude-bridge/claude-sonnet-5-5";

function Pane({ t, children, className = "" }: { t: "light" | "dark"; children: ReactNode; className?: string }) {
  return (
    <div data-theme={t} className={`ic-pane ${className}`}>
      <span className="ic-theme">{t === "light" ? T.day : T.night}</span>
      {children}
    </div>
  );
}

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
          <Glyph id={d} />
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

function Places({ d, t, live }: { d: DirId; t: "light" | "dark"; live?: boolean }) {
  return (
    <Pane t={t} className="ic-places">
      <section>
        <h3>{T.headerLab}</h3>
        <HeaderStrip d={d} open={false} live={live} />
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
    </Pane>
  );
}

// ---------- Ladder ----------

const SIZES = [16, 20, 24];
const nameOf = (d: DirId) => (d === "now" ? T.now : d === "r1" ? T.r1 : d === "n3" ? T.n3 : `${d.toUpperCase()} ${NAMES[d]}`);

function Ladder({ ids }: { ids: DirId[] }) {
  return (
    <div className="ic-ladder">
      {(["now", "r1", "n3", ...ids] as DirId[]).map((d) => (
        <div key={d} className="ic-lrow" data-current={ids.includes(d) || undefined}>
          <div className="ic-lname">{nameOf(d)}</div>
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

function Big({ ids }: { ids: DirId[] }) {
  return (
    <div className="ic-big">
      {ids.flatMap((d) =>
        (["light", "dark"] as const).map((t) => (
          <Pane key={`${d}${t}`} t={t} className="ic-bigpane">
            <span className="ic-bigname">{nameOf(d)}</span>
            <span className="ic-grid">
              <Glyph id={d} size={96} />
            </span>
            <span className="ic-grid ic-ghost">
              <Glyph id="now" size={96} />
            </span>
          </Pane>
        )),
      )}
    </div>
  );
}

const ALL = FAMILIES.flatMap((f) => f.ids);

function Stage({ v }: { v: number }) {
  const all = v === FAMILIES.length + 1;
  const fam = all ? undefined : FAMILIES[v - 1];
  const ids: DirId[] = fam ? fam.ids : ALL;
  const lead = REC.pick as DirId;
  return (
    <MemoryRouter>
      <div className="ic-review">
        <div className="ic-top" data-testid="ic-top">
          <p className="ic-line">
            <strong>{T.decides}</strong>{" "}
            <span className="ic-says">
              <b>{fam ? fam.name : T.allHead}:</b> {fam ? fam.short : "kaikki yhdeksän piirrosta samassa vertailussa (kolme kättä, kuusi kursoria)."}
            </span>
          </p>
        </div>
        <section className="ic-block ic-recblock">
          {fam ? (
            <>
              <p className="ic-says-long">{fam.says}</p>
              <ul className="ic-list">
                {fam.ids.map((d) => (
                  <li key={d}>
                    <b>{d.toUpperCase()} {NAMES[d]}:</b> {SAYS[d]}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="ic-rec">
            <strong>{REC.head}.</strong> {REC.body}
          </p>
        </section>
        {all ? (
          <section className="ic-block">
            <h2>{T.placesHead}: {nameOf(lead)}</h2>
            <p className="ic-sub">{T.placesLine}</p>
            <div className="ic-two">
              <Places d={lead} t="light" live />
              <Places d={lead} t="dark" />
            </div>
          </section>
        ) : (
          <section className="ic-block">
            <h2>{T.placesHead}</h2>
            <p className="ic-sub">{T.placesLine}</p>
            {fam!.ids.map((d, i) => (
              <div key={d} className="ic-placerow">
                <h3 className="ic-pname">{nameOf(d)}</h3>
                <div className="ic-two">
                  <Places d={d} t="light" live={i === 0} />
                  <Places d={d} t="dark" />
                </div>
              </div>
            ))}
          </section>
        )}
        <section className="ic-block">
          <h2>{T.ladderHead}</h2>
          <p className="ic-sub">{T.ladderLine}</p>
          <Ladder ids={ids} />
        </section>
        <section className="ic-block">
          <h2>{T.bigHead}</h2>
          <p className="ic-sub">{T.bigLine}</p>
          <Big ids={ids} />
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
const NAMES_PICK = [...FAMILIES.map((f) => f.name), T.allPick];
const variants = NAMES_PICK.map((_, i) => () => <Stage key={i} v={i + 1} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES_PICK.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
NAMES_PICK.forEach((n, i) => {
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
