import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/HomeWorkspaces.css";
import { AppShell, WorkspaceRail, AgentNavItem } from "../../../../web/src/components/Navigation";
import { Surface } from "../../../../web/src/components/Surface";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { StatusMark } from "../../../../web/src/components/Status";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  data, funcs, states, sourceOf, sourceState, REPO, COMPANY,
  type Func, type FuncId, type StateId, type SourceState, type Tool, type Kind,
} from "./data";
import "./round.css";

export const title = "Toimintojen etusivut 1 · Mitä talouden, myynnin ja projektien ihminen näkee ensin";
export const check = {
  ready: "#f-talous",
  clicks: [
    ["[data-tool=tasmays]", "#start", "#d-close", "[data-testid=segment-Raportti]", "#st-missing", "[data-tool=kuitit]", "#st-stale", "#st-building", "#st-new", "#f-myynti", "#f-projektit", "#other-myynti"],
    ["[data-go=t1]", "#st-stale", "#rebuild", "#st-missing", "#st-building", "#st-new", "#first", "#f-myynti", "#f-projektit", "#st-fresh"],
    ["[data-wait=w1]", "#routines", "[data-routine=r1]", "#st-stale", "#st-missing", "#st-building", "#st-new", "#f-myynti", "#f-projektit"],
    ["#show-path", "#st-new", "[data-step=s1]", "[data-step=s2]", "#st-missing", "#st-stale", "#st-building", "#f-myynti", "#f-projektit", "#show-path", "#to-quick"],
  ],
};
const names = ["Hakemisto", "Tilannekuva", "Vuoroni", "Polku"];
const lines = [
  "Hakemisto: toiminnon valmiit työkalut, raportit ja ohjatut tehtävät korteilla. Vastuuhenkilö ylläpitää, kaikki näkevät saman.",
  "Tilannekuva: agentti kokoaa joka aamu toiminnon tärkeimmät asiat lähteistä. Lähde ja havaintoaika näkyvät joka rivillä.",
  "Vuoroni: vain sinua odottavat asiat ja agentin keskeneräiset työt tässä toiminnossa. Toiminnon rutiinit ovat yhden painalluksen takana.",
  "Polku: uudelle ihmiselle toiminnon ensimmäiset tehtävät ja pelisäännöt. Osaavalle sama sivu tiivistyy pikavalinnoiksi.",
];

/* ---------- Shared pieces ---------- */

