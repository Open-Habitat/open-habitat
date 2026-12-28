import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from "react";
import { AssistantMessage, UserMessage, Composer } from "../../../../web/src/components/Conversation";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Models, Output, Sharing } from "./controls";
import { Guide, target } from "./guide";
import { file, example, person, model, other, taskText, type Scene } from "./story";

const noop = () => {};
function Answer({ children }: { children: ReactNode }) {
  return (
    <AssistantMessage streamState="complete" onCopy={noop}>
      {children}
    </AssistantMessage>
  );
}
function Mine({ text }: { text: string }) {
  return (
    <div className="own">
      <UserMessage sourceText={text} onCopy={noop}>
        {text}
      </UserMessage>
    </div>
  );
}
function focus(key: string) {
  requestAnimationFrame(() => target(key)?.focus({ preventScroll: true }));
}
const sampleQuestion = "Mitä tämä tarkoittaa?";
const newMessage = "Montako osallistujaa on tulossa?";

export function Product({ v, scene }: { v: number; scene: Scene }) {
  const { task, at } = scene,
    info = taskText[task],
    steps = info.steps;
  const sharing = task === "share",
    attaching = task === "file";
  const initial =
    scene.step ??
    (at === "done"
      ? steps.length + 1
      : sharing && at === "wrong"
        ? 3
        : ["pause", "why", "message", "reload"].includes(at)
          ? 2
          : 1);
  const finished = initial > steps.length,
    missing = at === "unavailable";
  const [away, leave] = useState(at === "away" || at === "page");
  const [paused, pause] = useState(
    ["away", "page", "exit", "reload", "message", "scroll", "week"].includes(at),
  );
  const [lost, lose] = useState(at === "scroll");
  const [preview, open] = useState(sharing && at === "route");
  const [level, setLevel] = useState(sharing && !finished ? Math.min(initial - 1, 2) : 0);
  const [selected, select] = useState<string[]>(
    initial === 4 ? [person] : sharing && at === "wrong" ? ["Paju Mallikas"] : [],
  );
  const [shared, save] = useState<string[]>(sharing && finished ? [person] : []);
  const [menu, showMenu] = useState(task === "model" ? initial === 2 : at === "wrong" && !sharing);
  const [picked, pick] = useState(task === "model" && finished ? other : model);
  const [announcement, announce] = useState("");
  const [dialog, showDialog] = useState(attaching && !!scene.dialog);
  const [sent, sendFile] = useState(attaching && finished ? example : "");
  const [draft, write] = useState(
    attaching && !finished && initial > 1
      ? `${initial === 3 ? example + "\n" : ""}${file}`
      : at === "wrong" && task === "model"
        ? "Entä tee?"
        : "",
  );
  const [side, say] = useState(at === "why" ? sampleQuestion : at === "message" ? newMessage : "");
  const [read, review] = useState<number>();
  const [note, tell] = useState(
    (
      {
        pause: "Viisi minuuttia myöhemmin",
        reload: "Sivu ladattiin uudelleen.",
        week: "Viikkoa myöhemmin",
        closed: "Valikko on kiinni.",
        route: "Toinen reitti",
        scroll: "Kohta ei näy tässä.",
      } as Record<string, string>
    )[at],
  );
  const [find, setFind] = useState(false);
  const hasFile = draft.includes(file),
    words = draft.replace(file, "").trim();
  const done = sharing ? shared.length > 0 : attaching ? !!sent : picked === other;
  const step = done
    ? steps.length
    : sharing
      ? level === 2 && selected.includes(person)
        ? 3
        : level
      : attaching
        ? hasFile
          ? words
            ? 2
            : 1
          : 0
        : menu
          ? 1
          : 0;
  const active = !away && !done && !missing && !paused && !dialog;
  const why = side.toLowerCase().includes("tarkoittaa");
  const wrongPeople = selected.some((n) => n !== person);
  const correcting = sharing && step === 2 && wrongPeople && !find;
  const route = at === "route" || preview;
  const to = sharing
    ? [preview ? "preview" : "share", "named", find ? "find" : "meeri", "save"][step]
    : attaching
      ? [route ? "fromFiles" : "attach-file", "message-input", "send"][step]
      : [route ? "modelAlt" : "model", "sonnet"][step];
  const [head, detail, walk] = steps[step] ?? [];
  const important = sharing && step === 3;
  const name = correcting
    ? "Valitse Meeri Mallikas"
    : important && wrongPeople
      ? "Tarkista nimet"
      : find && step === 2 && sharing
        ? "Tyhjennä haku"
        : head;
  const description = correcting
    ? `Poista ensin valinta: ${selected.join(", ")}.`
    : important && wrongPeople
      ? `Jaa näyttää tiedoston kaikille valituille: ${selected.join(", ")}.`
      : find && step === 2 && sharing
        ? "Meeri ei näy tällä haulla."
        : route && step === 0
          ? sharing
            ? "Avaa Jakaminen tiedoston esikatselusta."
            : attaching
              ? "Valitse hinnasto laitteen tiedostoista."
              : "Avaa mallit keskustelun tiedoista."
          : detail;
  const advice =
    sharing && step === 0 && preview
      ? "Tiedosto on jo auki. Valitse Jakaminen esikatselusta."
      : description === detail
        ? walk
        : description;
  const [waiting, wait] = useState(v === 3 && !!scene.wait);
  const previous = useRef(`${step}:${side}:${to}:${selected.join()}`);
  const log = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  function stop() {
    pause(true);
    lose(false);
    review(undefined);
    wait(false);
    tell("");
  }
  function resume() {
    pause(false);
    lose(false);
    tell("");
    review(undefined);
  }
  function closeLevel(n: number) {
    setLevel(n);
    tell("");
    if (n < 2) {
      select([]);
      setFind(false);
    }
    focus(n === 2 ? "find" : n ? "named" : preview ? "preview" : "share");
  }
  function choose(s: string) {
    pick(s);
    showMenu(false);
    focus("model");
  }
  function attach() {
    write(words ? `${words}\n${file}` : file);
    showDialog(false);
    focus("message-input");
  }
  function send() {
    if (!words) {
      if (attaching && hasFile) {
        stop();
        tell("Lähetit pelkän tiedoston. Voit kysyä siitä seuraavassa viestissä.");
        write("");
      }
      return;
    }
    if (attaching && hasFile) sendFile(words);
    else if (words.toLowerCase() === info.question.toLowerCase()) resume();
    else {
      say(words);
      if (!words.toLowerCase().includes("tarkoittaa")) stop();
    }
    write("");
    focus("message-input");
  }
  useLayoutEffect(() => {
    const id = `${step}:${side}:${to}:${selected.join()}`;
    if (v === 3 && active && id !== previous.current) wait(true);
    previous.current = id;
    if (!active) wait(false);
  }, [step, side, to, active, selected]);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => wait(false), 2600);
    return () => clearTimeout(timer);
  }, [waiting, step, side, to, selected]);
  useLayoutEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !dialog && !e.isComposing) {
        if (active) {
          e.preventDefault();
          e.stopPropagation();
          stop();
        } else if (level) closeLevel(level - 1);
        else if (menu) choose(picked);
      }
    };
    // The device chooser is outside Habitat. Intercept the request before
    // any real file can enter this offline page.
    const chooser = (e: MouseEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type === "file") {
        e.preventDefault();
        e.stopPropagation();
        showDialog(true);
      }
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("click", chooser, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("click", chooser, true);
    };
  });
  useLayoutEffect(() => {
    const pane = log.current;
    if (!pane || away) return;
    if (lost) {
      if (at === "scroll") pane.scrollTop = pane.scrollHeight;
      return;
    }
    if (menu) pane.scrollTop = 0;
    else if (done || side || preview || level || task !== "share" || paused)
      pane.scrollTop = pane.scrollHeight;
    if (active && (sharing || route)) {
      const node = target(to);
      if (node) {
        const r = node.getBoundingClientRect(),
          p = pane.getBoundingClientRect();
        if (r.top < p.top + 10 || r.bottom > p.bottom - 10)
          pane.scrollTop += r.top - p.top - p.height / 2;
      }
    }
  }, [level, preview, step, side, paused, lost, away, waiting, read, active, menu]);
  const end =
    sharing && shared.length > 1
      ? `Tiedoston näkevät nyt ${shared.join(", ")}.`
      : sharing && !shared.includes(person)
        ? `Tiedoston näkee nyt ${shared.join(", ")}. Meeri ei näe sitä.`
        : info.done;
  const spoken = done
    ? end
    : missing
      ? info.missing
      : dialog
        ? "Valitse tiedosto laitteelta. Opastus jatkuu, kun palaat."
        : paused
          ? "Opastus pois päältä."
          : waiting
            ? "Agentti miettii seuraavaa vaihetta."
            : `${v === 3 ? "" : `Vaihe ${step + 1}/${steps.length}. `}${name}. ${v === 3 ? advice : description} Esc lopettaa opastuksen.`;
  useEffect(() => {
    announce(spoken);
  }, [spoken]);
  if (away)
    return (
      <section className="elsewhere">
        <strong>{at === "page" ? "Asetukset" : "Kesäjuhlan ohjelma"}</strong>
        <p>{at === "page" ? "Kieli: suomi" : "Bändi tulee kello 16."}</p>
        <button onClick={() => leave(false)}>Palaa keskusteluun: Kesäjuhlan tarjoilu</button>
      </section>
    );
  return (
    <main data-v={v} data-step={step + 1} data-task={task} data-wait={waiting}>
      <header className="bar">
        <button
          onClick={() => {
            stop();
            leave(true);
          }}
        >
          Kesäjuhlan tarjoilu <span aria-hidden>›</span>
        </button>
        {!missing || task !== "model" ? (
          <button
            className="model"
            data-go="model"
            aria-expanded={menu}
            onClick={() => {
              showMenu(!menu);
              if (!menu) focus("current");
            }}
          >
            <ModelChip compact model={picked} />
          </button>
        ) : null}
        {active && (
          <button className="stop" onClick={stop}>
            {v === 2 ? "Lopeta osoitus" : "Lopeta opastus"}
          </button>
        )}
      </header>
      <div className="ah-visually-hidden" role="status" aria-atomic="true">
        {announcement}
      </div>
      <div className="log" ref={log}>
        {menu && <Models value={picked} choose={choose} />}
        <div className="thread">
          {note && <small>{note}</small>}
          <Answer>
            Kesäjuhlaan tulee 30 henkeä. Heistä 24 juo kahvia ja 6 teetä.
            {sharing && (
              <Output
                open={preview}
                toggle={() => {
                  open(!preview);
                  select([]);
                  setFind(false);
                  setLevel(0);
                }}
                share={() => closeLevel(level ? 0 : 1)}
                disabled={missing || done}
                shared={shared}
              />
            )}
          </Answer>
          <Mine text={info.question} />
          {missing ? (
            <Answer>{info.missing}</Answer>
          ) : (
            <>
              {v === 2 && at !== "done" && (
                <Answer>
                  <div className="steps">
                    {steps.map(([title, text], i) => (
                      <button
                        key={title}
                        aria-current={i === step ? "step" : undefined}
                        onClick={() => {
                          if (i === step && paused) resume();
                          else review(i === read ? undefined : i);
                        }}
                      >
                        <b>{i < step ? "✓" : i + 1}</b>
                        <span>
                          {title}
                          {(read === i || i === step) && (
                            <small>{i === step ? description : text}</small>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </Answer>
              )}
              {side && (
                <>
                  <Mine text={side} />
                  {!why && (
                    <Answer>
                      {side === newMessage ? "Juhlaan tulee 30 henkeä." : "Jätetään ohje tähän."}
                    </Answer>
                  )}
                </>
              )}
              {why && !waiting && <Answer>{info.why}</Answer>}
              {v === 3 &&
                active &&
                (waiting ? (
                  <div className="walk pending">Mietin seuraavaa vaihetta…</div>
                ) : (
                  <Answer>
                    <div className="walk">{advice}</div>
                  </Answer>
                ))}
              {at === "route" && attaching && !hasFile && !done && (
                <button data-go="fromFiles" onClick={() => showDialog(true)}>
                  Liitä laitteen tiedostoista
                </button>
              )}
              {at === "route" && task === "model" && !menu && !done && (
                <button data-go="modelAlt" onClick={() => showMenu(true)}>
                  Keskustelun tiedot · Mallit
                </button>
              )}
              {done && (
                <>
                  {sent && <Mine text={`${sent} · hinnasto.csv`} />}
                  <Answer>
                    {at === "done" ? "Tämä on jo tehty. " : ""}
                    {end}
                  </Answer>
                </>
              )}
              {sharing && level > 0 && (
                <div
                  onInput={(e) => {
                    if (e.target instanceof HTMLInputElement && e.target.type === "text")
                      setFind(!person.toLowerCase().includes(e.target.value.toLowerCase()));
                  }}
                >
                  <Sharing
                    level={level}
                    setLevel={closeLevel}
                    selected={selected}
                    select={select}
                    save={() => {
                      save(selected);
                      setLevel(0);
                      focus("message-input");
                    }}
                  />
                </div>
              )}
            </>
          )}
          {at === "scroll" && lost && (
            <div className="older">
              <Answer>Tarjoilun aikataulu: kahvit klo 14, ruokailu klo 17.</Answer>
            </div>
          )}
        </div>
      </div>
      {paused && !done && !missing && (
        <div className="resume">
          <button onClick={resume}>
            {at === "week"
              ? "Näytä uudelleen"
              : lost
                ? "Näytä kohta"
                : v === 2
                  ? "Näytä vaihe"
                  : "Jatka opastusta"}
          </button>
          {at === "week" && v !== 2 && <span>{steps.map((s) => s[0]).join(" → ")}</span>}
        </div>
      )}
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
            csrf={attaching && !missing && !hasFile && !done ? "proto" : undefined}
            idlePlaceholder="Kirjoita viesti"
          />
        </div>
      </div>
      {dialog && (
        <dialog ref={dialogRef} onCancel={() => showDialog(false)}>
          <small>Laitteen tiedostot · esimerkki</small>
          <h2>Valitse tiedosto</h2>
          <button data-go="sample" onClick={attach}>
            hinnasto.csv
          </button>
          <button onClick={() => showDialog(false)}>Peruuta</button>
        </dialog>
      )}
      {active && !waiting && (
        <Guide
          key={`${step}:${to}`}
          to={to}
          name={name}
          count={v === 1 ? `${step + 1}/${steps.length}` : undefined}
          detail={v === 1 || important || correcting || find ? description : ""}
          stop={stop}
          lost={() => {
            pause(true);
            lose(true);
          }}
        />
      )}
    </main>
  );
}
