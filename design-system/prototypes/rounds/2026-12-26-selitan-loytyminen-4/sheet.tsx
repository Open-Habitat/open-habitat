import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Menu as AriaMenu } from "react-aria-components";
import { ControlButton, ControlMenuItem } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { NowSections } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { Browser, Edge, EditorButton, Field, FileTabs, navRows, noop, Offer, Question, Ring, SoundRow, TerminalButton } from "./pieces";
import { PinnedNote } from "./pinned";
import type { Look } from "./place";
import { GROUPS, inPlace, KINDS, type Kind, SAID, T, words } from "./text";

// The sheet: each cell is a small window with production's own piece in it,
// and the explanation pinned to one control. The cell's edges are the
// screen's edges, so the box obeys the same rules as in the real view.

const Beside = ({ children }: { children: ReactNode }) => <div className="ps-beside"><Rail>{children}</Rail><Says /></div>;
const Bar = ({ children }: { children: ReactNode }) => <div className="ps-bar" data-bar="head"><b>Kevätretken bussi</b><span />{children}</div>;
const Rail = ({ children }: { children: ReactNode }) => <div className="ah-rail ps-rail">{children}</div>;
const IconButton = ({ icon, label, test, off }: { icon: IconName; label: string; test?: string; off?: boolean }) => <ControlButton size="row" variant="quiet" aria-label={label} title={label} data-testid={test} isDisabled={off}><Icon name={icon} /></ControlButton>;
const Archive = ({ off }: { off?: boolean }) => <ControlButton size="row" variant="secondary" data-testid="header-archive" isDisabled={off}>Arkistoi</ControlButton>;
const Quiet = () => <QuietSection rows={navRows("quiet")} choice={{ workspace: null, sort: "newest", onWorkspace: noop } as never} folded={false} onFold={noop} />;
const Now = () => <NowSections yours={navRows("waiting")} running={navRows("working")} />;
const Says = ({ from = 1, to = 2 }: { from?: number; to?: number }) => (
  <div className="ps-talk">{SAID.slice(from, to).map((s) => (s.who === "you" ? <UserMessage key={s.id} sourceText={s.text} onCopy={noop} time={s.time}><Markdown text={s.text} /></UserMessage> : <div key={s.id} data-reply><AssistantMessage streamState="complete" time={s.time} onCopy={noop}><Markdown text={s.text} /></AssistantMessage></div>))}</div>
);
const At = ({ at, children }: { at: string; children: ReactNode }) => <div className="ps-at" data-at={at}>{children}</div>;
const Tools = () => <div className="ps-tools" data-bar="foot"><IconButton icon="paperclip" label="Liitä" test="attach-file" /><ControlButton size="row" variant="quiet" aria-label="Komennot" data-testid="command-palette">/</ControlButton><ControlButton size="row" variant="quiet" aria-label="Tiedosto" data-testid="file-picker">@</ControlButton></div>;