const mark: Record<SourceState, { label: string; tone: "success" | "warning" | "neutral" | "info"; kind: "success" | "unknown" | "neutral" | "working" | "pill" }> = {
  fresh: { label: "Tuore", tone: "success", kind: "success" },
  unchanged: { label: "Ei muutosta", tone: "success", kind: "success" },
  failed: { label: "Tietoa ei saatu", tone: "warning", kind: "unknown" },
  missing: { label: "Ei yhteyttä", tone: "neutral", kind: "neutral" },
  building: { label: "Haetaan", tone: "info", kind: "working" },
  pending: { label: "Jonossa", tone: "neutral", kind: "neutral" },
};
function SourceMark({ s }: { s: SourceState }) {
  const m = mark[s];
  return <StatusMark label={m.label} tone={m.tone} kind={m.kind} animated={s === "building" ? "running" : false} />;
}
/** "Kirjanpito · havaittu 7.30": the source and when it was seen, always together. */
function Stamp({ f, st, source, observed, bare }: { f: Func; st: StateId; source: string; observed?: string; bare?: boolean }) {
  const s = sourceState(f, st, source);
  const src = sourceOf(f, source);
  return (
    <span className="fh-stamp" data-state={s}>
      <SourceMark s={s} />
      {!bare && <span>{src.name}</span>}
      <span className="fh-faint">
        {s === "failed" ? "viimeksi saatu eilen 7.30" : s === "missing" ? "ei yhdistetty sinulle" : s === "building" ? "luetaan nyt" : s === "pending" ? "odottaa vuoroaan" : `havaittu ${observed ?? "7.30"}`}
      </span>
    </span>
  );
}
function Missing({ f, compact }: { f: Func; compact?: boolean }) {
  const [asked, setAsked] = useState(false);
  const src = sourceOf(f, f.missingSource);
  return (
    <div className="fh-callout" data-tone="neutral" role="status">
      <Icon name="plug" />
      <div>
        <strong>{src.name} ei ole yhdistetty sinulle.</strong>
        {!compact && <> Tämä sivu ei näe sitä, joten siihen liittyvät asiat puuttuvat alta. Puuttuminen ei tarkoita, ettei asioita ole.</>}
        {asked && <p className="fh-faint">Yhdistäminen avautuisi Asetuksissa ({src.via}).</p>}
      </div>
      <ControlButton size="row" variant="secondary" id="connect" onPress={() => setAsked(true)}>Yhdistä {src.via.split(",")[0]}</ControlButton>
    </div>
  );
}
function Started({ what }: { what: string }) {
  return (
    <p className="fh-started" role="status">
      <Icon name="check" /> Uusi keskustelu avattu: <strong>{what}</strong>. Pyyntö odottaa kentässä Lähetä-painallusta.
    </p>
  );
}
function Provenance({ who, where, mine }: { who: ReactNode; where: ReactNode; mine: ReactNode }) {
  return (
    <aside className="fh-prov" aria-label="Kuka sivun määrittelee ja missä se asuu">
      <div><span>Määrittelee</span><p>{who}</p></div>
      <div><span>Asuu</span><p>{where}</p></div>
      <div><span>Henkilökohtainen</span><p>{mine}</p></div>
    </aside>
  );
}
const code = (t: string) => <code className="fh-code">{t}</code>;

