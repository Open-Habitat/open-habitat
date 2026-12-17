import { Fragment, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import "../../../styles.css";
import "../../../../web/src/app.css";
import { AccountSettings } from "../../../../web/src/components/Account";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { ChoiceMenu } from "../../../../web/src/components/ChoiceMenu";
import { Callout } from "../../../../web/src/components/Callout";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { settingsSection } from "../../../../web/src/app/settingsRoute";
import { settingsSections, shownSettingsSections } from "../../../../web/src/app/settingsIndex";
import settingsPaths from "../../../../internal/uiroutes/settings.json";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { installHost, who } from "./host";
import { Slot, after, append } from "./slot";
import {
  actors, aiProviders, byId, declared, initialState, narrows, pages, rules, status, stepIndex, stepLabel, topics, valueText,
  type AiId, type Rule, type State, type Status,
} from "./rules";
import "./round.css";

export const title = "Säännöt asetuksissa · Kaikki, mitä palvelin voi sallia tai rajata";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#sw-slack", "#confirm", "#edit-mail", "#step-mail-off", "#confirm", "#edit-microsoft", "#step-microsoft-drafts", "#confirm", "#edit-ai", "#ai-moonshot", "#ai-save", "#confirm", "#lock", "#as-person", "#as-admin"],
    ['[data-testid="seg-microsoft"] [data-testid="segment-read"]', "#confirm", '[data-testid="seg-mail"] [data-testid="segment-off"]', "#cancel", "#ai-deepseek", '[data-testid="seg-workers"] [data-testid="segment-1"]', "#confirm", "#as-person"],
    ['[data-testid="menu-mail"]', '.ah-choice-popover [data-key="off"]', "#confirm", "#filter-limited", "#filter-all", "#edit-ai", "#ai-openai", "#ai-save", "#confirm", "#peek-tiedot", "#as-admin", "#go-saneluavain"],
  ],
};
const names = ["Aiheittain", "Toimijoittain", "Sivuittain"];
const BY = "Aino Virtanen";

/* ---------- Säännöt as one more administration section ----------
   The production list is settingsIndex.ts; the round adds the entry at run
   time after Käyttäjät ja pääsy, so the real nav, heading and back button
   draw it. Its route is added to the same path table. */
const entry = {
  id: "saannot",
  label: "Säännöt",
  icon: "shield",
  admin: true,
  kw: ["säännöt", "rules", "policy", "kytkimet", "rajat", "salli"],
  intro: "Mitä tämän palvelimen ihmiset ja agentit saavat käyttää.",
  rows: [],
};
// The index and its Finnish view (built at module load) both get the entry.
for (const list of [settingsSections, shownSettingsSections("fi")] as unknown as { id: string }[][])
  if (!list.some((s) => s.id === "saannot"))
    list.splice(list.findIndex((s) => s.id === "kayttajat") + 1, 0, { ...entry } as never);
(settingsPaths as Record<string, string>).saannot = "saannot";

/* ---------- state ---------- */

type Pending = { id: string; next: string | AiId[] };
type Ctx = {
  s: State;
  locked: boolean;
  pending?: Pending;
  open: string | null;
  setOpen: (id: string | null) => void;
  change: (r: Rule, next: string | AiId[]) => void;
  confirm: () => void;
  cancel: () => void;
  go: (section: string) => void;
  person: () => void;
};
const isLocked = (c: Ctx, r: Rule) => c.locked && r.id in declared;

function useRules(go: (section: string) => void, person: () => void): Ctx & { reset: () => void; lock: () => void } {
  const [s, setS] = useState<State>(initialState);
  const [locked, setLocked] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [open, setOpenRaw] = useState<string | null>(null);
  const commit = (id: string, next: string | AiId[]) =>
    setS((x) => ({
      ...x,
      ...(id === "ai" ? { ai: next as AiId[] } : { v: { ...x.v, [id]: next as string } }),
      src: { ...x.src, [id]: "browser" },
    }));
  return {
    s, locked, pending, open, go, person,
    setOpen: (id) => { setOpenRaw(id); setPending(undefined); },
    change: (r, next) => {
      setOpenRaw(null);
      if (narrows(r, s, next)) setPending({ id: r.id, next });
      else { setPending(undefined); commit(r.id, next); }
    },
    confirm: () => { if (pending) commit(pending.id, pending.next); setPending(undefined); },
    cancel: () => setPending(undefined),
    reset: () => { setS(initialState()); setLocked(false); setPending(undefined); setOpenRaw(null); },
    lock: () => {
      const on = !locked;
      setLocked(on);
      setPending(undefined);
      setOpenRaw(null);
      if (on) setS((x) => ({ ...x, v: { ...x.v, ...declared } }));
    },
  };
}