type Scene = { h?: number; wide?: true; sel: string; draw: () => ReactNode; focus?: true; phone?: true; scroll?: string };
const id = (t: string) => `[data-testid="${t}"]`;
const SCENES: Record<string, Scene> = {
  header: { sel: id("toggle-editor"), draw: () => <><Bar><Ring /><EditorButton /><TerminalButton /></Bar><Says /></> },
  strip: { h: 330, sel: "[data-place=browser]", draw: () => <div className="ps-side"><Rail><Edge /></Rail><Says /></div> },
  text: { h: 250, sel: id("rename-workspace"), draw: () => <div className="ps-page"><h3>Työtila</h3><p className="ps-actions"><ControlButton size="row" data-testid="rename-workspace">Muuta näyttönimeä…</ControlButton><ControlButton size="row" data-testid="workspace-archive">Piilota</ControlButton></p></div> },
  send: { h: 320, sel: id("send"), draw: () => <div className="ps-foot"><Field start="Monelta bussi lähtee?" /></div> },
  file: { h: 320, sel: id("file-picker"), draw: () => <div className="ps-foot"><Field /></div> },
  ring: { sel: id("context-ring"), draw: () => <><Bar><Ring /><EditorButton /><TerminalButton /></Bar><Says /></> },
  row: { h: 300, wide: true, sel: `${id("rail-yours")} li:nth-child(2) ${id("agent-link")}`, draw: () => <Beside><Now /></Beside> },
  heading: { h: 300, wide: true, sel: `${id("rail-yours")} h2`, draw: () => <Beside><Now /></Beside> },
  mark: { h: 340, wide: true, sel: ".ah-row-mark", draw: () => <Beside><Now /></Beside> },
  field: { h: 300, sel: id("message-input"), draw: () => <div className="ps-foot"><Field start="Kirjoita muistutukseen myös, että eväät tulevat mukaan." /></div> },
  reply: { h: 420, wide: true, sel: "[data-reply]", draw: () => <Says from={0} /> },
  browser: { h: 420, wide: true, sel: id("browser-view"), draw: () => <div className="ps-split"><Says /><Browser /></div> },
  column: { h: 300, wide: true, sel: id("rail-quiet"), draw: () => <Beside><Quiet /></Beside> },
  offer: { h: 280, sel: id("file-offer"), draw: () => <div className="ps-page"><Offer /></div> },
  question: { h: 440, wide: true, sel: id("permission-question"), draw: () => <div className="ps-foot"><Question /></div> },
  menu: { h: 340, wide: true, sel: id("menu-settings"), draw: () => (
    <div className="ah-popover ah-account-menu ps-menu"><AriaMenu aria-label="Tilivalikko" onAction={noop}>
      {([["settings", "gear", "Asetukset"], ["explain", "explain", "Selitä tämä näkymä"], ["feedback", "message", "Palaute Habitatista…"], ["logout", "logout", "Kirjaudu ulos…"]] as [string, IconName, string][]).map(([k, icon, label]) => <ControlMenuItem key={k} id={k} data-testid={`menu-${k}`} textValue={label} danger={k === "logout"} className={k === "logout" ? "ah-menu-danger" : undefined}><Icon name={icon} /><span>{label}</span></ControlMenuItem>)}
    </AriaMenu></div>) },
  tab: { sel: '[role="tab"]:nth-child(2)', draw: () => <div className="ps-page"><FileTabs /></div> },
  switch: { h: 270, sel: id("sound-enabled"), draw: () => <div className="ps-page s-main"><SoundRow /></div> },
  popover: { h: 340, sel: id("rail-quiet-tile-kesamokki"), draw: () => <div className="ah-popover ah-quiet-popover ps-pop"><div className="ah-quiet-menu"><fieldset className="ah-quiet-tiles" aria-label="Työtilat">{[["all", "Kaikki", 6], ["kesamokki", "kesamokki", 3], ["yhdistys", "yhdistys", 2], ["kevatretki", "kevatretki", 1]].map(([k, name, n]) => <button key={k} type="button" className="ah-quiet-tile" data-testid={`rail-quiet-tile-${k}`} aria-pressed={k === "all"}><span className="ah-quiet-all" aria-hidden="true"><Icon name="grid" /></span><span className="ah-quiet-tile-name">{name}</span><span className="ah-quiet-tile-count">{n}</span></button>)}</fieldset><div className="ah-quiet-foot"><ControlButton size="inline">Valmis</ControlButton></div></div></div> },
  half: { h: 300, wide: true, sel: `${id("rail-quiet")} li:nth-child(4) ${id("agent-link")}`, scroll: ".ps-scroll", draw: () => <Beside><div className="ps-scroll"><Quiet /></div></Beside> },
  disabled: { sel: id("header-archive"), draw: () => <><Bar><EditorButton /><Archive off /></Bar><Says /></> },
  primary: { sel: id("workspace-create"), draw: () => <div className="ps-page ps-head"><h3>Työtilat</h3><ControlButton size="row" variant="primary" data-testid="workspace-create">Uusi työtila</ControlButton></div> },
  pressed: { sel: id("toggle-terminal"), draw: () => <><Bar><EditorButton /><TerminalButton on /></Bar><Says /></> },
  focused: { h: 250, sel: id("attach-file"), focus: true, draw: () => <div className="ps-foot"><Tools /></div> },
  tl: { sel: id("close-navigation"), draw: () => <At at="tl"><IconButton icon="menu" label="Sulje navigaatio" test="close-navigation" /></At> },
  t: { sel: id("conversation-rename"), draw: () => <At at="t"><ControlButton size="row" variant="quiet" data-testid="conversation-rename">Kevätretken bussi</ControlButton></At> },
  tr: { sel: id("header-archive"), draw: () => <At at="tr"><Archive /></At> },
  l: { sel: id("rail-shares"), draw: () => <At at="l"><IconButton icon="outputs" label="Tuotokset" test="rail-shares" /></At> },
  r: { sel: id("browser-close"), draw: () => <At at="r"><IconButton icon="cross" label="Sulje näkymä" test="browser-close" /></At> },
  bl: { sel: id("account-menu-trigger"), draw: () => <At at="bl"><ControlButton size="row" data-testid="account-menu-trigger">Aino</ControlButton></At> },
  b: { sel: id("command-palette"), draw: () => <At at="b"><ControlButton size="row" variant="quiet" aria-label="Komennot" data-testid="command-palette">/</ControlButton></At> },
  br: { sel: id("dictation-mic"), draw: () => <At at="br"><IconButton icon="mic" label="Sanelu" test="dictation-mic" /></At> },
  close: { h: 250, sel: id("command-palette"), draw: () => <div className="ps-foot"><Tools /></div> },
  covers: { h: 320, wide: true, sel: id("workspace-archive"), draw: () => <div className="ps-page ps-dense"><p className="ps-actions"><ControlButton size="row">Jaa…</ControlButton><ControlButton size="row">Git</ControlButton><ControlButton size="row">Tiedostot</ControlButton><ControlButton size="row">Ajastukset</ControlButton><ControlButton size="row">Tuotokset</ControlButton></p><p className="ps-actions"><ControlButton size="row">Muuta näyttönimeä…</ControlButton><ControlButton size="row" data-testid="workspace-archive">Piilota työtila</ControlButton><ControlButton size="row">Poista työtila…</ControlButton><ControlButton size="row">Säännöt</ControlButton></p><p className="ps-actions"><ControlButton size="row" variant="primary">Uusi keskustelu</ControlButton><ControlButton size="row">Kopioi polku</ControlButton><ControlButton size="row">Avaa GitHubissa</ControlButton><ControlButton size="row">Arkisto</ControlButton></p><p className="ps-actions"><ControlButton size="row">Avaa editori</ControlButton><ControlButton size="row">Avaa pääte</ControlButton><ControlButton size="row">Tallennustila</ControlButton></p></div> },
  drawer: { h: 340, phone: true, sel: id("browser-rail-row"), draw: () => <Rail><div className="ps-drawer">{([["home", "Etusivu", "home-link"], ["outputs", "Tuotokset", "rail-shares"], ["clock", "Ajastukset", "rail-schedules"], ["browser", "Oma selain", "browser-rail-row"], ["access", "Agentin käytössä", "rail-resources"]] as [IconName, string, string][]).map(([icon, label, test]) => <button key={test} type="button" data-testid={test}><Icon name={icon} />{label}</button>)}</div></Rail> },
  more: { h: 380, phone: true, sel: id("menu-archive"), draw: () => <div className="ah-popover ah-header-menu ps-more"><AriaMenu aria-label="Keskustelun toiminnot" onAction={noop}>{[["toggle-editor", "Editori"], ["toggle-terminal", "Pääte"], ["details", "Tiedot"], ["rename", "Nimeä uudelleen"], ["archive", "Arkistoi"]].map(([k, label]) => <ControlMenuItem key={k} id={k} data-testid={`menu-${k}`} textValue={label}><span>{label}</span></ControlMenuItem>)}</AriaMenu></div> },
  thumb: { h: 330, phone: true, sel: id("dictation-mic"), draw: () => <div className="ps-foot"><Field /></div> },
};

