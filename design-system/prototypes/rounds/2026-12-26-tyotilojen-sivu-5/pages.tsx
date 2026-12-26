import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import { Surface } from "../../../../web/src/components/Surface";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { AROUND, DONE, gitWords, type Row, usedOf } from "./data";
import { type Api, byName, Clone, countOf, Find, FIND_FROM, Hidden, listKeys, newPath, Nothing, Refresh, Start, Tile, urgent, useFind, wsIn, wsPath } from "./shared";

// Three answers to what one comes to the page of workspaces for:
// 1 Waiting, 2 Map, 3 OneAtATime. Classes: mt- a conversation on the page,
// wa- 1, mp- 2, on- 3, ar- what else a workspace has.

const plain = (t: string) => t.split("\n")[0].replace(/\*\*|`/g, "");
const ago = (r: Row) => (r.min < 1 ? "nyt" : usedOf(r.ws, [r]).replace(" sitten", ""));
const nameId = (w: string) => `ws-${w}`;
const fails = (w: string) => AROUND[w]?.sched?.find((s) => s.failed);

function Mark({ row, size = 16 }: { row: Pick<Row, "state" | "ask">; size?: number }) {
  return row.state === "running" ? <HabitatMark state="working" size={size} /> : row.state === "yours" ? <HabitatMark state="waiting" size={size} {...(row.ask ? { ask: "question" as const } : {})} /> : <HabitatMark state="done" size={size} />;
}
const stateWord = (r: Row) => (r.answered && r.state === "running" ? "Vastasit, agentti jatkaa" : r.state === "running" ? "Työskentelee" : r.ask ? "Kysyy sinulta" : r.state === "yours" ? "Uusi vastaus" : "Hiljainen");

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

/* ---------- What else a workspace has (2 and 3) ---------- */

function Around({ api, ws }: { api: Api; ws: string }) {
  const a = AROUND[ws] ?? {};
  if (!a.out && !a.sched && !a.git) return null;
  return <div className="ar">
    {a.out ? <section><h2>Tuotokset</h2><ul>{a.out.map((o, i) => <li key={o.title}><button type="button" data-testid={`out-${ws}-${i}`} onClick={() => api.output(o.title)}><Icon name="file" /><span>{o.title}<small>{o.meta}</small></span></button></li>)}</ul></section> : null}
    {a.sched ? <section><h2>Ajastukset</h2><ul>{a.sched.map((s) => <li key={s.name}><button type="button" onClick={() => api.go("/schedules")}><Icon name="clock" /><span>{s.name}<small data-warn={!!s.failed || undefined}>{s.failed ?? s.when}</small></span></button></li>)}</ul></section> : null}
    {a.git ? <section><h2>Tiedostot</h2><p>{gitWords(a.git)}</p></section> : null}
  </div>;
}

/* ---------- 2 Kartta ---------- */

/** Every workspace in its own fixed tile. What happens changes the tile, not
 * its place; finding a name dims the others. */
export function MapPage({ api }: { api: Api }) {
  const { st, phone } = api;
  const [peek, setPeek] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const first = q ? hits[0] : undefined;
  const shift = (w: string, by: number) => () => {
    const next = [...st.spaces]; const i = next.indexOf(w); const j = i + by;
    if (j < 0 || j >= next.length) return;
    next[i] = next[j]; next[j] = w; api.set({ spaces: next });
  };
  const keys = (e: React.KeyboardEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).tagName === "INPUT") {
      if (e.key === "Enter" && first) { e.preventDefault(); if (e.shiftKey) api.go(newPath(first)); else setPeek(first); }
      return;
    }
    const tiles = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-space]")];
    const at = tiles.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const across = tiles.filter((t) => t.getBoundingClientRect().top === tiles[0].getBoundingClientRect().top).length;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
    if (by && tiles[at + by]) { e.preventDefault(); tiles[at + by].focus(); }
  };
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><Head api={api} /><Nothing api={api} /></div>;
  return (
    <div className="pl-page mp" data-testid="spaces-page" onKeyDown={keys}>
      <Head api={api}>{st.spaces.length > 1 ? <ControlButton size="row" variant={moving ? "primary" : "quiet"} data-testid="map-move" aria-pressed={moving} onPress={() => { setMoving(!moving); setPeek(null); }}>{moving ? "Valmis" : "Järjestä"}</ControlButton> : null}</Head>
      {st.spaces.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
      {st.clone ? <Clone /> : null}
      <ul className="mp-grid" data-few={st.spaces.length < 4 || undefined}>{st.spaces.map((w, i) => {
        const mine = st.rows.filter((r) => r.ws === w);
        const yours = mine.filter((r) => r.state === "yours").sort(urgent), run = mine.filter((r) => r.state === "running");
        const top = yours[0] ?? run[0] ?? [...mine].sort((a, b) => a.min - b.min)[0];
        const more = yours.length + run.length - 1;
        const calm = !yours.length && !run.length;
        const git = AROUND[w]?.git;
        const foot = fails(w) ? "Ajastus ei käynnistynyt" : more > 0 ? [yours.length > 1 ? `${yours.length} odottaa` : "", run.length ? `${run.length} käynnissä` : ""].filter(Boolean).join(" · ") : git && (git.dirty || git.ahead) ? (git.ahead ? `${git.ahead} lähettämättä` : `${git.dirty} muutos kesken`) : calm ? "" : usedOf(w, mine);
        return <li key={w} className="mp-tile" data-tone={yours.length ? "yours" : run.length ? "run" : "calm"} data-dim={(!!q && !hits.includes(w)) || undefined} data-first={(!!q && w === first) || undefined} data-peek={peek === w || undefined}>
          <button type="button" data-space="" data-wait={yours.length || undefined} data-testid={`space-${w}`} aria-haspopup="dialog" aria-expanded={peek === w} disabled={moving} onClick={() => setPeek(peek === w ? null : w)}>
            <span className="mp-name"><WorkspaceIcon icon={{ name: w, glyph: { letters: w.slice(0, 2).toUpperCase(), hue: ([...w].reduce((n, c) => n + c.charCodeAt(0), 0) % 8) as never }, show: { kind: "glyph" }, source: "" } as never} size="m" /><b>{w}</b></span>
            {top ? <span className="mp-top">{calm ? null : <Mark row={top} size={14} />}<span>{top.title}</span></span> : null}
            {top && !calm ? <span className="mp-why">{top.ask?.text ?? (top.state === "running" ? top.answered ? "Jatkaa vastauksestasi" : top.doing : top.next && !top.recapIs ? top.next : plain(top.reply ?? DONE))}</span> : <span className="mp-why">{usedOf(w, mine)}</span>}
            {foot ? <span className="mp-foot" data-warn={!!fails(w) || undefined}>{foot}</span> : null}
          </button>
          {moving ? <span className="mp-shift"><ControlButton size="inline" variant="secondary" presentation="icon" aria-label={`Siirrä ${w} aiemmaksi`} isDisabled={i === 0} onPress={shift(w, -1)}><Icon name="back" /></ControlButton><ControlButton size="inline" variant="secondary" presentation="icon" aria-label={`Siirrä ${w} myöhemmäksi`} isDisabled={i === st.spaces.length - 1} onPress={shift(w, 1)}><Icon name="forward" /></ControlButton></span> : <Start api={api} ws={w} />}
        </li>;
      })}</ul>
      {q && !hits.length ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
      <Hidden key={String(!!q)} api={api} force={q} />
      {peek && st.spaces.includes(peek) ? <Peek key={peek} api={api} ws={peek} close={() => setPeek(null)} /> : null}
    </div>
  );
}

/** A tile opened over the map; the map stays as it was behind it. */
function Peek({ api, ws, close }: { api: Api; ws: string; close: () => void }) {
  const { st, phone } = api;
  const rows = st.rows.filter((r) => r.ws === ws);
  const rank = { yours: 0, running: 1, quiet: 2 };
  const [ids] = useState(() => [...rows].sort((a, b) => rank[a.state] - rank[b.state] || urgent(a, b)).map((r) => r.id));
  const [open, setOpen] = useState<string | null>(() => rows.filter((r) => r.state === "yours").sort(urgent)[0]?.id ?? null);
  const me = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<CSSProperties>({ opacity: 0 });
  const host = document.querySelector<HTMLElement>(".pl-app")!;
  const tile = () => host.querySelector<HTMLElement>(`[data-testid="space-${ws}"]`);
  useEffect(() => { if (open) api.read(open); me.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => {
    if (phone) return setAt({});
    const a = host.getBoundingClientRect(), b = tile()!.getBoundingClientRect(), main = host.querySelector(".pl-scroll")!.getBoundingClientRect();
    const k = a.width / host.offsetWidth; // the page may be drawn smaller
    const left = (main.left - a.left) / k + 8, right = (main.right - a.left) / k - 8;
    const width = Math.min(480, right - left);
    const x = Math.max(left, Math.min(right - width, (b.left - a.left) / k - 6));
    const y = Math.max(8, Math.min((b.top - a.top) / k - 6, host.offsetHeight - Math.min(me.current!.scrollHeight, 560) - 12));
    setAt({ width, left: x, top: y, maxHeight: host.offsetHeight - y - 12, transformOrigin: `${(b.left - a.left) / k - x + 40}px ${(b.top - a.top) / k - y + 20}px` });
  }, []);
  useEffect(() => {
    const out = (e: Event) => { const t = e.target as Node; if (host.contains(t) && !me.current?.contains(t) && !tile()?.contains(t) && !(t as Element).closest(".pl-toast")) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); tile()?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key, true); };
  }, []);
  const shown = ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is Row => !!r);
  return createPortal(<>{phone ? <div className="mp-scrim" onClick={close} /> : null}
    <div ref={me} tabIndex={-1} className="mp-peek" data-sheet={phone || undefined} role="dialog" aria-label={ws} data-seen={ws} style={at}>
      <header><h2>{ws}</h2><ControlButton size="row" variant="quiet" data-testid="peek-start" onPress={() => api.go(newPath(ws))}><Icon name="plus" />Uusi keskustelu</ControlButton><ControlButton size="row" variant="quiet" data-testid="whole" onPress={() => api.go(wsPath(ws))}>Avaa sivu</ControlButton><ControlButton size="row" variant="quiet" presentation="icon" aria-label="Sulje" data-testid="peek-close" onPress={close}><Icon name="cross" /></ControlButton></header>
      <div className="mp-in">{shown.length ? <ul className="mt-list">{shown.map((r) => <Matter key={r.id} api={api} row={r} open={open === r.id} onOpen={(o) => setOpen(o ? r.id : null)} />)}</ul> : <p className="pl-empty">Ei keskusteluja. Käytit tätä viimeksi: {usedOf(ws, rows)}.</p>}
        <Around api={api} ws={ws} /></div>
    </div></>, host);
}

/* ---------- 3 Yksi kerrallaan ---------- */

/** The workspaces on one side, the picked one on the other. The address is
 * the workspace's own, so this is also its page. */
export function OneAtATime({ api, path }: { api: Api; path: string }) {
  const { st, phone } = api;
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const list = q ? hits : [...st.spaces].sort(byName);
  const [auto] = useState(() => (st.rows.filter((r) => r.state === "yours").sort(urgent)[0] ?? [...st.rows].sort((a, b) => a.min - b.min)[0])?.ws ?? st.spaces[0]);
  const picked = wsIn(path, st) ?? (phone ? undefined : auto);
  const pick = (w: string) => api.nav(wsPath(w));
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><Head api={api} /><Nothing api={api} /></div>;
  const follow = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" && e.shiftKey) { const w = (e.target as HTMLElement).tagName === "INPUT" ? list[0] : picked; if (w) { e.preventDefault(); api.go(newPath(w)); } return; }
    listKeys(e); if (e.key.startsWith("Arrow")) { const el = document.activeElement as HTMLElement; if (el.matches("[data-space]")) el.click(); }
  };
  return (
    <div className="on" data-testid="spaces-page" data-one={(phone && !!picked) || undefined} data-single={st.spaces.length === 1 || undefined}>
      {phone && picked ? null : <nav className="on-list" aria-label="Työtilat" onKeyDown={phone ? undefined : follow}>
        <header><h1>Työtilat</h1><Refresh api={api} /><Add api={api} short /></header>
        {phone ? <div className="on-sum"><Summary api={api} /></div> : null}
        {st.spaces.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
        {st.clone ? <Clone /> : null}
        <ul>{list.map((w, i) => {
          const n = countOf(st, w, "yours"), run = countOf(st, w, "running");
          return <li key={w} data-first={(!!q && i === 0) || undefined}><button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} aria-current={picked === w ? "true" : undefined} onClick={() => pick(w)}><Tile ws={w} /><span>{w}</span>
            {fails(w) ? <span className="on-warn" title="Ajastus ei käynnistynyt"><Icon name="clock" /><span className="ah-visually-hidden">Ajastus ei käynnistynyt</span></span> : null}
            {run ? <span title={`${run} käynnissä`}><HabitatMark state="working" size={14} /><span className="ah-visually-hidden">{run} käynnissä</span></span> : null}
            {n ? <span className="on-n" title={`${n} odottaa sinua`}>{n}<span className="ah-visually-hidden"> odottaa sinua</span></span> : null}</button></li>;
        })}</ul>
        {q && !hits.length ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
        <Hidden key={String(!!q)} api={api} force={q} />
      </nav>}
      {picked ? <One key={picked} api={api} ws={picked} pick={pick} /> : null}
    </div>
  );
}
function One({ api, ws, pick }: { api: Api; ws: string; pick: (w: string) => void }) {
  const { st, phone } = api;
  const rows = st.rows.filter((r) => r.ws === ws);
  // Sections are taken when the workspace is picked, so that nothing jumps
  // from one to another while it is read; a new one goes on top.
  const [taken] = useState(() => new Map(rows.map((r) => [r.id, r.state])));
  const [open, setOpen] = useState<string | null>(null);
  const [old, setOld] = useState(false);
  // On a phone the product's main scrolls: a picked one begins from its top.
  useLayoutEffect(() => { if (phone) document.querySelector(".pl-app main")?.scrollTo(0, 0); }, []);
  const of = (r: Row) => taken.get(r.id) ?? "yours";
  const sort = (s: Row["state"]) => rows.filter((r) => of(r) === s).sort(urgent);
  const now = [...sort("yours"), ...sort("running"), ...sort("quiet").filter((r) => r.min < 1440)];
  const done = sort("quiet").filter((r) => r.min >= 1440);
  // The next one down the list, round and round: by urgency it would come
  // back to a question left open.
  const waiting = [...new Set(st.rows.filter((r) => r.state === "yours" && r.ws !== ws).map((r) => r.ws))].sort(byName);
  const next = waiting.find((w) => byName(w, ws) > 0) ?? waiting[0];
  const n = AROUND[ws]?.done;
  const matter = (r: Row) => <Matter key={r.id} api={api} row={r} long open={open === r.id} onOpen={(o) => setOpen(o ? r.id : null)} />;
  return (
    <div className="on-one" data-seen={ws} data-whole={ws}>
      <header>
        {phone ? <ControlButton size="row" variant="quiet" presentation="icon" data-testid="on-back" aria-label="Takaisin työtiloihin" onPress={() => api.nav("/spaces")}><Icon name="back" /></ControlButton> : null}
        <div><h2>{ws}</h2><p>~/{ws}</p></div>
        {next ? <ControlButton size="row" variant="secondary" data-testid="next-waiting" onPress={() => pick(next)}>Seuraava odottava: {next}<Icon name="forward" /></ControlButton> : null}
      </header>
      <div className="on-acts"><ControlButton size="row" variant="primary" data-testid="conversation-start" onPress={() => api.go(newPath(ws))}><Icon name="plus" />Uusi keskustelu</ControlButton>
        <QuickTooltip label="Piilota työtila"><ControlButton size="row" variant="quiet" presentation="icon" data-testid="workspace-archive" aria-label="Piilota työtila" onPress={() => api.hide(ws)}><Icon name="eyeOff" /></ControlButton></QuickTooltip>
        <QuickTooltip label="Poista työtila"><ControlButton size="row" variant="quiet" presentation="icon" data-testid="delete-workspace" aria-label="Poista työtila" onPress={() => api.say("Poisto kysyy vahvistuksen kuten nyt.")}><Icon name="trash" /></ControlButton></QuickTooltip></div>
      <div className="on-cols">
        <section aria-label="Keskustelut">
          {now.length ? <Surface as="div" pad="none"><ul className="mt-list">{now.map(matter)}</ul></Surface> : <p className="pl-empty">{done.length ? "Mikään ei ole kesken." : `Ei avoimia keskusteluja. Käytit tätä viimeksi: ${usedOf(ws, rows)}.`}</p>}
          {done.length || n ? <div className="on-done">{done.length ? <h3>Aiemmat</h3> : null}{done.length ? <Surface as="div" pad="none"><ul className="mt-list">{done.map(matter)}</ul></Surface> : null}
            {n ? <button type="button" className="on-old" aria-expanded={old} onClick={() => setOld(!old)}><Icon name={old ? "down" : "forward"} />Arkistoidut <span className="ah-rail-count">{n}</span></button> : null}{old ? <p className="pl-empty">Tässä olisi arkistoitujen luettelo kuten nyt.</p> : null}</div> : null}
        </section>
        <Around api={api} ws={ws} />
      </div>
    </div>
  );
}