/* ---------- pieces every direction shares ---------- */

function Switch({ r, c }: { r: Rule; c: Ctx }) {
  const on = c.s.v[r.id] !== "off";
  return (
    <span className="sr-switchwrap">
      <span className="sr-state" aria-hidden="true">{on ? "Käytössä" : "Ei käytössä"}</span>
      <button type="button" role="switch" id={`sw-${r.id}`} aria-checked={on} aria-label={r.label} className="sr-switch"
        onClick={() => c.change(r, on ? "off" : "on")}>
        <span className="sr-knob" />
      </button>
    </span>
  );
}

const statusWord: Record<Status, string> = { open: "Käytössä", limited: "Rajattu", off: "Ei käytössä", info: "" };

function Meta({ r, c }: { r: Rule; c: Ctx }) {
  const parts: ReactNode[] = ["Kaikilla"];
  if (isLocked(c, r) || (r.kind === "fixed" && r.file))
    parts.push(<span className="sr-src"><Icon name="lock" width={12} height={12} /> Asetustiedostossa <code>{r.file}</code></span>);
  else if (c.s.src[r.id] === "browser") parts.push(`Muutti ${BY} tänään`);
  else if (r.kind !== "fixed" && r.kind !== "elsewhere") parts.push("Habitatin oletus");
  if (r.users) parts.push(`${r.users} ${r.users === 1 ? "henkilö käyttää" : "henkilöä käyttää"}`);
  if (r.enforce === "hide") parts.push("Tuotteen sääntö, ei estä komentoriviltä");
  if (r.enforce === "upstream") parts.push("Varma raja palveluntarjoajan sovelluksessa");
  return (
    <span className="sr-meta">
      {parts.map((p, i) => <Fragment key={i}>{i > 0 && <span aria-hidden="true"> · </span>}{p}</Fragment>)}
    </span>
  );
}

function Confirm({ r, c }: { r: Rule; c: Ctx }) {
  const p = c.pending!;
  const nextText = r.kind === "allow"
    ? `${(p.next as AiId[]).length}/${aiProviders.length} palvelua sallittu`
    : stepLabel(r, p.next as string);
  const off = p.next === "off";
  return (
    <div className="sr-under">
      <Callout tone="warning" title={`${r.label}: ${nextText}`} data-testid="rule-confirm">
        <p>{r.effect}</p>
        <p className="sr-fine">Mitään ei poisteta. Kun sallit sen uudelleen, käyttö jatkuu ilman uutta kirjautumista.</p>
        <div className="sr-actions">
          <ControlButton id="cancel" size="row" variant="secondary" onPress={c.cancel}>Peru</ControlButton>
          <ControlButton id="confirm" size="row" variant="primary" onPress={c.confirm}>{off ? "Poista käytöstä" : "Rajaa"}</ControlButton>
        </div>
      </Callout>
    </div>
  );
}

