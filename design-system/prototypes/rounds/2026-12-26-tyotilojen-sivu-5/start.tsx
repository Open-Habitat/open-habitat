import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { type Row, usedOf } from "./data";
import { type Api, byName, Clone, countOf, Find, FIND_FROM, Hidden, listKeys, Nothing, Refresh, Start, Tile, useFind, wsPath } from "./shared";

/** 4: round 4's page, line for line (its iconed switch left out). */
export function SpacesPage({ api }: { api: Api }) {
  const { st, phone } = api;
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const live = (w: string) => countOf(st, w, "yours") + countOf(st, w, "running") > 0;
  const now = q ? [] : st.spaces.filter(live).sort((a, b) => Number(!!countOf(st, b, "yours")) - Number(!!countOf(st, a, "yours")) || byName(a, b));
  const rest = q ? hits : st.spaces.filter((w) => !live(w)).sort(byName);
  const order = { yours: 0, running: 1, quiet: 2 };
  const talks = (w: string) => st.rows.filter((r) => r.ws === w).sort((a, b) => order[a.state] - order[b.state] || a.min - b.min);
  const title = (w: string) => <button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} onClick={() => api.go(wsPath(w))}><Tile ws={w} /><span>{w}</span><small>{q && live(w) ? "kesken" : usedOf(w, st.rows)}</small></button>;
  const n = (s: Row["state"]) => st.rows.filter((r) => r.state === s).length;
  return (
    <div className="pl-page" data-testid="spaces-page" onKeyDown={listKeys}>
      <header><div><h1>Työtilat</h1>{st.spaces.length ? <p>{st.spaces.length === 1 ? "1 työtila" : `${st.spaces.length} työtilaa`} · {n("yours")} odottaa sinua · {n("running")} käynnissä</p> : null}</div>
        {st.spaces.length ? <><Refresh api={api} /><ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="folderPlus" />Uusi työtila</ControlButton></> : null}</header>
      {st.spaces.length ? null : <Nothing api={api} />}
      {st.spaces.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
      {st.clone ? <Clone /> : null}
      {now.length ? <section aria-labelledby="pl-now"><h2 id="pl-now">Kesken</h2><ul className="pl-now">{now.map((w) => {
        const all = talks(w);
        return <li key={w} data-seen={w}><div>{title(w)}<Start api={api} ws={w} /></div>
          <ul>{all.slice(0, 3).map((r) => <li key={r.id}><button type="button" data-wait={r.state === "yours" || undefined} data-testid={`talk-${r.id}`} onClick={() => api.go(`/c/${r.id}`)}><i className="pl-dot" data-state={r.state} aria-hidden="true" /><span>{r.title}</span><small>{r.state === "yours" ? "Sinun vuorosi" : r.state === "running" ? "Työskentelee" : usedOf(w, [r])}</small></button></li>)}
            {all.length > 3 ? <li><button type="button" onClick={() => api.go(wsPath(w))}><i aria-hidden="true" /><small>{all.length - 3} muuta</small></button></li> : null}</ul></li>;
      })}</ul></section> : null}
      {rest.length ? <section aria-label={q ? "Osumat" : "Muut"}>{now.length ? <h2>Muut</h2> : null}<ul className="pl-rest">{rest.map((w, i) => <li key={w} data-first={(!!q && i === 0) || undefined}>{title(w)}<Start api={api} ws={w} /></li>)}</ul></section> : st.spaces.length && q ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
      <Hidden key={String(!!q)} api={api} force={q} />
    </div>
  );
}
