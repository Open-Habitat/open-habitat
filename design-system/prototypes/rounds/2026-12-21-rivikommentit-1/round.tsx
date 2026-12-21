import {
  createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/TurnChanges.css";
import "../../../../web/src/components/ReplyQuote.css";
import "../../../../web/src/app/composerStack.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { SyntaxCode } from "../../../../web/src/components/SyntaxCode";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, UserMessage } from "../../../../web/src/components/Conversation";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  agentText, counts, fileName, follow, plural, rowsOf, sample, turn1, turn2, turn3,
  type Comment, type File, type Now, type Row, type Sent, type Side, type Turn,
} from "./data";
import "./round.css";

export const title = "Rivikommentit 1 · Diffissä, Kentässä vai Katselmoinnissa";
export const check = {
  ready: "#s-many",
  clicks: [
    ["#s-first", "#editor-save", "#s-many", "[data-edit='2']", "#editor-save", "[data-remove='4']", "#undo", "#s-stale", "[data-anchor='1']", "#send", "#s-sent", "#s-after", "[data-show='1']", "#raw", "#raw"],
    ["#s-first", "#place-1", "#s-many", "#place-2", "[data-remove='2']", "#undo", "#s-stale", "[data-anchor='1']", "[data-testid=send]", "#s-sent", "#s-after", "[data-show='1']", "#raw", "#raw"],
    ["#s-first", "#editor-save", "#s-many", "#s-edit", "#editor-save", "#s-stale", "#pane-close", "[data-testid=review-t1]", "#send", "#s-sent", "#s-after", "[data-show='1']", "#raw", "#raw"],
  ],
};
const names = ["Diffissä", "Kentässä", "Katselmointi"];
const about = [
  "Kommentti kirjoitetaan rivin alle ja jää siihen. Muutokset-kortin alareunan palkki lähettää kaikki yhdellä viestillä.",
  "Rivin napautus lisää kohdan viestikenttään. Kommentit kirjoitetaan kentän listaan ja lähtevät tavallisella Lähetä-painikkeella.",
  "Muutokset avautuvat keskustelun viereen omaan näkymään. Kommentit ovat rivien vieressä marginaalissa ja lähtevät näkymän alareunasta.",
];

// ---------- State ----------

type Anchor = Pick<Comment, "turn" | "path" | "side" | "line" | "code">;
type Editing = { id?: number; at: Anchor; text: string };
type Scene = "start" | "first" | "many" | "edit" | "stale" | "sent" | "after";
const scenes: [Scene, string][] = [
  ["start", "Alku"],
  ["first", "Ensimmäinen kommentti"],
  ["many", "Monta tiedostoa"],
  ["edit", "Muokkaus"],
  ["stale", "Rivi muuttui ennen lähetystä"],
  ["sent", "Lähetetty"],
  ["after", "Rivi muuttui lähetyksen jälkeen"],
];

type Api = {
  v: number;
  narrow: boolean;
  turns: Turn[];
  comments: Comment[];
  editing?: Editing;
  setEditing: (e?: Editing) => void;
  save: () => void;
  setText: (id: number, text: string) => void;
  remove: (id: number) => void;
  undo?: () => void;
  clear: () => void;
  press: (at: Anchor) => void;
  now: (c: Comment) => Now;
  reanchor: (c: Comment) => void;
  jump: (at: { turn: string; path: string; side: Side; line: number }) => void;
  flash?: string;
  focus?: number;
  setFocus: (id?: number) => void;
  intro: string;
  setIntro: (t: string) => void;
  send: () => void;
  open: Record<string, string[] | undefined>;
  setOpen: (turn: string, files?: string[]) => void;
  pane?: string;
  setPane: (turn?: string) => void;
  working: boolean;
};
const Ctx = createContext<Api>(null as unknown as Api);
const useApi = () => useContext(Ctx);

const rowId = (a: { turn: string; path: string; side: Side; line: number }) =>
  `${a.turn}|${a.path}|${a.side}${a.line}`;
const placeName = (c: { path: string; line: number; side: Side }) =>
  `${fileName(c.path)}:${c.line}${c.side === "old" ? " (poistettu)" : ""}`;
const langOf = (p: string) => (p.endsWith(".json") ? "json" : "typescript");