/** The allow list editor; directions differ in how it opens. */
function AllowList({ c, inline }: { c: Ctx; inline?: boolean }) {
  const r = byId.ai;
  const [draft, setDraft] = useState<AiId[]>(c.s.ai);
  const list = inline ? c.s.ai : draft;
  const flip = (id: AiId) => {
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    if (inline) c.change(r, next);
    else setDraft(next);
  };
  return (
    <div className={inline ? "sr-chips" : "sr-under sr-editor"} role="group" aria-label="Sallitut tekoälypalvelut">
      {aiProviders.map((p) => (
        <button key={p.id} id={`ai-${p.id}`} type="button" className={inline ? "sr-chip" : "sr-check"} aria-pressed={list.includes(p.id)} onClick={() => flip(p.id)}>
          {!inline && <span className="sr-box" aria-hidden="true">{list.includes(p.id) && <Icon name="check" width={12} height={12} />}</span>}
          <span>{p.name}</span>
          {!inline && <span className="sr-count">{p.users ? `${p.users} käyttää` : "ei käyttäjiä"}</span>}
        </button>
      ))}
      {!inline && (
        <div className="sr-actions">
          <ControlButton size="row" variant="secondary" onPress={() => c.setOpen(null)}>Sulje</ControlButton>
          <ControlButton id="ai-save" size="row" variant="primary" isDisabled={draft.length === 0} onPress={() => c.change(r, draft)}>Tallenna</ControlButton>
        </div>
      )}
    </div>
  );
}

/** The ladder editor that opens under a row (directions 1 and 3). */
function Steps({ r, c }: { r: Rule; c: Ctx }) {
  const cur = c.s.v[r.id];
  return (
    <div className="sr-under sr-editor" role="radiogroup" aria-label={r.label}>
      {r.steps!.map((st, i) => (
        <button key={st.id} id={`step-${r.id}-${st.id}`} type="button" role="radio" aria-checked={cur === st.id} className="sr-step"
          onClick={() => (st.id === cur ? c.setOpen(null) : c.change(r, st.id))}>
          <span className="sr-radio" aria-hidden="true" />
          <span className="sr-step-text">
            <strong>{st.label}</strong>
            {st.note && <span className="s-desc">{st.note}</span>}
          </span>
          {i > 0 && st.id !== "off" && <span className="sr-count">{i === 1 ? "Rajaa vähän" : "Rajaa enemmän"}</span>}
        </button>
      ))}
    </div>
  );
}

function LinkOut({ r, c }: { r: Rule; c: Ctx }) {
  return (
    <span className="sr-valuectl">
      <span className="sr-value">{r.link!.value}</span>
      {r.link!.section && (
        <ControlButton id={`go-${r.link!.section}`} size="row" variant="secondary" onPress={() => c.go(r.link!.section)}>
          {r.link!.label} <Icon name="forward" width={14} height={14} />
        </ControlButton>
      )}
    </span>
  );
}

/* ---------- one row; `ctl` is the direction's control ---------- */

function Row({ r, c, ctl, under, chip }: { r: Rule; c: Ctx; ctl: ReactNode; under?: ReactNode; chip?: boolean }) {
  const st = status(r, c.s);
  return (
    <div className={`sr-rule sr-${st}`} data-rule={r.id}>
      <div className="s-row" data-settings-row={`rule-${r.id}`}>
        <div className="s-lbl">
          <strong>
            {r.label}
            {chip && st !== "info" && <span className={`sr-chipstate sr-cs-${st}`}>{st === "limited" ? `Rajattu · ${valueText(r, c.s)}` : statusWord[st]}</span>}
          </strong>
          <span className="s-desc">{r.desc}</span>
          <Meta r={r} c={c} />
        </div>
        <div className="s-val">
          {isLocked(c, r) ? <span className="sr-value"><Icon name="lock" width={14} height={14} /> {valueText(r, c.s)}</span> : ctl}
        </div>
      </div>
      {c.pending?.id === r.id ? <Confirm r={r} c={c} /> : under}
    </div>
  );
}

/* ---------- direction 1: by subject; limit = value + Muuta ---------- */

