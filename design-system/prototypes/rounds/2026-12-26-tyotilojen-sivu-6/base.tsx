import { type ReactNode, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import { Surface } from "../../../../web/src/components/Surface";
import { AROUND, DONE, type Row, usedOf } from "./data";
import { type Api, byName, Clone, countOf, Find, FIND_FROM, Hidden, listKeys, Nothing, Refresh, Start, Tile, urgent, useFind, wsPath } from "./shared";

// 4 Lähtökohta: round 5's Odottavat, line for line. The versions of this round
// are in pages.tsx. Classes: mt- a conversation on the page, wa- the page.

export const plain = (t: string) => t.split("\n")[0].replace(/\*\*|`/g, "");
export const ago = (r: Row) => (r.min < 1 ? "nyt" : usedOf(r.ws, [r]).replace(" sitten", ""));
const nameId = (w: string) => `ws-${w}`;
export const fails = (w: string) => AROUND[w]?.sched?.find((s) => s.failed);

export function Mark({ row, size = 16 }: { row: Pick<Row, "state" | "ask">; size?: number }) {
  return row.state === "running" ? <HabitatMark state="working" size={size} /> : row.state === "yours" ? <HabitatMark state="waiting" size={size} {...(row.ask ? { ask: "question" as const } : {})} /> : <HabitatMark state="done" size={size} />;
}
export const stateWord = (r: Row) => (r.answered && r.state === "running" ? "Vastasit, agentti jatkaa" : r.state === "running" ? "Työskentelee" : r.ask ? "Kysyy sinulta" : r.state === "yours" ? "Uusi vastaus" : "Hiljainen");

/** What a conversation says for itself, in this order: its question, the
 * current recap's next step, the last reply's first line. */
function Gist({ row, long }: { row: Row; long?: boolean }) {
  if (row.answered && row.state === "running") return <p className="mt-gist"><b>Vastasit</b> {row.answered}</p>;
  if (row.state === "running") return <p className="mt-gist">{row.doing}</p>;
  if (row.ask) return <p className="mt-gist mt-asks">{row.ask.text}</p>;
  const now = row.recapIs ? undefined : row;
  if (now?.next) return <>{long && now.recap ? <p className="mt-gist">{now.recap}</p> : null}<p className="mt-gist"><b>Seuraavaksi</b> {now.next}</p></>;
  return <p className="mt-gist">{plain(row.reply ?? DONE)}</p>;
}

/** One conversation on the page: its gist closed, the whole reply and a field
 * open. The title's press only opens it here; the way to the conversation is
 * its own button. */
export function Matter({ api, row, open, onOpen, long, onDone }: { api: Api; row: Row; open: boolean; onOpen: (open: boolean) => void; long?: boolean; onDone?: () => void }) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const running = row.state === "running";
  const send = (t: string) => { if (!t.trim()) return; setText(""); api.answer(row.id, t.trim()); onOpen(false); onDone?.(); };
  const toggle = () => { if (!open) api.read(row.id); onOpen(!open); };
  return (
    <li className="mt" data-open={open || undefined} data-state={row.state} data-wait={row.state === "yours" || undefined} data-matter={row.id}>
      <div className="mt-head">
        <button type="button" className="mt-title" data-testid={`open-${row.id}`} aria-expanded={open} onClick={toggle}>
          <Mark row={row} /><span>{row.title}</span><span className="ah-visually-hidden">, {stateWord(row)}</span></button>
        <small>{ago(row)}</small>
        {running ? null : <QuickTooltip label="Arkistoi"><ControlButton size="inline" variant="quiet" presentation="icon" data-testid={`archive-${row.id}`} aria-label={`Arkistoi ${row.title}`} onPress={() => api.archive(row.id)}><Icon name="archive" /></ControlButton></QuickTooltip>}
      </div>
      <div className="mt-body">
        {open && !running ? <div className="mt-reply"><Markdown text={row.reply ?? DONE} /></div> : null}
        {open && row.ask ? <p className="mt-gist mt-asks">{row.ask.text}</p> : open && !running && !(row.next && !row.recapIs) ? null : <Gist row={row} long={long && !open} />}
        {row.ask ? <div className="mt-options" role="group" aria-label={row.ask.text}>{row.ask.options.map((o, i) => <ControlButton key={o} size="row" variant="secondary" data-testid={`opt-${row.id}-${i}`} onPress={() => send(o)}>{o}</ControlButton>)}</div> : null}
        {open ? <div className="mt-answer">
          <textarea ref={field} rows={1} data-testid={`write-${row.id}`} aria-label={`Viesti: ${row.title}`} placeholder={running ? "Lisää agentille" : row.ask ? "Tai vastaa omin sanoin" : "Vastaa"} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <ControlButton size="row" variant="primary" data-testid={`send-${row.id}`} isDisabled={!text.trim()} onPress={() => send(text)}>Lähetä</ControlButton>
          <ControlButton size="row" variant="quiet" data-testid={`go-${row.id}`} onPress={() => api.go(`/c/${row.id}`)}>Avaa keskustelu</ControlButton>
        </div> : null}
      </div>
    </li>
  );
}

const Summary = ({ api }: { api: Api }) => {
  const n = (s: Row["state"]) => api.st.rows.filter((r) => r.state === s).length;
  return <p>{n("yours") ? `${n("yours")} odottaa sinua` : "Mikään ei odota sinua"}{n("running") ? ` · ${n("running")} käynnissä` : ""}</p>;
};
const Add = ({ api, short }: { api: Api; short?: boolean }) => short
  ? <QuickTooltip label="Uusi työtila"><ControlButton size="row" variant="quiet" data-testid="space-new" aria-label="Uusi työtila" onPress={() => api.go("/add")}><Icon name="folderPlus" /></ControlButton></QuickTooltip>
  : <ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="folderPlus" />Uusi työtila</ControlButton>;
const Head = ({ api, children }: { api: Api; children?: ReactNode }) => <header><div><h1>Työtilat</h1>{api.st.spaces.length ? <Summary api={api} /> : null}</div>{children}{api.st.spaces.length ? <><Refresh api={api} /><Add api={api} /></> : null}</header>;

/* ---------- 1 Odottavat ---------- */

/** The list is taken when the page opens and does not reorder under the hand:
 * what was answered stays in its place, what comes is offered on top. */
export function Waiting({ api }: { api: Api }) {
  const { st, phone } = api;
  const waits = () => st.rows.filter((r) => r.state === "yours").sort(urgent).map((r) => r.id);
  const [taken, setTaken] = useState(waits);
  const [open, setOpen] = useState<string | null>(null);
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const rows = taken.map((id) => st.rows.find((r) => r.id === id)).filter((r): r is Row => !!r && st.spaces.includes(r.ws));
  const fresh = waits().filter((id) => !taken.includes(id));
  const groups = [...new Set(rows.map((r) => r.ws))];
  const others = q ? hits : st.spaces.filter((w) => !groups.includes(w)).sort(byName);
  // Nothing waits: the last ones that have a next step to go on with.
  const resume = rows.length ? [] : st.rows.filter((r) => r.state === "quiet" && r.next && !r.recapIs).sort((a, b) => a.min - b.min).slice(0, 3);
  const failed = st.spaces.filter((w) => fails(w));
  const following = (id: string) => () => {
    const next = rows.slice(rows.findIndex((r) => r.id === id) + 1).find((r) => r.state === "yours");
    if (next && !phone) queueMicrotask(() => document.querySelector<HTMLElement>(`[data-testid="open-${next.id}"]`)?.focus());
  };
  const matter = (r: Row) => <Matter key={r.id} api={api} row={r} open={open === r.id} onOpen={(o) => setOpen(o ? r.id : null)} onDone={following(r.id)} />;
  const name = (w: string) => <button type="button" className="wa-name" data-space="" data-testid={`space-${w}`} onClick={() => api.go(wsPath(w))}>{w}</button>;
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><Head api={api} /><Nothing api={api} /></div>;
  return (
    <div className="pl-page wa" data-testid="spaces-page">
      <Head api={api} />
      <div className="wa-new" role="status">{fresh.length ? <button type="button" data-testid="show-fresh" onClick={() => setTaken([...new Set([...fresh, ...taken])])}><Icon name="up" />{fresh.length === 1 ? "1 uusi odottaa" : `${fresh.length} uutta odottaa`}<b>Näytä</b></button> : null}</div>
      {rows.length ? <section aria-label="Odottaa sinua">{groups.map((w) => {
        const run = st.rows.filter((r) => r.ws === w && r.state === "running" && !taken.includes(r.id)).length;
        return <div className="wa-group" key={w} role="group" aria-labelledby={nameId(w)}>
          <div className="wa-side" id={nameId(w)}><div>{name(w)}<Start api={api} ws={w} /></div>{run ? <small><HabitatMark state="working" size={13} />{run} käynnissä</small> : null}</div>
          <Surface as="div" pad="none"><ul className="mt-list">{rows.filter((r) => r.ws === w).map(matter)}</ul></Surface>
        </div>;
      })}</section> : null}
      {resume.length ? <section><h2>Jatka tästä</h2>{resume.map((r) => <div className="wa-group" key={r.id}><div className="wa-side"><div>{name(r.ws)}<Start api={api} ws={r.ws} /></div></div><Surface as="div" pad="none"><ul className="mt-list">{matter(r)}</ul></Surface></div>)}</section> : null}
      {failed.length ? <section><h2>Huomaa myös</h2>{failed.map((w) => <button type="button" className="wa-note" key={w} data-testid={`fail-${w}`} onClick={() => api.go("/schedules")}><Icon name="clock" /><span><b>{w}</b> Ajastus {fails(w)!.name}: {fails(w)!.failed!.toLocaleLowerCase("fi")}</span><Icon name="forward" /></button>)}</section> : null}
      {others.length || st.spaces.length > FIND_FROM ? <section onKeyDown={listKeys}>
        <div className="wa-rest"><h2>{q ? "Osumat" : groups.length ? "Muut työtilat" : "Kaikki työtilat"}</h2>{st.spaces.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone /> : null}</div>
        {st.clone ? <Clone /> : null}
        <ul className="pl-rest">{others.map((w, i) => <li key={w} data-first={(!!q && i === 0) || undefined}><button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} onClick={() => api.go(wsPath(w))}><Tile ws={w} /><span>{w}</span>
          <small>{countOf(st, w, "yours") ? `${countOf(st, w, "yours")} odottaa` : countOf(st, w, "running") ? <span className="wa-run"><HabitatMark state="working" size={13} />käynnissä</span> : usedOf(w, st.rows)}</small></button><Start api={api} ws={w} /></li>)}</ul>
        {q && !hits.length ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
        <Hidden key={String(!!q)} api={api} force={q} />
      </section> : null}
    </div>
  );
}