function Cell({ kind, look, hover, phone, go, others }: { kind: Kind; look: Look; hover: boolean; phone: boolean; go: (id: string) => void; others: (id: string) => void }) {
  const scene = SCENES[kind.id];
  const win = useRef<HTMLDivElement>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const said = words(kind, kind.id === "disabled");
  const touch = !!scene.phone || phone;
  useLayoutEffect(() => {
    let f = 0;
    // A menu's rows are drawn a moment after the menu.
    const find = (tries: number) => {
      const w = win.current;
      const target = w?.querySelector<HTMLElement>(scene.sel);
      if (!w || !target) {
        if (tries) f = requestAnimationFrame(() => find(tries - 1));
        else console.error(`No control in the cell ${kind.id}`);
        return;
      }
      if (scene.scroll) {
        const s = w.querySelector<HTMLElement>(scene.scroll);
        if (s) s.scrollTop += target.getBoundingClientRect().top - s.getBoundingClientRect().top + target.offsetHeight * 0.38;
      }
      if (scene.focus) target.setAttribute("data-ah-state", "focus");
      setEl(target);
    };
    find(30);
    return () => cancelAnimationFrame(f);
  }, [scene, kind.id]);
  const close = () => { setLeaving(true); setTimeout(() => { setOpen(false); setLeaving(false); }, 110); };
  const pin = open && !hover && el && win.current;
  return (
    <article className="ps-cell" data-kind={kind.id} data-wide={scene.wide} data-phone={scene.phone}>
      <header><h3>{kind.label}</h3>
        {!open && !hover ? <button type="button" className="ps-again" onClick={() => setOpen(true)}>Kiinnitä</button> : null}
        {inPlace(kind, phone) || (kind.phone === "only" && !phone) ? <button type="button" className="ps-go" id={`go-${kind.id}`} onClick={() => go(kind.id)}>Paikallaan →</button> : null}</header>
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a press on the control lets go, as in the product; the control has its own keys. */}
      <div className="ps-win" ref={win} style={{ height: scene.h ?? 230 }} onClick={(e) => { if (open && !hover && el?.contains(e.target as Node)) close(); }}>
        {scene.draw()}
        {pin ? <PinnedNote look={look} el={el} within={pin} name={said.name} touch={touch} leaving={leaving} onClose={close} foot={<button type="button" onClick={() => others(kind.id)}>{T.others}</button>}><span>{said.lead}</span></PinnedNote> : null}
      </div>
      {kind.note ? <p>{kind.note}</p> : null}
    </article>
  );
}