/* ---------- Direction 1: Hakemisto ---------- */
function Directory({ f, st, setFunc }: { f: Func; st: StateId; setFunc: (id: FuncId) => void }) {
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [open, setOpen] = useState<Tool | null>(null);
  const [started, setStarted] = useState<string | null>(null);
  const isNew = st === "new";
  const shown = f.tools.filter((t) => kind === "all" || t.kind === kind);
  const firsts = f.tools.slice(0, 2).map((t) => t.id);
  return (
    <div className="fh-page">
      <header className="fh-head">
        <div>
          <p className="fh-eyebrow">{COMPANY} · {f.label}</p>
          <h1>{f.label}: työkalut ja raportit</h1>
          <p className="fh-faint">{f.tools.length} valmista, ylläpitäjä {f.owner.name} ({f.owner.role}). Valitse kortti, niin näet mitä se tekee ennen kuin aloitat.</p>
        </div>
      </header>
      {isNew && (
        <div className="fh-callout" data-tone="info" role="status">
          <Icon name="spark" />
          <div><strong>Uusi täällä?</strong> {f.owner.name} suosittelee aloittamaan kahdesta merkitystä kortista. Et ole vielä käyttänyt yhtäkään, joten ”Sinä”-rivit puuttuvat.</div>
        </div>
      )}
      {st === "missing" && <Missing f={f} compact />}
      <div className="fh-filter">
        <Segmented
          label="Laji"
          value={kind}
          onChange={setKind}
          options={[
            { id: "all", label: "Kaikki" },
            { id: "Raportti", label: "Raportit" },
            { id: "Työkalu", label: "Työkalut" },
            { id: "Ohjattu tehtävä", label: "Ohjatut" },
          ]}
        />
      </div>
      <div className={`fh-dir${open ? " fh-dir-open" : ""}`}>
        <div className="fh-cards">
          {shown.map((t) => {
            const s = sourceState(f, st, t.source);
            const running = st === "building" && t.running;
            return (
              <button key={t.id} type="button" className="fh-card" data-tool={t.id} aria-pressed={open?.id === t.id} onClick={() => { setOpen(t); setStarted(null); }}>
                <span className="fh-card-top">
                  <span className="fh-kind" data-kind={t.kind}>{t.kind}</span>
                  {isNew && firsts.includes(t.id) && <span className="fh-tag" data-tone="accent">Aloita tästä</span>}
                  {s === "missing" && <span className="fh-tag">Tarvitsee yhteyden</span>}
                </span>
                <strong>{t.title}</strong>
                <span className="fh-purpose">{t.purpose}</span>
                <span className="fh-facts">
                  <span><Icon name="user" /> {t.owner}</span>
                  {running ? (
                    <span className="fh-run" data-tone="info"><StatusMark label="Ajossa nyt" tone="info" kind="working" animated="running" /> {t.running}</span>
                  ) : s === "failed" && t.schedule ? (
                    <span className="fh-run" data-tone="warn"><StatusMark label="Tänään ei ajettu" tone="warning" kind="unknown" /> {sourceOf(f, t.source).name}: tietoa ei saatu 7.31</span>
                  ) : (
                    <span className="fh-run"><Icon name="clock" /> Viimeisin {t.last}</span>
                  )}
                  {!isNew && t.mine && <span className="fh-faint">Sinä: {t.mine}</span>}
                </span>
              </button>
            );
          })}
        </div>
        {open && (
          <Surface as="aside" className="fh-detail" aria-label={open.title}>
            <header>
              <span className="fh-kind" data-kind={open.kind}>{open.kind}</span>
              <button type="button" id="d-close" className="fh-icon" aria-label="Sulje" onClick={() => setOpen(null)}><Icon name="cross" /></button>
            </header>
            <h2>{open.title}</h2>
            <p>{open.purpose}</p>
            <dl>
              <dt>Omistaja</dt><dd>{open.owner}</dd>
              <dt>Lähde</dt><dd><Stamp f={f} st={st} source={open.source} observed="7.30" /></dd>
              {open.schedule && <><dt>Ajastus</dt><dd>{open.schedule}, kaikille yhteinen ajo</dd></>}
              <dt>Viimeisin</dt><dd>{open.last}</dd>
              <dt>Sinä</dt><dd>{!isNew && open.mine ? open.mine : "Et ole vielä käyttänyt"}</dd>
            </dl>
            {sourceState(f, st, open.source) === "missing" ? (
              <Missing f={f} compact />
            ) : started === open.id ? (
              <Started what={open.title} />
            ) : (
              <ControlButton size="row" variant="primary" id="start" onPress={() => setStarted(open.id)}>
                {open.kind === "Raportti" ? "Avaa uusin raportti" : "Aloita"}
              </ControlButton>
            )}
          </Surface>
        )}
      </div>
      <p className="fh-others">
        Muiden toimintojen hakemistot:{" "}
        {funcs.filter(([id]) => id !== f.id).map(([id, label]) => (
          <button key={id} type="button" id={`other-${id}`} className="fh-link" onClick={() => setFunc(id)}>{label} ({data[id].tools.length})</button>
        ))}
        <span className="fh-faint"> · HR ja hallinto (4) · Johto ja hallitus (3) · Tuotekehitys (6)</span>
      </p>
      <Provenance
        who={<>{f.owner.name}, {f.gen} vastuuhenkilö. Hän lisää ja poistaa kortit; jokainen työkalu on taito, jonka voi kokeilla ennen lisäämistä.</>}
        where={<>Yhteinen repo {code(REPO)}, kansio {code(`${f.id}/`)}: {code("hakemisto.md")} ja taidot {code(".agents/skills/")}. Yhteinen ”Viimeisin” tulee ajastettujen ajojen lokista.</>}
        mine={<>”Sinä”-rivi luetaan vain {f.person.gen} omista keskusteluista eikä tallennu repoon.</>}
      />
    </div>
  );
}