function useNarrow() {
  const q = "(max-width: 800px)";
  const [n, setN] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setN(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return n;
}

// ---------- Pieces ----------

function FileName({ path }: { path: string }) {
  const cut = path.lastIndexOf("/") + 1;
  return (
    <span className="ah-tc-path" title={path}>
      {cut ? <span className="ah-tc-dir">{path.slice(0, cut)}</span> : null}
      <span className="ah-tc-base">{path.slice(cut)}</span>
    </span>
  );
}
function CountsText({ files }: { files: File[] }) {
  const c = files.map(counts).reduce((a, b) => ({ add: a.add + b.add, del: a.del + b.del }));
  return (
    <span className="ah-tc-counts">
      {c.add ? <span className="ah-tc-add">+{c.add}</span> : null}
      {c.del ? <span className="ah-tc-del">−{c.del}</span> : null}
    </span>
  );
}
const IconAction = ({ icon, label, onPress, ...rest }: {
  icon: "pencil" | "trash" | "cross" | "back" | "forward"; label: string; onPress: () => void;
  id?: string; isDisabled?: boolean; "data-edit"?: number; "data-remove"?: number;
}) => (
  <ControlButton size="row" variant="quiet" presentation="messageIcon" aria-label={label} onPress={onPress} {...rest}>
    <Icon name={icon} />
  </ControlButton>
);

/** What happened to a commented line before the message went. */
function Stale({ c }: { c: Comment }) {
  const api = useApi();
  const now = api.now(c);
  if (now.state === "same") return null;
  if (now.state === "moved") return <p className="lc-moved">Sama rivi on nyt rivillä {now.line}.</p>;
  const when = api.turns.at(-1)?.time;
  return (
    <div className="lc-stale" data-state={now.state}>
      <p><Icon name="warning" /><strong>{now.state === "gone" ? `Rivi poistui klo ${when}` : `Rivi muuttui klo ${when}`}</strong></p>
      {now.state === "changed" ? (
        <div className="lc-mini">
          <code data-k="-"><span aria-hidden="true">−</span>{c.code.trim()}</code>
          <code data-k="+"><span aria-hidden="true">+</span>{now.code.trim()}</code>
        </div>
      ) : null}
      <p className="lc-stale-say">
        {now.state === "gone"
          ? "Jos lähetät tämän, agentti saa kommentin ja tiedon, että riviä ei enää ole."
          : "Jos lähetät tämän, agentti saa kommentin ja rivin molemmat versiot."}
      </p>
      {now.state === "changed" ? (
        <ControlButton size="inline" variant="secondary" data-anchor={c.id} onPress={() => api.reanchor(c)}>
          Siirrä nykyiseen riviin
        </ControlButton>
      ) : null}
    </div>
  );
}

function Editor() {
  const api = useApi();
  const e = api.editing;
  const ref = useRef<HTMLTextAreaElement>(null);
  const key = e ? `${e.id ?? "new"}${rowId(e.at)}` : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus once per opened editor.
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [key]);
  if (!e) return null;
  const old = api.comments.find((c) => c.id === e.id);
  return (
    <div className="lc-editor">
      {old ? <Stale c={old} /> : null}
      <textarea ref={ref} rows={2} value={e.text} aria-label={`Kommentti: ${placeName(e.at)}`}
        placeholder="Mitä agentin pitää tehdä tälle riville?"
        onChange={(ev) => api.setEditing({ ...e, text: ev.target.value })}
        onKeyDown={(ev) => {
          if (ev.key === "Escape") api.setEditing(undefined);
          if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing && !api.narrow) {
            ev.preventDefault();
            if (e.text.trim()) api.save();
          }
        }} />
      <div className="lc-actions">
        <span className="lc-where">Rivi {e.at.line}{e.at.side === "old" ? " (poistettu)" : ""}</span>
        <ControlButton id="editor-cancel" size="row" variant="quiet" onPress={() => api.setEditing(undefined)}>Peruuta</ControlButton>
        <ControlButton id="editor-save" size="row" variant="primary" isDisabled={!e.text.trim()} onPress={api.save}>
          {e.id ? "Tallenna" : "Lisää kommentti"}
        </ControlButton>
      </div>
    </div>
  );
}

function CommentBox({ c, n, where }: { c: Comment; n: number; where?: boolean }) {
  const api = useApi();
  if (api.editing?.id === c.id) return <Editor />;
  return (
    <div className="lc-comment" data-state={api.now(c).state}>
      <div className="lc-comment-main">
        <span className="lc-n" aria-hidden="true">{n}</span>
        <div className="lc-comment-text">
          {where ? <button type="button" className="lc-link" onClick={() => api.jump(c)}>{placeName(c)}</button> : null}
          <p>{c.text}</p>
        </div>
        <span className="lc-tools">
          <IconAction icon="pencil" label={`Muokkaa kommenttia ${n}`} data-edit={c.id} onPress={() => api.setEditing({ id: c.id, at: c, text: c.text })} />
          <IconAction icon="trash" label={`Poista kommentti ${n}`} data-remove={c.id} onPress={() => api.remove(c.id)} />
        </span>
      </div>
      <Stale c={c} />
    </div>
  );
}

function Undo() {
  const api = useApi();
  return api.undo ? (
    <p className="lc-undo" role="status">Poistettu.
      <button id="undo" type="button" className="lc-link" onClick={api.undo}>Kumoa</button>
    </p>
  ) : null;
}