/** What else draws a frame or a box: told apart at a glance. */
function Apart({ look }: { look: Look }) {
  const win = useRef<HTMLDivElement>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(true);
  useLayoutEffect(() => { setEl(win.current?.querySelector<HTMLElement>("[data-testid=toggle-editor]") ?? null); }, []);
  const said = words(KINDS[0]);
  return (
    <section className="ps-group ps-apart"><h2>Näin sen erottaa muista</h2>
      <div className="ps-grid">
        <article className="ps-cell" data-kind="apart-hover"><header><h3>Hiirellä haettu</h3></header><div className="ps-win" style={{ height: 190 }}><Bar><EditorButton /><TerminalButton /></Bar><div className="ps-hover"><b>{said.name}</b><p>{said.lead}</p></div></div><p>Harmaa reuna. Ei merkkiä kohdassa eikä rastia. Lähtee hiiren mukana.</p></article>
        <article className="ps-cell" data-kind="apart-focus"><header><h3>Näppäimistön kohdistus</h3></header><div className="ps-win" style={{ height: 190 }}><Bar><span data-ps-focus><EditorButton /></span><TerminalButton /></Bar></div><p>Kehys tiiviisti kohdan ympärillä. Mikään ei lähde siitä.</p></article>
        <article className="ps-cell" data-kind="apart-pin"><header><h3>Kiinnitetty</h3>{open ? null : <button type="button" className="ps-again" onClick={() => setOpen(true)}>Kiinnitä</button>}</header><div className="ps-win" style={{ height: 190 }} ref={win}><Bar><EditorButton /><TerminalButton /></Bar>{open && el && win.current ? <PinnedNote look={look} el={el} within={win.current} name={said.name} onClose={() => setOpen(false)}><span>{said.lead}</span></PinnedNote> : null}</div><p>{look === "line" ? "Kehys irti kohdasta, viiva, vihreä reuna ja rasti." : look === "beak" ? "Nokka kohdassa, vihreä reuna ja rasti. Ei kehystä." : "Vihreä pinta kohdan ympärillä ja rasti."}</p></article>
        <article className="ps-cell" data-kind="apart-agent"><header><h3>Agentti selaimessa</h3></header><div className="ps-win" style={{ height: 190 }}><Browser /></div><p>Katkoviiva sivun ympärillä ja vuoro sanana palkissa. Kiinnitetyn merkki on aina yhtenäinen.</p></article>
      </div>
    </section>
  );
}

export function Sheet({ look, hover, phone, go, others }: { look: Look; hover: boolean; phone: boolean; go: (id: string) => void; others: (id: string) => void }) {
  return (
    <main className="ps-sheet" data-testid="sheet">
      <Apart look={look} />
      {GROUPS.map(([g, label]) => <section key={g} className="ps-group" id={`g-${g}`}><h2>{label}</h2><div className="ps-grid">{KINDS.filter((k) => k.group === g).map((k) => <Cell key={k.id} kind={k} look={look} hover={hover} phone={phone} go={go} others={others} />)}</div></section>)}
    </main>
  );
}
