import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import "../2026-12-28-opasta-1/round.css";
import { Product, places, type Scene } from "./product";
import "./round.css";

export const title = "Mihin katsoa? · 1";
export const check = {
  ready: "[data-go=browser]",
  clicks: [
    ["#again", "[data-go=browser]", "[data-dismiss]"],
    ["#slow", "#again", "[data-go=model]", "[data-go=sonnet]"],
    ["#still", "#again", "[data-go=drawer]", "[data-dismiss]"],
  ],
};
setPersonalLanguage("fi");
document.documentElement.lang = "fi";
const html = document.documentElement;
html.dataset.theme = initialTheme(["light", "dark"]);
// No files or navigation out of the sample.
for (const type of ["dragover", "drop", "paste", "click"])
  document.addEventListener(
    type,
    (e) => {
      if (e instanceof ClipboardEvent && !e.clipboardData?.files.length) return;
      if (e.type === "click" && !(e.target instanceof Element && e.target.closest("a"))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
window.fetch = async () => new Response("", { status: 404 });
const root = createRoot(document.getElementById("root")!);
const names = ["Matka", "Rajaus", "Jälki"];
const params = new URLSearchParams(location.search);
let scene: Scene = {
  place: params.get("place") || "browser",
  at: params.get("at") || "play",
  slow: params.has("slow"),
  still: params.has("still"),
};
let version = 1,
  revision = 0;
function draw(v: number, change?: Partial<Scene>) {
  version = v;
  if (change) scene = { ...scene, at: "play", ...change };
  if (!Object.hasOwn(places, scene.place)) scene.place = "browser";
  flushSync(() =>
    root.render(
      <>
        <section className="tools">
          <select
            aria-label="Näytettävä kohta"
            value={scene.place}
            onChange={(e) => draw(v, { place: e.target.value })}
          >
            {Object.entries(places).map(([id, [label]]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <button id="again" onClick={() => draw(v, {})}>
            Näytä uudelleen
          </button>
          <label>
            <input
              id="slow"
              type="checkbox"
              checked={scene.slow}
              onChange={(e) => draw(v, { slow: e.target.checked })}
            />{" "}
            Puolinopeus
          </label>
          <label>
            <input
              id="still"
              type="checkbox"
              checked={scene.still}
              onChange={(e) => draw(v, { still: e.target.checked })}
            />{" "}
            Ei liikettä
          </label>
          <button
            onClick={() => (html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark")}
          >
            Teema
          </button>
        </section>
        <MemoryRouter>
          <StatusBellProvider items={[]}>
            <Product key={++revision} v={v} scene={scene} />
          </StatusBellProvider>
        </MemoryRouter>
      </>,
    ),
  );
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
new Function("stage", "variants", "history", pickerSource)(
  {
    set innerHTML(view: number | string) {
      if (typeof view === "number") draw(view);
    },
  },
  names.map((_, i) => () => i + 1),
  {
    replaceState(...args: Parameters<History["replaceState"]>) {
      try {
        history.replaceState(...args);
      } catch {
        /* opaque view origin */
      }
    },
  },
);
Object.assign(window, {
  eye: {
    show({
      v = version,
      place = scene.place,
      at = "play",
      slow = false,
      still = false,
    }: Partial<Scene> & { v?: number } = {}) {
      scene = { place, at, slow, still };
      picker.querySelectorAll("button")[v - 1].click();
    },
  },
});