/** The change's lines. The whole row is the target; the number is the
 * keyboard's button for the same press. */
function Lines({ turn, file, inline }: { turn: Turn; file: File; inline: boolean }) {
  const api = useApi();
  return (
    <div className="lc-lines">
      {rowsOf(file).map((r) => {
        if (r.kind === "gap") return <div key={r.key} className="lc-gap" aria-hidden="true">⋯</div>;
        const at: Anchor = { turn: turn.id, path: file.path, side: r.side, line: r.line, code: r.text };
        const id = rowId(at);
        const i = api.comments.findIndex((c) => rowId(c) === id);
        const here = api.editing && rowId(api.editing.at) === id;
        const state = i >= 0 ? api.now(api.comments[i]).state : undefined;
        return (
          <Fragment key={r.key}>
            <LineRow r={r} id={id} n={i + 1} state={state} active={here || (i >= 0 && api.focus === api.comments[i].id)}
              flash={api.flash === id} lang={langOf(file.path)} onPress={() => api.press(at)} />
            {inline && i >= 0 ? <div className="lc-under"><CommentBox c={api.comments[i]} n={i + 1} /></div>
              : inline && here ? <div className="lc-under"><Editor /></div> : null}
          </Fragment>
        );
      })}
    </div>
  );
}
function LineRow({ r, id, n, state, active, flash, lang, onPress }: {
  r: Exclude<Row, { kind: "gap" }>; id: string; n: number; state?: string; active?: boolean; flash: boolean; lang: string; onPress: () => void;
}) {
  return (
    // biome-ignore lint/a11y: the number button is the same press for the keyboard.
    <div data-row={id} data-commented={n || undefined} data-state={state} data-active={active || undefined} data-flash={flash || undefined}
      className={`lc-row ${r.kind === "+" ? "ah-diff-add" : r.kind === "-" ? "ah-diff-remove" : ""}`}
      onClick={() => { if (!getSelection()?.toString()) onPress(); }}>
      <button type="button" className="lc-num"
        aria-label={n ? `Rivi ${r.line}: kommentti ${n}` : `Kommentoi riviä ${r.line}`}
        onClick={(e) => { e.stopPropagation(); onPress(); }}>
        {n ? <span className="lc-n">{n}</span> : <><span className="lc-no">{r.line}</span><Icon name="message" /></>}
      </button>
      <span className="ah-diff-sign" aria-hidden="true">{r.kind === "-" ? "−" : r.kind}</span>
      <span className="lc-code"><SyntaxCode text={r.text || " "} language={lang} /></span>
    </div>
  );
}

function SendBar({ children }: { children?: ReactNode }) {
  const api = useApi();
  const { comments } = api;
  const stale = comments.filter((c) => ["changed", "gone"].includes(api.now(c).state)).length;
  // On a phone the words being written need the bar's room.
  if (api.narrow && api.editing) return null;
  if (!comments.length) return api.undo ? <div className="lc-bar"><Undo /></div> : null;
  const files = new Set(comments.map((c) => c.path)).size;
  return (
    <div className="lc-bar">
      {children}
      <Undo />
      <div className="lc-bar-sum">
        <strong>{plural(comments.length, "kommentti", "kommenttia")}</strong>
        <span>{plural(files, "tiedosto", "tiedostoa")}</span>
        {stale ? <span className="lc-warn"><Icon name="warning" />{plural(stale, "rivi muuttui", "riviä muuttui")}</span> : null}
      </div>
      <div className="lc-bar-go">
        <input value={api.intro} aria-label="Yhteinen viesti" placeholder="Yhteinen viesti (valinnainen)"
          onChange={(e) => api.setIntro(e.target.value)} />
        <ControlButton id="send" size="row" variant="primary" onPress={api.send}>
          <Icon name="arrowUp" />{comments.length === 1 ? "Lähetä kommentti" : "Lähetä kommentit"}
        </ControlButton>
      </div>
    </div>
  );
}

// ---------- Muutokset, the production card's parts and classes ----------