/* ---------- Direction 2: Tilannekuva ---------- */
function Snapshot({ f, st, setSt }: { f: Func; st: StateId; setSt: (s: StateId) => void }) {
  const [go, setGo] = useState<string | null>(null);
  const [rebuilt, setRebuilt] = useState(false);
  const eff = st;
  if (st === "new")
    return (
      <div className="fh-page">
        <SnapHead f={f} sub="Tilannekuvaa ei ole vielä koottu sinulle." />
        <Surface className="fh-empty">
          <h2>Ensimmäinen tilannekuvasi</h2>
          <p>{f.owner.name} on määritellyt, mitä {f.gen} tilannekuva kokoaa. Agentti kokoaa sen sinun tunnuksillasi, joten näet vain sen, mihin sinulla on pääsy.</p>
          <ul className="fh-plan">
            {f.snapshot.map((sec) => (
              <li key={sec.source}><strong>{sourceOf(f, sec.source).name}</strong> <span className="fh-faint">({sourceOf(f, sec.source).via})</span>: {sec.covers}</li>
            ))}
          </ul>
          <div className="fh-row">
            <ControlButton size="row" variant="primary" id="first" onPress={() => { setSt("building"); setTimeout(() => setSt("fresh"), 1500); }}>Kokoa ensimmäinen nyt</ControlButton>
            <span className="fh-faint">Sen jälkeen arkisin 7.30.</span>
          </div>
        </Surface>
        <SnapProv f={f} />
      </div>
    );
  const sources = f.snapshot.map((s) => sourceState(f, eff, s.source));
  const done = sources.filter((s) => s !== "building" && s !== "pending").length;
  return (
    <div className="fh-page">
      <SnapHead
        f={f}
        sub={st === "building" ? `Kokoaa nyt · ${done}/${sources.length} lähdettä valmis · aloitettu 9.40` : `Koottu tänään 7.30 · seuraava huomenna 7.30`}
        action={st !== "building" && <ControlButton size="row" variant="secondary" id="rebuild" onPress={() => setRebuilt(true)}>{rebuilt ? "Koottu uudelleen 9.41" : "Kokoa nyt"}</ControlButton>}
      />
      {st === "stale" && (
        <div className="fh-callout" data-tone="warn" role="status">
          <Icon name="warning" />
          <div>
            <strong>{sourceOf(f, f.staleSource).name}: tietoa ei saatu tänä aamuna.</strong> Lähde ei vastannut 7.31{rebuilt ? " eikä uudelleen 9.41" : ""}. Sen kohdalla näkyy eilinen tieto, ei tämän päivän tilanne. Muut lähteet ovat tuoreita.
          </div>
        </div>
      )}
      {st === "missing" && <Missing f={f} />}
      <div className="fh-snap">
        {f.snapshot.map((sec) => {
          const s = sourceState(f, eff, sec.source);
          return (
            <Surface as="section" key={sec.source} className="fh-sec" data-state={s} pad="none" divided>
              <header className="fh-sec-head">
                <h2>{sourceOf(f, sec.source).name}</h2>
                <Stamp f={f} st={eff} source={sec.source} observed={sec.observed} bare />
              </header>
              {s === "missing" ? (
                <p className="fh-sec-note">Ei yhteyttä, joten tästä lähteestä ei tiedetä mitään. Tämä ei ole sama kuin ”ei muutosta”.</p>
              ) : s === "building" || s === "pending" ? (
                <div className="fh-skel" aria-busy="true"><span /><span /></div>
              ) : (
                <>
                  {s === "failed" && <p className="fh-sec-note" data-tone="warn"><Icon name="clock" /> Eilinen tieto (ti 15.12. 7.30). Tämän aamun tilannetta ei saatu.</p>}
                  {sec.items.map((i) => (
                    <div key={i.id} className="fh-item" data-tone={i.tone} data-old={s === "failed" || undefined}>
                      <span className="fh-dot" data-tone={i.tone} aria-hidden />
                      <div>
                        <strong>{i.text}</strong>
                        <span className="fh-faint">{i.detail}</span>
                        {go === i.id && <Started what={i.go} />}
                      </div>
                      {go !== i.id && <ControlButton size="row" variant="quiet" data-go={i.id} onPress={() => setGo(i.id)}>{i.go} →</ControlButton>}
                    </div>
                  ))}
                  {sec.unchanged && (
                    <p className="fh-unchanged"><Icon name="check" /> <span><strong>Ei muutosta.</strong> {sec.unchanged} Tarkistettu {sec.observed}.</span></p>
                  )}
                </>
              )}
            </Surface>
          );
        })}
      </div>
      <SnapProv f={f} />
    </div>
  );
}
function SnapHead({ f, sub, action }: { f: Func; sub: string; action?: ReactNode }) {
  return (
    <header className="fh-head">
      <div>
        <p className="fh-eyebrow">{COMPANY} · {f.label}</p>
        <h1>{f.label} tänään</h1>
        <p className="fh-faint">{sub}</p>
      </div>
      {action}
    </header>
  );
}
function SnapProv({ f }: { f: Func }) {
  return (
    <Provenance
      who={<>{f.owner.name} ({f.owner.role}) määrittelee reseptin: lähteet, mitä nostetaan ja milloin kootaan.</>}
      where={<>Resepti yhteisessä repossa {code(`${REPO} › ${f.id}/tilannekuva.md`)}. Koottu kuva {f.person.gen} omassa tilassa.</>}
      mine={<>Kuva kootaan {f.person.gen} tunnuksilla ja näyttää vain sen, mihin hänellä on pääsy. Luvut eivät palaa repoon.</>}
    />
  );
}