function D1Control({ r, c }: { r: Rule; c: Ctx }) {
  if (r.kind === "switch") return <Switch r={r} c={c} />;
  if (r.kind === "elsewhere") return <LinkOut r={r} c={c} />;
  if (r.kind === "fixed") return <span className="sr-value">{r.link!.value}</span>;
  return (
    <span className="sr-valuectl">
      <span className="sr-value">{valueText(r, c.s)}</span>
      <ControlButton id={`edit-${r.id}`} size="row" variant="secondary" aria-expanded={c.open === r.id}
        onPress={() => c.setOpen(c.open === r.id ? null : r.id)}>
        {c.open === r.id ? "Sulje" : "Muuta"}
      </ControlButton>
    </span>
  );
}
function D1Under({ r, c }: { r: Rule; c: Ctx }) {
  if (c.open !== r.id) return null;
  return r.kind === "allow" ? <AllowList c={c} /> : <Steps r={r} c={c} />;
}
function Direction1({ c }: { c: Ctx }) {
  return (
    <>
      {topics.map((t) => (
        <section key={t.id} className="sr-group">
          <h3 className="s-h3">{t.label}</h3>
          {t.lead && <p className="s-intro sr-lead">{t.lead}</p>}
          <Surface pad="none" divided className="s-card">
            {rules.filter((r) => r.topic === t.id).map((r) => (
              <Row key={r.id} r={r} c={c} ctl={<D1Control r={r} c={c} />} under={<D1Under r={r} c={c} />} />
            ))}
          </Surface>
        </section>
      ))}
    </>
  );
}

/* ---------- direction 2: by who acts; limit = the whole ladder in the row ---------- */

function D2Control({ r, c }: { r: Rule; c: Ctx }) {
  if (r.kind === "elsewhere") return <LinkOut r={r} c={c} />;
  if (r.kind === "fixed") return <span className="sr-value">{r.link!.value}</span>;
  if (r.kind === "allow") return <span className="sr-value">{valueText(r, c.s)}</span>;
  const opts = r.steps!.map((st) => ({ id: st.id, label: st.id === "off" ? "Pois" : st.label, title: st.note }));
  return (
    <span className="sr-ladder">
      <Segmented data-testid={`seg-${r.id}`} size="row" label={r.label} options={opts} value={c.s.v[r.id]} onChange={(id) => c.change(r, id)} className={`sr-seg sr-seg-${r.id}`} />
    </span>
  );
}
function Direction2({ c }: { c: Ctx }) {
  return (
    <>
      {actors.map((a) => (
        <section key={a.id} className="sr-group">
          <h3 className="s-h3">{a.label}</h3>
          <p className="s-intro sr-lead">{a.lead}</p>
          <Surface pad="none" divided className="s-card sr-d2">
            {rules.filter((r) => r.actor === a.id).map((r) => (
              <Row key={r.id} r={r} c={c} ctl={<D2Control r={r} c={c} />} under={r.kind === "allow" ? <AllowList c={c} inline /> : null} />
            ))}
          </Surface>
        </section>
      ))}
    </>
  );
}

/* ---------- direction 3: by the person's own page; limit = status chip + menu ---------- */

function D3Control({ r, c }: { r: Rule; c: Ctx }) {
  if (r.kind === "elsewhere") return <LinkOut r={r} c={c} />;
  if (r.kind === "fixed") return <span className="sr-value">{r.link!.value}</span>;
  if (r.kind === "allow")
    return (
      <ControlButton id="edit-ai" size="row" variant="secondary" aria-expanded={c.open === "ai"} onPress={() => c.setOpen(c.open === "ai" ? null : "ai")}>
        {c.open === "ai" ? "Sulje" : "Muuta"}
      </ControlButton>
    );
  return (
    <ChoiceMenu data-testid={`menu-${r.id}`} label={r.label}
      options={r.steps!.map((st) => ({ id: st.id, label: st.label, description: st.note }))}
      value={c.s.v[r.id]} onChange={(id) => c.change(r, id)} />
  );
}
function Direction3({ c }: { c: Ctx }) {
  const [filter, setFilter] = useState<"all" | "limited">("all");
  const counted = rules.map((r) => status(r, c.s));
  const n = (s: Status) => counted.filter((x) => x === s).length;
  const shown = (r: Rule) => filter === "all" || ["limited", "off"].includes(status(r, c.s)) || c.pending?.id === r.id;
  return (
    <>
      <div className="sr-summary" role="status">
        <span><strong>{n("open")}</strong> käytössä</span>
        <span><strong>{n("limited")}</strong> rajattu</span>
        <span><strong>{n("off")}</strong> ei käytössä</span>
        <span className="sr-summary-f">
          <button id="filter-all" type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Kaikki</button>
          <button id="filter-limited" type="button" aria-pressed={filter === "limited"} onClick={() => setFilter("limited")}>Rajatut ja pois</button>
        </span>
      </div>
      {pages.map((p) => {
        const rows = rules.filter((r) => r.page === p.id && shown(r));
        if (!rows.length) return null;
        const narrowed = rules.filter((r) => r.page === p.id && ["limited", "off"].includes(status(r, c.s))).length;
        return (
          <section key={p.id} className="sr-group">
            <h3 className="s-h3 sr-h3row">
              <span>{p.label}</span>
              {narrowed > 0 && <span className="sr-h3note">{narrowed} rajattu</span>}
              {p.id === "tiedot" && (
                <button id="peek-tiedot" type="button" className="sr-peek" onClick={c.person}>
                  <Icon name="eye" width={14} height={14} /> Näin henkilö näkee sen
                </button>
              )}
            </h3>
            <Surface pad="none" divided className="s-card">
              {rows.map((r) => (
                <Row key={r.id} r={r} c={c} chip ctl={<D3Control r={r} c={c} />}
                  under={c.open === r.id && r.kind === "allow" ? <AllowList c={c} /> : null} />
              ))}
            </Surface>
          </section>
        );
      })}
    </>
  );
}