function Changes({ turn }: { turn: Turn }) {
  const api = useApi();
  const open = api.open[turn.id];
  const inline = api.v === 0;
  const mine = api.comments.filter((c) => c.turn === turn.id);
  // One bar: in the card of the newest comment.
  const bar = inline && (api.comments.at(-1)?.turn ?? "t1") === turn.id;
  return (
    <Surface as="section" pad="none" className="ah-turn-changes lc-card" data-open={open ? true : undefined}
      aria-label="Muutokset" data-turn={turn.id}>
      <div className="ah-tc-head">
        <button type="button" className="ah-tc-toggle" aria-expanded={!!open}
          onClick={() => api.setOpen(turn.id, open ? undefined : turn.files.length === 1 ? [turn.files[0].path] : [])}>
          <span aria-hidden="true" className="ah-disclosure-chevron" />
          <Icon name="file" />
          <span className="ah-tc-line">
            <span className="ah-tc-title">Muutokset</span>
            <span className="ah-tc-meta"><span>{plural(turn.files.length, "tiedosto", "tiedostoa")}</span><CountsText files={turn.files} />
              {!open && api.v !== 2 && mine.length ? <span className="lc-badge">{plural(mine.length, "kommentti", "kommenttia")}</span> : null}</span>
          </span>
        </button>
        {api.v === 2 ? (
          <button type="button" className="ah-tc-timeline-button lc-review-button" data-testid={`review-${turn.id}`}
            aria-pressed={api.pane === turn.id} onClick={() => api.setPane(api.pane === turn.id ? undefined : turn.id)}>
            <Icon name="message" /><span>Katselmoi</span>{mine.length ? <b>{mine.length}</b> : null}
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="ah-tc-body">
          <ul className="ah-tc-list">
            {turn.files.map((f) => {
              const on = open.includes(f.path);
              const n = mine.filter((c) => c.path === f.path).length;
              return (
                <li key={f.path}>
                  <button type="button" className="ah-tc-file" aria-expanded={on}
                    onClick={() => api.setOpen(turn.id, on ? open.filter((p) => p !== f.path) : [...open, f.path])}>
                    <span aria-hidden="true" className="ah-disclosure-chevron" />
                    <FileName path={f.path} />
                    <span className="ah-tc-tags">{n ? <span className="lc-badge">{plural(n, "kommentti", "kommenttia")}</span> : null}</span>
                    <CountsText files={[f]} />
                  </button>
                  {on ? <div className="ah-tc-diff"><Lines turn={turn} file={f} inline={inline} /></div> : null}
                </li>
              );
            })}
          </ul>
          {!api.comments.length && !api.editing && !api.undo ? <p className="lc-hint">Kommentoi riviä napauttamalla sitä.</p> : null}
          {bar ? <SendBar /> : null}
        </div>
      ) : inline && bar && api.comments.length ? (
        <SendBar />
      ) : null}
    </Surface>
  );
}

// ---------- The sent message ----------