/* ---------- Direction 3: Minun vuoroni ---------- */
function MyTurn({ f, st }: { f: Func; st: StateId }) {
  const [openWait, setOpenWait] = useState<string | null>(null);
  const [routines, setRoutines] = useState(st === "new");
  const [ran, setRan] = useState<string | null>(null);
  const waits = st === "new" ? [] : f.waits.filter((w) => sourceState(f, st, w.source) !== "missing");
  const work = st === "new" ? [] : f.work;
  const building = st === "building";
  return (
    <div className="fh-page fh-turn">
      <header className="fh-head">
        <div>
          <p className="fh-eyebrow">{f.person.name} · {f.label}</p>
          <h1>Sinun vuorosi</h1>
          <p className="fh-faint">
            {st === "new" ? "Ei vielä mitään odottamassa." : building ? "Luetaan keskustelujasi ja lähteitä…" : `${waits.length} odottaa sinua · ${work.length} agentin työtä kesken · päivitetty 9.40`}
          </p>
        </div>
        <ControlButton size="row" variant="secondary" id="routines" onPress={() => setRoutines(!routines)} aria-expanded={routines}>
          <Icon name="run" /> {f.gen.charAt(0).toUpperCase() + f.gen.slice(1)} rutiinit ({f.routines.length})
        </ControlButton>
      </header>
      {routines && (
        <Surface className="fh-routines" level="sunken" pad="row">
          <p className="fh-faint">Koko toiminnon yhteiset rutiinit. Käynnistys avaa keskustelun sinun nimissäsi.</p>
          <ul>
            {f.routines.map((r) => (
              <li key={r.id}>
                <span><strong>{r.title}</strong> <span className="fh-faint">{r.when}</span></span>
                {ran === r.id ? <span className="fh-ok"><Icon name="check" /> Käynnistetty</span> : (
                  <ControlButton size="row" variant="quiet" data-routine={r.id} onPress={() => setRan(r.id)}>Käynnistä</ControlButton>
                )}
              </li>
            ))}
          </ul>
        </Surface>
      )}
      {st === "missing" && <Missing f={f} compact />}
      {st === "stale" && (
        <div className="fh-callout" data-tone="warn" role="status">
          <Icon name="warning" />
          <div><strong>{sourceOf(f, f.staleSource).name}: tietoa ei saatu 7.31 jälkeen.</strong> Sieltä tulevat pyynnöt voivat puuttua tai olla vanhoja. Alla ne on merkitty.</div>
        </div>
      )}
      <section className="fh-col">
        <h2>Odottaa sinua</h2>
        {building ? (
          <div className="fh-skel" aria-busy="true"><span /><span /><span /></div>
        ) : waits.length === 0 ? (
          <Surface className="fh-empty-row" level="sunken" pad="row">
            {st === "new" ? (
              <p>Sinulle ei odota mitään, ja se on tavallista ensimmäisenä päivänä. Tänne tulevat agentin kysymykset, kollegoiden pyynnöt ja tarkistettavat luonnokset, kun aloitat työn {f.ine}. Rutiinit yllä ovat hyvä alku.</p>
            ) : <p>Ei odottavia.</p>}
          </Surface>
        ) : (
          <Surface pad="none" divided>
            {waits.map((w) => {
              const s = sourceState(f, st, w.source);
              return (
                <div key={w.id} className="fh-wait" data-old={s === "failed" || undefined}>
                  <span className="fh-kind" data-kind={w.kind}>{w.kind}</span>
                  <div>
                    <p>{w.text}</p>
                    <span className="fh-faint">{w.from} · {w.age}{s === "failed" ? " · lähteestä ei saatu tuoreempaa tietoa" : ""}</span>
                    {openWait === w.id && <Started what={`${w.kind}, ${w.from.split(",")[0].toLowerCase() === "agentti" ? "agentilta" : w.from}`} />}
                  </div>
                  {openWait !== w.id && <ControlButton size="row" variant="secondary" data-wait={w.id} onPress={() => setOpenWait(w.id)}>{w.kind === "Hyväksyntä" ? "Käsittele" : w.kind === "Tarkista" ? "Avaa" : "Vastaa"}</ControlButton>}
                </div>
              );
            })}
          </Surface>
        )}
      </section>
      <section className="fh-col">
        <h2>Agentin työt kesken</h2>
        {building ? (
          <div className="fh-skel" aria-busy="true"><span /><span /></div>
        ) : work.length === 0 ? (
          <Surface className="fh-empty-row" level="sunken" pad="row"><p>Agentilla ei ole sinulle keskeneräistä työtä.</p></Surface>
        ) : (
          <Surface pad="none" divided>
            {work.map((k) => (
              <div key={k.id} className="fh-wait">
                <StatusMark
                  label={k.state === "working" ? "Työskentelee" : k.state === "waiting" ? "Odottaa muita" : "Tauolla"}
                  tone={k.state === "working" ? "info" : "neutral"}
                  kind={k.state === "working" ? "working" : "neutral"}
                  animated={k.state === "working" ? "running" : false}
                />
                <div><p>{k.title}</p><span className="fh-faint">{k.detail}</span></div>
              </div>
            ))}
            <p className="fh-unchanged"><Icon name="check" /> <span><strong>Ei muutosta</strong> muissa keskusteluissasi 8.00 jälkeen.</span></p>
          </Surface>
        )}
      </section>
      <Provenance
        who={<>{f.person.name} itse: mitkä keskustelut, lähteet ja kollegoiden pyynnöt kuuluvat {f.gen} vuoroon. Oletuksena keskustelut työtilasta {code(f.workspace)}.</>}
        where={<>{f.person.gen} omassa tilassa, ei yhteisessä repossa. Rutiinit tulevat repon {code(`${REPO} › ${f.id}/rutiinit/`)} kansiosta.</>}
        mine={<>Koko sivu on henkilökohtainen. Kollega näkee oman versionsa, ei tätä.</>}
      />
    </div>
  );
}