function RulesPage({ d, c }: { d: number; c: Ctx }) {
  return (
    <div className="sr-page s-stack" data-direction={d + 1}>
      <p className="s-intro">
        Mitä tämän palvelimen ihmiset ja agentit saavat käyttää. Säännöt koskevat kaikkia; käytöstä poistaminen
        keskeyttää, se ei poista kenenkään tietoja. Komentorivillä henkilö voi yhä ajaa omia työkalujaan, joten
        sääntö on tuotteen raja, ei turvaraja.
      </p>
      {d === 0 ? <Direction1 c={c} /> : d === 1 ? <Direction2 c={c} /> : <Direction3 c={c} />}
    </div>
  );
}

/* ---------- the person's Tiedot agenteille with the rules applied ---------- */

const findIn = (sel: string) => () => document.querySelector(sel);
const F = {
  rules: findIn('.s-main[data-settings-page="saannot"] > h2'),
  imap: findIn('[data-testid="integration-account-imap"]'),
  ms: findIn('[data-testid="integration-account-microsoft"]'),
  tiedot: findIn('.s-main[data-settings-page="tiedot"] > h2'),
};
const tileFinders: Record<string, () => Element | null> = {};
const tile = (id: string) => (tileFinders[id] ??= findIn(`[data-testid="integration-tile-${id}"]`));
/** Rule → tiles on the page it closes. */
const tiles: Record<string, string[]> = { mail: ["imap"], google: ["google"], microsoft: ["microsoft"], dropbox: ["dropbox"], trello: ["trello"], iprally: ["iprally"] };