function SentPlaces({ s, latest, answered }: { s: Sent; latest: (path: string) => { turn: string; text: string }; answered: boolean }) {
  const api = useApi();
  const paths = [...new Set(s.places.map((p) => p.path))];
  return (
    <div className="lc-sent">
      {paths.map((path) => (
        <section key={path}>
          <h4><FileName path={path} /></h4>
          <ol>
            {s.places.map((p, i) => {
              if (p.path !== path) return null;
              const was = p.was;
              const file = sentText(p, api.turns);
              const now: Now = p.side === "old" || was.state === "gone" ? { state: "gone" } : follow(file, was.line, latest(path).text);
              return (
                <li key={p.id}>
                  <button type="button" className="lc-sent-line" aria-label={`Siirry riviin ${placeName(p)}`} onClick={() => api.jump(p)}>
                    <span className="lc-sent-no">{p.line}</span>
                    <code>{p.code.trim()}</code>
                  </button>
                  {p.text ? <p className="lc-sent-text">{p.text}</p> : null}
                  {was.state === "changed" ? <p className="lc-sent-note">Rivi oli muuttunut ennen lähetystä: <code>{was.code.trim()}</code></p>
                    : was.state === "gone" ? <p className="lc-sent-note">Rivi oli poistunut ennen lähetystä.</p> : null}
                  {answered && p.side === "new" && was.state !== "gone" ? (
                    now.state === "changed" ? (
                      <p className="lc-sent-note" data-done=""><Icon name="check" />Rivi muuttui klo 14.21
                        <button type="button" className="lc-link" data-show={i + 1}
                          onClick={() => api.jump({ turn: latest(path).turn, path, side: "new", line: now.line })}>Näytä muutos</button></p>
                    ) : now.state === "gone" ? <p className="lc-sent-note" data-done="">Rivi poistui klo 14.21</p>
                      : <p className="lc-sent-note">Rivi ei muuttunut</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
/** The file as it was when the comments went: the last turn before t3. */
const sentText = (p: Comment, turns: Turn[]) =>
  turns.filter((t) => t.id !== "t3" || p.turn === "t3").flatMap((t) => t.files).filter((f) => f.path === p.path).at(-1)?.after ?? "";

// ---------- Direction 2: the field's list ----------

function Places() {
  const api = useApi();
  const { comments, focus } = api;
  const area = useRef<HTMLTextAreaElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus once per opened place.
  useEffect(() => { area.current?.focus({ preventScroll: true }); area.current?.scrollIntoView({ block: "nearest" }); }, [focus]);
  if (!comments.length) return api.undo ? <div className="lc-places"><Undo /></div> : null;
  return (
    <div className="lc-places" role="group" aria-label="Kohdat">
      <div className="lc-places-head">
        <Icon name="message" /><strong>{plural(comments.length, "kohta", "kohtaa")}</strong>
        <Undo />
        <ControlButton size="inline" variant="quiet" onPress={api.clear}>Poista kaikki</ControlButton>
      </div>
      <ol>
        {comments.map((c, i) => {
          const on = focus === c.id;
          const state = api.now(c).state;
          return (
            <li key={c.id} data-on={on || undefined}>
              <div className="lc-place">
                <button type="button" id={`place-${i + 1}`} className="lc-place-open" aria-expanded={on}
                  onClick={() => { api.setFocus(on ? undefined : c.id); if (!on) api.jump(c); }}>
                  <span className="lc-n">{i + 1}</span>
                  <span className="lc-place-name">{placeName(c)}</span>
                  {["changed", "gone"].includes(state) ? <span className="lc-warn"><Icon name="warning" />{state === "gone" ? "rivi poistui" : "rivi muuttui"}</span> : null}
                  <span className="lc-place-text">{on ? "" : c.text || "ei kommenttia"}</span>
                </button>
                <IconAction icon="cross" label={`Poista kohta ${i + 1}`} data-remove={c.id} onPress={() => api.remove(c.id)} />
              </div>
              {on ? (
                <div className="lc-place-body">
                  <code className="lc-place-code">{c.code.trim() || " "}</code>
                  <textarea ref={area} rows={1} value={c.text} aria-label={`Kommentti: ${placeName(c)}`} placeholder="Kommentti tälle riville (valinnainen)"
                    onChange={(e) => api.setText(c.id, e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" && !e.shiftKey && !api.narrow && !e.nativeEvent.isComposing) || e.key === "Escape") {
                        e.preventDefault();
                        api.setFocus(undefined);
                        document.querySelector<HTMLElement>(".ah-cbox-field")?.focus();
                      }
                    }} />
                  <Stale c={c} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------- Direction 3: the review beside the conversation ----------

/** Comments beside their lines: each card at its line's height, or below the
 * card before it. */
function MarginFile({ turn, file }: { turn: Turn; file: File }) {
  const api = useApi();
  const box = useRef<HTMLDivElement>(null);
  const cards = api.comments.map((c, i) => ({ c, n: i + 1 })).filter(({ c }) => c.turn === turn.id && c.path === file.path);
  const fresh = api.editing && !api.editing.id && api.editing.at.turn === turn.id && api.editing.at.path === file.path ? api.editing : undefined;
  const rows = [...cards.map(({ c, n }) => ({ key: String(c.id), at: c as Anchor, node: <CommentBox c={c} n={n} /> })),
    ...(fresh ? [{ key: "new", at: fresh.at, node: <Editor /> }] : [])]
    .sort((a, b) => rowsOf(file).findIndex((r) => r.key === `${a.at.side}${a.at.line}`) - rowsOf(file).findIndex((r) => r.key === `${b.at.side}${b.at.line}`));
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const place = () => {
      const top = root.getBoundingClientRect().top;
      let end = 0;
      for (const card of root.querySelectorAll<HTMLElement>("[data-at]")) {
        const line = [...root.querySelectorAll<HTMLElement>("[data-row]")].find((x) => x.dataset.row === card.dataset.at);
        const y = Math.max(end, (line?.getBoundingClientRect().top ?? top) - top);
        card.style.top = `${y}px`;
        end = y + card.offsetHeight + 8;
      }
      root.style.minHeight = `${end}px`;
    };
    place();
    const o = new ResizeObserver(place);
    for (const el of root.querySelectorAll("[data-at], .lc-lines")) o.observe(el);
    return () => o.disconnect();
  });
  return (
    <div className="lc-margin" ref={box}>
      <Lines turn={turn} file={file} inline={false} />
      <div className="lc-margin-side">{rows.map((r) => <div key={r.key} className="lc-margin-card" data-at={rowId(r.at)}>{r.node}</div>)}</div>
    </div>
  );
}

/** Phone: one comment at a time under the change, the change scrolls to it. */
function Tray() {
  const api = useApi();
  const { comments } = api;
  const at = Math.max(0, comments.findIndex((c) => c.id === (api.editing?.id ?? api.focus)));
  const c = comments[at];
  const go = (i: number) => { api.setFocus(comments[i].id); api.jump(comments[i]); };
  if (api.editing && !api.editing.id) return <div className="lc-tray"><span className="lc-link">{placeName(api.editing.at)}</span><Editor /></div>;
  if (!c) return null;
  return (
    <div className="lc-tray">
      {comments.length > 1 ? (
        <div className="lc-tray-nav">
          <span>Kommentti {at + 1} / {comments.length}</span>
          <IconAction icon="back" label="Edellinen kommentti" isDisabled={at === 0} onPress={() => go(at - 1)} />
          <IconAction icon="forward" label="Seuraava kommentti" isDisabled={at === comments.length - 1} onPress={() => go(at + 1)} />
        </div>
      ) : null}
      <CommentBox c={c} n={at + 1} where />
    </div>
  );
}

function Review({ turn }: { turn: Turn }) {
  const api = useApi();
  const other = api.comments.filter((c) => c.turn !== turn.id);
  return (
    <section className="lc-pane" aria-label="Muutosten katselmointi">
      <header className="lc-pane-head">
        <strong>Muutokset klo {turn.time}</strong>
        <span className="lc-quiet">{plural(turn.files.length, "tiedosto", "tiedostoa")}</span>
        <CountsText files={turn.files} />
        <span className="lc-tools"><IconAction id="pane-close" icon="cross" label="Sulje katselmointi" onPress={() => api.setPane(undefined)} /></span>
      </header>
      <div className="lc-pane-body">
        {turn.files.map((f) => (
          <section key={f.path}>
            <h3><FileName path={f.path} /><CountsText files={[f]} /></h3>
            {api.narrow ? <Lines turn={turn} file={f} inline={false} /> : <MarginFile turn={turn} file={f} />}
          </section>
        ))}
        {!api.comments.length && !api.editing && !api.undo ? <p className="lc-hint">Kommentoi riviä napauttamalla sitä.</p> : null}
      </div>
      <div className="lc-pane-foot">
        {api.narrow ? <Tray /> : null}
        <SendBar>
            {other.length && !api.narrow ? (
              <p className="lc-undo">{plural(other.length, "kommentti on", "kommenttia on")} toisen vuoron muutoksissa.
                <button type="button" className="lc-link" onClick={() => api.setPane(other[0].turn)}>Näytä</button></p>
            ) : null}
        </SendBar>
      </div>
    </section>
  );
}

// ---------- The conversation ----------

const BLANK = "​";
const say = (id: string, text: string) => [{ kind: "text" as const, key: id, text, node: <Markdown text={text} /> }];

function Rail() {
  const rows = ["Ilmainen toimitus koriin", "Tuotekuvien koot", "Tilausvahvistuksen teksti", "Kevätmalliston sivu"];
  return (
    <aside className="lc-rail" aria-hidden="true">
      <strong>Example Studio</strong>
      <span className="lc-quiet">verkkokauppa</span>
      {rows.map((r, i) => <span key={r} className="lc-rail-row" data-on={i === 0 || undefined}>{r}</span>)}
    </aside>
  );
}

function App({ v }: { v: number }) {
  const narrow = useNarrow();
  const [scene, setScene] = useState<Scene>("many");
  const [mid, setMid] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [comments, setComments] = useState<Comment[]>(sample);
  const [editing, setEditing] = useState<Editing>();
  const [removed, setRemoved] = useState<Comment[]>();
  const [intro, setIntro] = useState("");
  const [sent, setSent] = useState<Sent[]>([]);
  const [open, setOpenAll] = useState<Record<string, string[] | undefined>>({ t1: turn1.files.map((f) => f.path) });
  const [pane, setPane] = useState<string | undefined>(v === 2 ? "t1" : undefined);
  const [focus, setFocus] = useState<number>();
  const [flash, setFlash] = useState<string>();
  const [goal, setGoal] = useState<{ sel: string; block: ScrollLogicalPosition; n: number }>();
  const [raw, setRaw] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const next = useRef(10);
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };

  const turns = [turn1, ...(mid ? [turn2] : []), ...(answered ? [turn3(mid)] : [])];
  const latest = (path: string) => {
    const t = turns.filter((x) => x.files.some((f) => f.path === path)).at(-1) ?? turn1;
    return { turn: t.id, text: t.files.find((f) => f.path === path)?.after ?? "" };
  };
  const now = (c: Comment): Now => {
    // A removed line is history already; nothing later changes it.
    if (c.side === "old") return { state: "same", line: c.line, code: c.code };
    const text = turns.find((t) => t.id === c.turn)?.files.find((f) => f.path === c.path)?.after ?? "";
    return follow(text, c.line, latest(c.path).text);
  };
  const scroll = (sel: string, block: ScrollLogicalPosition = "center") => setGoal((g) => ({ sel, block, n: (g?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!goal) return;
    document.querySelector(goal.sel)?.scrollIntoView({ block: goal.block });
  }, [goal]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(undefined), 1400);
    return () => window.clearTimeout(t);
  }, [flash]);

  const show = (at: { turn: string; path: string; side: Side; line: number }) => {
    if (v === 2) setPane(at.turn);
    // The review shows the lines; the card stays folded beside it.
    if (v !== 2) setOpenAll((o) => ({ ...o, [at.turn]: [...new Set([...(o[at.turn] ?? []), at.path])] }));
    scroll(`${v === 2 ? ".lc-pane " : ""}[data-row="${rowId(at)}"]`);
  };
  const jump: Api["jump"] = (at) => { show(at); setFlash(rowId(at)); };

  const go = (s: Scene) => {
    const early = s === "start" || s === "first";
    const gone = s === "sent" || s === "after";
    setScene(s);
    setMid(s === "stale");
    setAnswered(s === "after");
    setRemoved(undefined);
    setFlash(undefined);
    setIntro("");
    setComments(early || gone ? (s === "first" && v === 1 ? [{ ...sample[0], text: "Summat ovat sentteinä" }] : []) : sample);
    setSent(gone ? [{ id: 1, intro: "Korjaa nämä ennen kuin julkaisen.", places: sample.map((c) => ({ ...c, was: { state: "same", line: c.line, code: c.code } })) }] : []);
    setEditing(v === 1 ? undefined
      : s === "first" ? { at: sample[0], text: "Summat ovat sentteinä" }
      : s === "edit" ? { id: 2, at: sample[1], text: sample[1].text } : undefined);
    setFocus(s === "first" && v === 1 ? 1 : s === "edit" ? 2 : s === "stale" && v !== 0 ? 1 : undefined);
    const all = turn1.files.map((f) => f.path);
    setOpenAll({ t1: gone || (v === 2 && s !== "start") ? undefined : early ? all.slice(0, 1) : all, t3: s === "after" ? [turn1.files[0].path] : undefined });
    setPane(v === 2 && !gone && s !== "start" ? "t1" : undefined);
    if (gone) scroll("[data-sent]", "start");
    else if (s === "start") scroll('[data-turn="t1"]', "center");
    else scroll(`${v === 2 ? ".lc-pane " : ""}[data-row="${rowId(sample[s === "edit" ? 1 : 0])}"]`);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the opening scene once.
  useEffect(() => go("many"), []);

  const add = (at: Anchor, text: string) => {
    const id = next.current++;
    setComments((cs) => [...cs, { ...at, id, text }]);
    return id;
  };
  const api: Api = {
    v, narrow, turns, comments, editing, setEditing, now, jump, flash, focus, setFocus, intro, setIntro, open, pane,
    working: !!sent.length && !answered,
    setPane: (t) => { setPane(t); if (!t) setEditing(undefined); },
    setOpen: (t, files) => setOpenAll((o) => ({ ...o, [t]: files })),
    setText: (id, text) => { setRemoved(undefined); setComments((cs) => cs.map((c) => (c.id === id ? { ...c, text } : c))); },
    save: () => {
      if (!editing?.text.trim()) return;
      const text = editing.text.trim();
      if (editing.id) setComments((cs) => cs.map((c) => (c.id === editing.id ? { ...c, text } : c)));
      else setFocus(add(editing.at, text));
      setEditing(undefined);
      setRemoved(undefined);
    },
    remove: (id) => {
      setRemoved(comments);
      setComments(comments.filter((c) => c.id !== id));
      if (focus === id) setFocus(undefined);
      if (editing?.id === id) setEditing(undefined);
    },
    undo: removed ? () => { setComments(removed); setRemoved(undefined); } : undefined,
    clear: () => { setRemoved(comments); setComments([]); setFocus(undefined); },
    press: (at) => {
      const c = comments.find((x) => rowId(x) === rowId(at));
      if (v === 1) {
        // A place left without words by another press is a place still.
        setRemoved(undefined);
        setFocus(c ? c.id : add(at, ""));
        return;
      }
      if (v === 2 && pane !== at.turn) { show(at); setOpenAll((o) => ({ ...o, [at.turn]: undefined })); }
      if (c) { setFocus(c.id); if (v === 0 || !narrow) setEditing({ id: c.id, at: c, text: c.text }); else setEditing(undefined); return; }
      // Unsaved words move to the line pressed next: a missed line on a phone.
      setEditing({ at, text: editing && !editing.id ? editing.text : "" });
    },
    reanchor: (c) => {
      const n = now(c);
      if (n.state !== "changed") return;
      const at: Anchor = { turn: latest(c.path).turn, path: c.path, side: "new", line: n.line, code: n.code };
      setComments((cs) => cs.map((x) => (x.id === c.id ? { ...x, ...at } : x)));
      setEditing(undefined);
      setRemoved(undefined);
      jump(at);
    },
    send: () => {
      if (!comments.length) return;
      const s: Sent = { id: next.current++, intro, places: comments.map((c) => ({ ...c, was: now(c) })) };
      setSent((all) => [...all, s]);
      setComments([]); setIntro(""); setEditing(undefined); setRemoved(undefined); setFocus(undefined); setPane(undefined);
      setScene("sent");
      scroll(`[data-sent="${s.id}"]`, "center");
    },
  };

  const user = (id: string, text: string, time: string) => ({
    id, kind: "user", content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
  });
  const turnItem = (t: Turn, text: string) => ({
    id: t.id, kind: "assistant", content: <AgentTurn steps={say(t.id, text)} changes={() => <Changes turn={t} />} />,
  });
  const sentItem = (s: Sent) => ({
    id: `s${s.id}`, kind: "user",
    content: (
      <div data-sent={s.id} className="lc-sent-message" data-bare={!s.intro.trim() || undefined}>
        <UserMessage time="14.18" sourceText={s.intro} onCopy={() => {}} quote={<SentPlaces s={s} latest={latest} answered={answered && s === sent[0]} />}>
          {s.intro}
        </UserMessage>
      </div>
    ),
  });
  const items = [
    user("u1", "Lisää koriin ilmainen toimitus yli 50 euron tilauksille. Kerro korissa, paljonko rajasta puuttuu.", "14.02"),
    turnItem(turn1, "Toimitus on nyt ilmainen yli 50 euron kotimaan tilauksille. Kori kertoo, paljonko rajasta puuttuu, ja teksti on tiedostossa `tekstit/fi.json`."),
    ...(mid ? [
      user("u2", "Nosta raja 60 euroon ja ota vihje pois korista.", "14.11"),
      turnItem(turn2, "Raja on nyt 60 euroa, ja vihje on poistettu korista."),
    ] : []),
    ...sent.slice(0, 1).map(sentItem),
    ...(answered ? [turnItem(turns[turns.length - 1], "Korjasin rajan senteiksi, ja tasan rajalla oleva tilaus on nyt ilmainen.\n\nTekstiä ”Toimitus on tällä kertaa ilmainen” en vielä vaihtanut, koska se on myös tilausvahvistuksessa. Lyhennänkö sen molemmissa?")]
      : sent.length ? [{ id: "w", kind: "assistant", content: <AgentTurn working steps={[]} activity="Lukee kommentteja" duration="0:04" /> }] : []),
    ...sent.slice(1).map(sentItem),
  ];
  // The production field sends only text. A blank character lets places alone
  // go, and its placeholder is drawn by round.css.
  const blank = v === 1 && comments.length > 0 && !intro;
  const paneTurn = turns.find((t) => t.id === pane);
  const draft = { intro, places: comments.map((c) => ({ ...c, was: now(c) })) };
  const shown = comments.length ? draft : sent.at(-1);
  return (
    <MemoryRouter>
      <Ctx.Provider value={api}>
        <div className="lc-app">
          <div className="lab" role="toolbar" aria-label="Kierroksen tila">
            <p className="lab-about"><strong>{names[v]}.</strong> {about[v]}</p>
            <div className="lab-row">
              {scenes.map(([id, n]) => <button key={id} id={`s-${id}`} type="button" aria-pressed={scene === id} onClick={() => go(id)}>{n}</button>)}
              <span className="lab-sep" />
              <button id="raw" type="button" aria-pressed={raw} onClick={() => setRaw(!raw)}>Agentin saama teksti</button>
              {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
                <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
              ))}
            </div>
          </div>
          {raw ? <pre className="lab-raw">{shown ? agentText(shown) : "Ei kommentteja."}</pre> : null}
          <div className="lc-stage" data-pane={paneTurn ? "" : undefined}>
            <Rail />
            <ConversationFrame className="lc-frame">
              <AgentHeader title="Ilmainen toimitus koriin" workspaceLabel="verkkokauppa" workspaceHref="/" activityLabel={api.working ? "Työskentelee" : "Odottaa"}
                activityKind={api.working ? "working" : "neutral"} controlLabel="" detailsExpanded={false} onToggleDetails={() => {}} detailsFacts={[{ label: "Työtila", value: "verkkokauppa" }]} />
              <ConversationStream>
                <ConversationTimeline state="ready" items={items as never} onJumpToLatest={() => {}} />
              </ConversationStream>
              <div className="ah-composer-stack">
                <div className="ah-composer-hold" data-blank={blank || undefined}>
                  <Composer value={blank ? BLANK : v === 1 ? intro : ""} onChange={(t) => { if (v === 1) setIntro(t.replaceAll(BLANK, "")); }}
                    fieldQuote={v === 1 ? <Places /> : undefined}
                    activity="idle" selectedWorkingMode="steer" onModeChange={() => {}}
                    onSteer={api.send} onFollowUp={api.send} onSendNow={api.send} />
                </div>
              </div>
            </ConversationFrame>
            {paneTurn ? <Review turn={paneTurn} /> : null}
          </div>
        </div>
      </Ctx.Provider>
    </MemoryRouter>
  );
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
