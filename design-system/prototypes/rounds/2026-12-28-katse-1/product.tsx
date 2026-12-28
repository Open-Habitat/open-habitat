import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AssistantMessage, UserMessage, Composer } from "../../../../web/src/components/Conversation";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Icon } from "../../../../web/src/components/Icon";
import { Models, Output } from "../2026-12-28-opasta-1/controls";
import { Guide, target } from "../2026-12-28-opasta-1/guide";
import { model, other } from "../2026-12-28-opasta-1/story";
import { lead, center, where, type Point } from "./motion";

export type Scene = { place: string; at: string; slow: boolean; still: boolean };
export const places: Record<string, string[]> = {
  browser: ["Selain", "Mistä avaan selaimen?", "Selain", "Avaa selain keskustelun rinnalle."],
  model: ["Mallin valinta", "Mistä vaihdan mallia?", "Vaihda mallia", "Paina nykyisen mallin nimeä."],
  "attach-file": [
    "Liite",
    "Miten liitän hinnaston?",
    "Liitä tiedosto",
    "Valitse hinnasto laitteeltasi.",
  ],
  share: [
    "Tiedoston lukko",
    "Mistä näen, kuka näkee tiedoston?",
    "Jakaminen",
    "Lukosta näet, kenelle tiedosto on jaettu.",
  ],
  drawer: ["Puhelimen valikko", "Mistä löydän muut keskustelut?", "Keskustelut", "Avaa valikko tästä."],
  steps: [
    "Mallista liitteeseen",
    "Näytä mallin vaihto ja sitten tiedoston liittäminen.",
    "Vaihda mallia",
    "Valitse toinen malli. Näytän sitten liitepainikkeen.",
  ],
};
const noop = () => {};
export function Product({ scene, v }: { scene: Scene; v: number }) {
  const { place, at, slow, still } = scene;
  const steps = place === "steps";
  const question = places[place][1];
  const [phase, set] = useState(
    at === "play" || at === "question" ? "question" : at === "reply" ? "reply" : "show",
  );
  const [draft, write] = useState(phase === "question" ? question : "");
  const [panel, open] = useState("");
  const [preview, toggle] = useState(false);
  const [picked, pick] = useState(steps && at === "next" ? other : model);
  const [message, say] = useState("");
  const next = steps && picked !== model;
  const to = steps ? (next ? "attach-file" : "model") : place;
  const [, , name, detail] = places[next ? to : place];
  const [location, locate] = useState("");
  const [spoken, speak] = useState("");
  const previous = useRef<Point | null>(null);
  const [arrow, direct] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const interrupted = useRef(false);
  const end = useRef(noop);
  function close() {
    end.current();
    set("done");
  }
  function show(key: string) {
    close();
    open(panel === key ? "" : key);
  }
  function send() {
    if (!draft.trim()) return;
    if (phase === "question" && draft === question) set("sent");
    else {
      close();
      say(draft);
    }
    write("");
  }
  useEffect(() => {
    if (at !== "play") return;
    if (phase === "question" || phase === "sent" || phase === "reply") {
      let frame = 0;
      const timer = setTimeout(
        () => {
          if (phase === "question") {
            if (draft === question) send();
          } else if (phase === "sent") set("reply");
          // Commit at the start of a frame, not part-way through the first transform.
          else frame = requestAnimationFrame(() => flushSync(() => set("show")));
        },
        phase === "reply" ? 240 : 550,
      );
      return () => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
      };
    }
  }, [phase, draft]);
  useLayoutEffect(() => {
    const pane = log.current!;
    pane.scrollTop = pane.scrollHeight;
  }, [message]);
  useLayoutEffect(() => {
    const stop = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key === "Escape") {
        close();
        open("");
        return;
      }
      interrupted.current = true;
      end.current();
    };
    function file(e: MouseEvent) {
      if (e.target instanceof HTMLInputElement && e.target.type === "file") {
        e.preventDefault();
        show("file");
      }
    }
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "beforeinput", "resize"];
    for (const type of events) window.addEventListener(type, stop, true);
    document.addEventListener("click", file, true);
    return () => {
      for (const type of events) window.removeEventListener(type, stop, true);
      document.removeEventListener("click", file, true);
    };
  }, []);
  useLayoutEffect(() => {
    if (!["reply", "show", "done"].includes(phase)) return;
    const el = target(to)!;
    const update = () => {
      const words = where(el);
      locate(words);
      if (words === "ei näy nyt.") {
        direct("");
        return;
      }
      const a = center(document.querySelector(".cue")!),
        b = center(el);
      direct(
        ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][
          (Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 4) / Math.PI) + 8) % 8
        ],
      );
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [to, phase]);
  useLayoutEffect(() => {
    if (phase === "reply") {
      // Do not spend the preparation interval animating the invisible hover entrance.
      queueMicrotask(() => {
        for (const a of document.querySelector(".ah-pin")?.getAnimations() ?? []) a.cancel();
      });
    }
    if (phase !== "show") return;
    const el = target(to)!;
    const reply = document.querySelector<HTMLElement>(".cue")!;
    const pane = log.current!.getBoundingClientRect();
    const from = center(reply);
    const origin = next ? (previous.current ?? center(target("model")!)) : from;
    speak(
      `${steps ? `Vaihe ${next ? 2 : 1}/2. ` : ""}${el.getAttribute("aria-label") || name} ${where(el)} ${detail} Esc sulkee ohjeen.`,
    );
    // Guide resolves the control in its layout effect. Its portal is ready before paint.
    let dispose = noop,
      alive = true;
    queueMicrotask(() => {
      if (!alive || !document.querySelector(".ah-pin")) return;
      const offscreen = !next && (from.y < pane.top || from.y > pane.bottom);
      dispose = lead(
        v,
        origin,
        el,
        slow,
        still || interrupted.current || offscreen || at === "end",
        at === "middle",
      );
      end.current = dispose;
    });
    return () => {
      alive = false;
      dispose();
    };
  }, [phase, to]);
  return (
    <main data-place={place} data-phase={phase}>
      <header className="bar">
        <button data-go="drawer" aria-label="Keskustelut" onClick={() => show("drawer")}>
          <Icon name="menu" />
        </button>
        <button data-go="browser" aria-label="Selain" onClick={() => show("browser")}>
          <Icon name="browser" />
          Selain
        </button>
        <strong>Kesäjuhlan tarjoilu</strong>
        <button
          className="model"
          data-go="model"
          aria-label={`Vaihda mallia, ${picked}`}
          onClick={() => show("model")}
        >
          <ModelChip compact model={picked} />
        </button>
      </header>
      <div className="ah-visually-hidden" role="status" aria-atomic="true">
        {spoken}
      </div>
      <div className="log" ref={log}>
        <div className="thread">
          <div className="older">
            {[
              "Juhla alkaa lauantaina klo 14. Tila on varattu jo yhdestä alkaen.",
              "Tee ensin arvio tarjoilun hinnasta.",
              "Lasken mukaan juomat ja yhden suolaisen välipalan jokaiselle.",
              "Paljonko viime vuonna kului?",
            ].map((text, i) =>
              i % 2 ? (
                <div key={text} className="own">
                  <UserMessage sourceText={text} onCopy={noop}>
                    {text}
                  </UserMessage>
                </div>
              ) : (
                <AssistantMessage key={text} streamState="complete" onCopy={noop}>
                  {text}
                </AssistantMessage>
              ),
            )}
            <AssistantMessage streamState="complete" onCopy={noop}>
              Viime vuonna tarjoiluun kului 96 euroa.
            </AssistantMessage>
          </div>
          <div className="own">
            <UserMessage sourceText="Tee ostoslista." onCopy={noop}>
              Tee ostoslista 30 hengelle.
            </UserMessage>
          </div>
          <AssistantMessage streamState="complete" onCopy={noop}>
            Varasin jokaiselle sämpylän. Kahvia riittää 24:lle ja teetä kuudelle.
            <Output
              open={preview}
              toggle={() => {
                close();
                toggle(!preview);
              }}
              share={() => show("share")}
              disabled={false}
              shared={[]}
            />
          </AssistantMessage>
          <div className="own question">
            <UserMessage sourceText={question} onCopy={noop}>
              {question}
            </UserMessage>
          </div>
          <div className="answer">
            <AssistantMessage streamState="complete" onCopy={noop}>
              <span className="walk cue">
                <i aria-hidden>{arrow}</i>
                <b>{to === "model" ? picked : to === "attach-file" ? "Liitepainike" : name}</b>{" "}
                {location}
              </span>
            </AssistantMessage>
          </div>
          {message && (
            <div className="own">
              <UserMessage sourceText={message} onCopy={noop}>
                {message}
              </UserMessage>
            </div>
          )}
        </div>
      </div>
      <div className="ah-composer-stack">
        <div className="ah-composer-hold">
          <Composer
            value={draft}
            onChange={write}
            activity="idle"
            selectedWorkingMode="steer"
            onModeChange={noop}
            onSendNow={send}
            onSteer={send}
            onFollowUp={send}
            csrf="proto"
            idlePlaceholder="Kirjoita viesti"
          />
        </div>
      </div>
      {panel && (
        <aside>
          <button data-dismiss onClick={() => open("")}>
            Sulje
          </button>
          {panel === "model" ? (
            <Models
              value={picked}
              choose={(value) => {
                previous.current = center(target(value === other ? "sonnet" : "current")!);
                pick(value);
                open("");
                if (steps && picked === model && value !== model) {
                  interrupted.current = false;
                  set("show");
                }
              }}
            />
          ) : panel === "file" ? (
            <>
              <strong>Valitse tiedosto</strong>
              <button
                onClick={() => {
                  write(`${draft} hinnasto.csv`.trim());
                  open("");
                }}
              >
                hinnasto.csv
              </button>
            </>
          ) : panel === "drawer" ? (
            <>
              <strong>Keskustelut</strong>
              <button onClick={() => open("")}>Kesäjuhlan tarjoilu</button>
            </>
          ) : panel === "share" ? (
            <>
              <strong>Jakaminen</strong>
              <p>Vain sinä näet tiedoston tarjoilu.csv.</p>
            </>
          ) : (
            <>
              <strong>Selain</strong>
              <p>Esimerkkisivu · Juhlatilan hinnasto</p>
              <p>Kahvi 2 €, tee 1 €.</p>
            </>
          )}
        </aside>
      )}
      {/* Let Nosto measure its neighbours while the reply is being read, before the first moving frame. */}
      {(phase === "show" || phase === "reply") && (
        <Guide
          key={to}
          to={to}
          name={name}
          count={steps ? `${next ? 2 : 1}/2` : undefined}
          detail={detail}
          stop={close}
          lost={close}
        />
      )}
    </main>
  );
}