function PersonNotices({ s }: { s: State }) {
  const mail = s.v.mail;
  const ms = s.v.microsoft;
  const msRule = byId.microsoft;
  const narrowed = rules.filter((r) => r.page === "tiedot" && ["limited", "off"].includes(status(r, s)));
  return (
    <>
      {narrowed.length > 0 && (
        <Slot find={F.tiedot} place={after} className="sr-p-top">
          <p className="s-intro sr-p-intro">
            <Icon name="shield" width={14} height={14} /> Ylläpitäjä on rajannut tällä palvelimella: {narrowed.map((r) => `${r.label} (${valueText(r, s).toLowerCase()})`).join(", ")}.
          </p>
        </Slot>
      )}
      {mail !== "full" && (
        <Slot find={F.imap} place={append} className="sr-p-card">
          <Callout tone={mail === "off" ? "warning" : "info"} data-testid="person-mail-rule"
            title={mail === "off" ? "Ei käytössä tällä palvelimella" : "Vain luku tällä palvelimella"}>
            <p>{mail === "off"
              ? "Ylläpitäjä on poistanut sähköposti-, kalenteri- ja yhteystietotilit käytöstä. Tili ja salasana säilyvät, mutta agentti ei käytä tiliä. Voit poistaa tilin."
              : "Agentti lukee postia, kalenteria ja yhteystietoja, mutta ei lähetä eikä muuta mitään."}</p>
          </Callout>
        </Slot>
      )}
      {stepIndex(msRule, ms) > 0 && (
        <Slot find={F.ms} place={append} className="sr-p-card">
          <Callout tone="warning" data-testid="person-ms-rule"
            title={ms === "off" ? "Ei käytössä tällä palvelimella" : `Palvelin sallii enintään: ${stepLabel(msRule, ms)}`}
            action={ms === "off" ? undefined : <ControlButton id="ms-change" size="row" variant="secondary">Vaihda taso…</ControlButton>}>
            <p>{ms === "off"
              ? "Ylläpitäjä on poistanut Microsoft 365:n käytöstä. Tunnukset säilyvät; synkronointi ja agentin työkalut ovat pysähdyksissä."
              : "Tilisi taso Täysi on korkeampi. Tili on tauolla, kunnes vaihdat sen sallittuun tasoon; vaihto pyytää uuden kirjautumisen."}</p>
          </Callout>
        </Slot>
      )}
      {Object.entries(tiles).flatMap(([id, ts]) =>
        s.v[id] === "off" ? ts.map((t) => (
          <Slot key={t} find={tile(t)} place={append} className="sr-p-tile">
            <span className="sr-p-off"><Icon name="lock" width={12} height={12} /> Ei käytössä tällä palvelimella</span>
          </Slot>
        )) : [],
      )}
    </>
  );
}

/* ---------- frame ---------- */

function App({ d }: { d: number }) {
  const [persona, setPersona] = useState<"admin" | "person">("admin");
  const [section, setSection] = useState<string | null>("saannot");
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const asPerson = () => { who.admin = false; setPersona("person"); setSection("tiedot"); window.scrollTo(0, 0); };
  const asAdmin = () => { who.admin = true; setPersona("admin"); setSection("saannot"); window.scrollTo(0, 0); };
  const c = useRules((sec) => { setSection(sec); window.scrollTo(0, 0); }, asPerson);
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };
  const offs = Object.keys(tiles).filter((id) => c.s.v[id] === "off").map((id) => `sr-off-${id}`).join(" ");
  return (
    <div className={`sr sr-v${d + 1} ${persona === "person" ? `sr-person ${offs}` : ""}`}>
      <div className="lab" role="toolbar" aria-label="Kierroksen tila">
        <span className="lab-group">
          <span className="lab-l">Näkymä</span>
          <button id="as-admin" type="button" aria-pressed={persona === "admin"} onClick={asAdmin}>Ylläpitäjä · Säännöt</button>
          <button id="as-person" type="button" aria-pressed={persona === "person"} onClick={asPerson}>Henkilö · Tiedot agenteille</button>
        </span>
        <span className="lab-group">
          <button id="lock" type="button" aria-pressed={c.locked} onClick={c.lock}>Osa site.jsonissa</button>
          <button id="reset" type="button" onClick={c.reset}>Alusta</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Teema</span>
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
            <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
          ))}
        </span>
      </div>
      <MemoryRouter>
        <PiModelsProvider enabled={false}>
          <div className="ah-settings-layer">
            <div className="ah-state">
              <AccountSettings
                key={persona}
                routeSection={section}
                onNavigate={(path) => { setSection(settingsSection(path.split("#")[0]) ?? null); window.scrollTo(0, 0); }}
                profile={persona === "admin" ? { name: BY, email: "", avatar_url: "" } : { name: "Leena Koski", email: "", avatar_url: "" }}
                csrf="prototype"
                onClose={() => setSection(persona === "admin" ? "saannot" : "tiedot")}
              />
            </div>
          </div>
        </PiModelsProvider>
      </MemoryRouter>
      {persona === "admin" && section === "saannot" && (
        <Slot find={F.rules} place={after} className="sr-rules">
          <RulesPage d={d} c={c} />
        </Slot>
      )}
      {persona === "person" && section === "tiedot" && <PersonNotices s={c.s} />}
    </div>
  );
}

installHost();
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
const variants = names.map((_, d) => () => <App key={++revision} d={d} />);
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
