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
import { Product } from "./product";
import { tasks, moments, type Scene, type Task, type Moment } from "./story";
import "./round.css";

export const title = "Opasta vaihe kerrallaan · 1";
export const check = {
  ready: "[data-go=share]",
  clicks: [
    ["[data-go=share]", "[data-go=named]", "[data-go=meeri]", "[data-go=save]"],
    ["[data-go=share]", "[data-go=named]", "[data-go=meeri]", "[data-go=save]"],
    ["[data-go=share]", "[data-go=named]", "[data-go=meeri]", "[data-go=save]"],
  ],
};
// The attachment preview reads only the fixture. The review page neither
// uploads a dropped file nor follows a download link out of the sandbox.
window.fetch = async (input) =>
  String(input).endsWith("/attachments/11111111-1111-4111-8111-111111111111")
    ? new Response("Tuote,Hinta (€)\nKahvi,2\nTee,1\n", { headers: { "Content-Type": "text/csv" } })
    : new Response("", { status: 404 });
for (const type of ["dragover", "drop", "paste"])
  document.addEventListener(
    type,
    (e) => {
      if (e instanceof ClipboardEvent && !e.clipboardData?.files.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
document.addEventListener(
  "click",
  (e) => {
    if (e.target instanceof Element && e.target.closest("a")) e.preventDefault();
  },
  true,
);
setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const root = createRoot(document.getElementById("root")!);
const names = ["Kohdassa", "Vastauksessa", "Mukana"];
const params = new URLSearchParams(location.search);
let scene: Scene = {
  task: (params.get("task") || "share") as Task,
  at: (params.get("at") || "start") as Moment,
  step: Number(params.get("step")) || undefined,
};
let version = 1,
  revision = 0;
function draw(v: number) {
  version = v;
  flushSync(() =>
    root.render(
      <>
        <section className="tools">
          <strong>Katso, missä ohje jatkuu painalluksen jälkeen.</strong>
          <select
            aria-label="Tehtävä"
            value={scene.task}
            onChange={(e) => {
              scene = { task: e.target.value as Task, at: "start" };
              draw(v);
            }}
          >
            {Object.entries(tasks).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Tilanne"
            value={scene.at}
            onChange={(e) => {
              scene = { task: scene.task, at: e.target.value as Moment };
              draw(v);
            }}
          >
            {Object.entries(moments).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              const el = document.documentElement;
              el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
            }}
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
document.documentElement.append(picker);
const stage = {
  set innerHTML(view: unknown) {
    if (view !== "") draw(view as number);
  },
};
new Function("stage", "variants", "history", pickerSource)(
  stage,
  names.map((_, i) => () => i + 1),
  {
    replaceState(...args: Parameters<History["replaceState"]>) {
      try {
        history.replaceState(...args);
      } catch {
        /* sandbox */
      }
    },
  },
);
Object.assign(window, {
  guide: {
    tasks,
    moments,
    show({
      v = version,
      task = "share",
      at = "start",
      step,
      wait,
      dialog,
    }: Partial<Scene> & { v?: number } = {}) {
      scene = { task, at, step, wait, dialog };
      if (v !== version) picker.querySelectorAll<HTMLButtonElement>("button")[v - 1].click();
      else draw(v);
    },
  },
});