/* ---------- Direction 4: Polku ---------- */
function Path({ f, st }: { f: Func; st: StateId }) {
  const [mode, setMode] = useState<"path" | "quick">(st === "new" ? "path" : "quick");
  const [done, setDone] = useState<string[]>([]);
  const total = f.steps.reduce((m, s) => m + s.minutes, 0);
  const rules = (
    <div className="fh-rules">
      <div data-tone="ok"><h3><Icon name="check" /> Agentti saa</h3><ul>{f.rules.may.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <div data-tone="ask"><h3><Icon name="shieldAsk" /> Kysyy ensin</h3><ul>{f.rules.asks.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <div data-tone="never"><h3><Icon name="lock" /> Ei koskaan</h3><ul>{f.rules.never.map((r) => <li key={r}>{r}</li>)}</ul></div>
    </div>
  );
  if (mode === "quick")
    return (
      <div className="fh-page">
        <header className="fh-head">
          <div>
            <p className="fh-eyebrow">{COMPANY} · {f.label}</p>
            <h1>{f.label}</h1>
            <p className="fh-faint">Polku tehty {st === "new" ? "0" : f.steps.length}/{f.steps.length}. Pikavalinnat ovat samat tehtävät ilman ohjeita.</p>
          </div>
          <ControlButton key="show-path" size="row" variant="quiet" id="show-path" onPress={() => setMode("path")}>Näytä polku ja pelisäännöt</ControlButton>
        </header>
        {st === "missing" && <Missing f={f} compact />}
        <div className="fh-quick">
          {[...f.steps.map((s) => ({ id: s.id, title: s.title, source: s.source })), ...f.tools.slice(0, 3).map((t) => ({ id: t.id, title: t.title, source: t.source }))].map((q) => {
            const s = q.source ? sourceState(f, st, q.source) : "fresh";
            return (
              <button key={q.id} type="button" className="fh-qbtn" data-quick={q.id} aria-disabled={s === "missing" || undefined} title={s === "missing" ? `${sourceOf(f, q.source!).name} ei ole yhdistetty` : undefined} onClick={() => s !== "missing" && setDone([...done, q.id])}>
                <span>{q.title}</span>
                {done.includes(q.id) ? <Icon name="check" /> : s === "missing" ? <Icon name="plug" /> : s === "failed" ? <Icon name="clock" /> : <Icon name="forward" />}
              </button>
            );
          })}
        </div>
        {done.length > 0 && <Started what={[...f.steps, ...f.tools].find((x) => x.id === done[done.length - 1])!.title} />}
        <details className="fh-rules-line">
          <summary>Agentin pelisäännöt {f.ine}: saa lukea ja luonnostella, kysyy ennen lähettämistä, ei koskaan {f.rules.never[0].charAt(0).toLowerCase() + f.rules.never[0].slice(1)}.</summary>
          {rules}
        </details>
        <PathProv f={f} />
      </div>
    );
  return (
    <div className="fh-page fh-path">
      <header className="fh-head">
        <div>
          <p className="fh-eyebrow">{COMPANY} · {f.label}</p>
          <h1>Tervetuloa {f.ill}, {f.person.name}</h1>
          <p className="fh-faint">{f.steps.length} ensimmäistä tehtävää, yhteensä noin {total} min. Jokainen avaa keskustelun valmiilla pyynnöllä, jota voit muuttaa.</p>
        </div>
        {st !== "new" && <ControlButton key="to-quick" size="row" variant="quiet" id="to-quick" onPress={() => setMode("quick")}>Tiivistä pikavalinnoiksi</ControlButton>}
      </header>
      <h2 className="fh-h2">Mitä agentti saa tehdä</h2>
      {rules}
      {st === "missing" && <Missing f={f} compact />}
      <div className="fh-progress" role="progressbar" aria-valuemin={0} aria-valuemax={f.steps.length} aria-valuenow={done.length} aria-label="Polun edistyminen">
        <span style={{ inlineSize: `${(done.length / f.steps.length) * 100}%` }} />
      </div>
      <p className="fh-faint">{done.length}/{f.steps.length} tehty</p>
      <ol className="fh-steps">
        {f.steps.map((s, n) => {
          const src = s.source ? sourceState(f, st, s.source) : "fresh";
          const isDone = done.includes(s.id);
          return (
            <li key={s.id} data-done={isDone || undefined}>
              <span className="fh-num">{isDone ? <Icon name="check" /> : n + 1}</span>
              <div>
                <h3>{s.title} <span className="fh-faint">· {s.minutes} min</span></h3>
                <p>{s.what}</p>
                <p className="fh-example">Esimerkki: {s.example}</p>
                {src === "missing" && <p className="fh-faint" data-tone="warn"><Icon name="plug" /> Tarvitsee yhteyden: {sourceOf(f, s.source!).name}. Tehtävä odottaa, kunnes yhdistät sen.</p>}
                {src === "failed" && <p className="fh-faint" data-tone="warn"><Icon name="clock" /> {sourceOf(f, s.source!).name}: tämän aamun tietoa ei saatu. Harjoitus toimii eilisellä aineistolla.</p>}
                {st === "building" && n === 0 && !isDone && <p className="fh-faint"><StatusMark label="Agentti valmistelee esimerkkiä sinun tiedoistasi" tone="info" kind="working" animated="running" /></p>}
                {isDone && <Started what={s.title} />}
              </div>
              {!isDone && (
                <ControlButton size="row" variant={n === done.length ? "primary" : "secondary"} data-step={s.id} isDisabled={src === "missing"} onPress={() => setDone([...done, s.id])}>Kokeile</ControlButton>
              )}
            </li>
          );
        })}
      </ol>
      <PathProv f={f} />
    </div>
  );
}
function PathProv({ f }: { f: Func }) {
  return (
    <Provenance
      who={<>{f.owner.name} ({f.owner.role}) kirjoittaa polun, esimerkit ja pelisäännöt. Pelisäännöt rajaavat myös agentin oikeuksia, joten niitä muuttaa vain vastuuhenkilö.</>}
      where={<>Yhteinen repo {code(`${REPO} › ${f.id}/.agents/start-page.md`)}: Aloita tästä -sivun tavoitteet, joille on lisätty järjestys ja pelisäännöt.</>}
      mine={<>Edistyminen ja tieto ”osaava vai uusi” ovat {f.person.gen} omassa tilassa.</>}
    />
  );
}

/* ---------- Frame ---------- */
function App({ v }: { v: number }) {
  const [fid, setFid] = useState<FuncId>("talous");
  const [st, setSt] = useState<StateId>("fresh");
  const f = data[fid];
  const views = [
    <Directory key={fid + st} f={f} st={st} setFunc={setFid} />,
    <Snapshot key={fid + st} f={f} st={st} setSt={setSt} />,
    <MyTurn key={fid + st} f={f} st={st} />,
    <Path key={fid + st} f={f} st={st} />,
  ];
  const rail = (
    <WorkspaceRail
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/" }], search: { label: "Hae", keyHint: "/", onOpen: () => {} }, filter: false }}
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel="Yhdistetty"
      connectionTone="success"
      filterValue=""
      resultSummary={st === "new" ? "Ei keskusteluja" : `${f.work.length} keskustelua`}
      listState="ready"
      onToggle={() => {}}
      onFilter={() => {}}
      onRefresh={() => {}}
    >
      {st !== "new" && f.work.map((k, i) => (
        <AgentNavItem key={k.id} agentId={k.id} workspaceId={f.workspace} workspaceName={f.workspace} href="/" title={k.title} activity={k.state === "working" ? "working" : "waiting"} activityLabel={k.state === "working" ? "Työskentelee" : "Odottaa"} controlLabel="" detail={f.workspace} now={0} changedAt={i} />
      ))}
    </WorkspaceRail>
  );
  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <div className="lab-row">
          <span className="lab-l">Toiminto</span>
          {funcs.map(([id, label]) => (
            <button key={id} id={`f-${id}`} type="button" aria-pressed={fid === id} onClick={() => setFid(id)}>{label}</button>
          ))}
          <span className="lab-sep" />
          <span className="lab-l">Tilanne</span>
          {states.map(([id, label]) => (
            <button key={id} id={`st-${id}`} type="button" aria-pressed={st === id} onClick={() => setSt(id)}>{label}</button>
          ))}
        </div>
      </div>
      <p className="fh-dirline" data-dirline>{lines[v]}</p>
      <AppShell mobileTitle={f.label} navigationBadge={0} rail={rail} main={<div className="fh-main">{views[v]}</div>} />
    </>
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
const variants = names.map((_, v) => () => (
  <MemoryRouter key={++revision}><App v={v} /></MemoryRouter>
));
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
