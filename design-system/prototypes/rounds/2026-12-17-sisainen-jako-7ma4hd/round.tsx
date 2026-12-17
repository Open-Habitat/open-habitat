import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import "./round.css";

export const title = "Jakaminen palvelimen sisällä · missä jaetaan ja missä vastaanotetaan";
export const check = {
  ready: ".sj-app",
  clicks: [
    [
      "#sj-mark", "[data-level=named]", "[data-person=matti]", "[data-person=jussi]", "#sj-share",
      "#step-2", "[data-share=kysely]", "#sj-approve", "#sj-send-response",
      "#step-3", "#sj-mark", "[data-withdraw=jussi]", "#sj-close",
      "#step-4", "[data-setting=named]", "#theme-contrast",
    ],
    [
      "#sj-send", "[data-person=matti]", "[data-person=sanna]", "#sj-ask", "#sj-share",
      "#step-2", "[data-share=kysely]", "#sj-changes", "#sj-send-response",
      "#step-3", "[data-withdraw=sanna]",
      "#step-4", "[data-admin-withdraw=budjetti]", "#theme-contrast",
    ],
    [
      "[data-level=named]", "#sj-add", "[data-person=matti]", "[data-person=jussi]",
      "#step-2", "[data-from=aino]", "[data-share=kysely]",
      "#step-3", "[data-withdraw-all=sanna]",
      "#step-4", "[data-setting=off]", "#theme-contrast",
    ],
  ],
};

const names = ["Taso", "Lähetys", "Kirjanpito"];
const axes = [
  "Jako on kortin tason valinta lukon paikalla. Vastaanottaja löytää sen Tuotoksista ja voi hyväksyä version.",
  "Jako on lähetys saatteen kanssa. Vastaanottaja saa sen Saapuneisiin; hyväksyntää voi pyytää.",
  "Jako tehdään Tuotokset-sivulla ihmiset edellä. Vastaanottaja näkee jaot jakajittain, vain luku.",
];
const steps = ["Omistaja jakaa", "Vastaanottaja avaa", "Kuka näkee", "Ylläpitäjä"];

/* ---------- Fictional people and items on one server. ---------- */

type Person = { id: string; name: string; note?: string; hue: number };
const OWNER: Person = { id: "aino", name: "Aino Lehto", hue: 0 };
const PEOPLE: Person[] = [
  { id: "matti", name: "Matti Korhonen", note: "Mukana keskustelussa", hue: 1 },
  { id: "sanna", name: "Sanna Virtanen", hue: 2 },
  { id: "jussi", name: "Jussi Niemi", hue: 3 },
  { id: "leena", name: "Leena Mäkinen", hue: 4 },
  { id: "oskari", name: "Oskari Heinonen", hue: 5 },
];
const GONE: Person = { id: "pekka", name: "Pekka Salo", hue: 6 };
const person = (id: string) => [OWNER, ...PEOPLE, GONE].find((p) => p.id === id)!;
const first = (id: string) => person(id).name.split(" ")[0];

const VIEW = {
  id: "kysely",
  title: "Syyskyselyn yhteenveto",
  facts: "Näkymä · 3 sivua · 184 kt",
  version: "17.12. klo 10.42",
  conversation: "Syyskyselyn analyysi",
};
const FILES = { id: "budjetti", title: "Budjetti 2027", facts: "3 tiedostoa · 1,2 Mt", version: "9.12. klo 14.05" };

/** The shared state the four steps of one direction look at. */
type Response = { kind: "ok" | "changes"; text: string; at: string };
type Level = "own" | "named" | "server";
type World = {
  level: Level;
  shared: string[];
  withdrawn: string[];
  response?: Response;
  setting: "off" | "named" | "server";
  adminWithdrawn: string[];
};
const SEED_SHARED = ["matti", "sanna", "jussi"];
const effective = (w: World) => (w.shared.length ? w.shared : SEED_SHARED);
const SEED_RESPONSE: Response = { kind: "ok", text: "Näyttää hyvältä, viedään torstain johtoryhmään.", at: "11.05" };
/** What each recipient has done, as the owner sees it. */
const status = (w: World, id: string): { line: string; icon?: IconName; tone?: "ok" | "warn" } => {
  if (w.withdrawn.includes(id)) return { line: "Poistettu jaosta 11.12 · ei enää näe tätä" };
  if (id === "matti") {
    const r = w.response ?? SEED_RESPONSE;
    return r.kind === "ok"
      ? { line: `Hyväksyi ${r.at}${r.text ? ` · ”${r.text}”` : ""}`, icon: "check", tone: "ok" }
      : { line: `Pyytää muutoksia ${r.at}${r.text ? ` · ”${r.text}”` : ""}`, icon: "pencil", tone: "warn" };
  }
  if (id === "jussi") return { line: "Avasi 10.58", icon: "eye" };
  return { line: "Ei ole vielä avannut" };
};

const LEVELS: { id: Level | "public"; label: string; icon: IconName; desc: string }[] = [
  { id: "own", label: "Vain sinä", icon: "lock", desc: "Kukaan muu ei näe tätä." },
  { id: "named", label: "Valitut henkilöt", icon: "user", desc: "Valitsemasi tämän palvelimen käyttäjät, kirjautuneina." },
  { id: "server", label: "Kaikki palvelimella", icon: "users", desc: "Jokainen tälle palvelimelle kirjautuva, myös myöhemmin liittyvät." },
  { id: "public", label: "Julkinen linkki", icon: "globe", desc: "Ylläpitäjä on ottanut julkiset linkit pois käytöstä tällä palvelimella." },
];

/* ---------- Small pieces. ---------- */

function Avatar({ p, small }: { p: Person; small?: boolean }) {
  const initials = p.name.split(" ").map((s) => s[0]).join("");
  return (
    <span className={`sj-avatar${small ? " sj-avatar-s" : ""}`} style={{ ["--hue" as string]: `var(--ah-glyph-${p.hue})` }} aria-hidden="true">
      {initials}
    </span>
  );
}

function Btn({ id, icon, children, kind = "secondary", onClick, data, label, disabled }: {
  id?: string; icon?: IconName; children?: ReactNode; kind?: "primary" | "secondary" | "quiet" | "danger";
  onClick?: () => void; data?: Record<string, string>; label?: string; disabled?: boolean;
}) {
  const dataAttrs = Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]));
  return (
    <button id={id} type="button" className={`sj-btn sj-btn-${kind}${children ? "" : " sj-btn-icon"}`} aria-label={label} title={label} onClick={onClick} disabled={disabled} {...dataAttrs}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

function Frozen({ version }: { version: string }) {
  return (
    <p className="sj-frozen">
      <Icon name="lock" />
      <span>Jaat version {version}. Agentin myöhemmät muutokset eivät näy jaossa; uusi versio jaetaan erikseen.</span>
    </p>
  );
}

/** The person picker shared by every direction: the Kutsu list's people. */
function PeoplePicker({ picked, toggle, members }: { picked: string[]; toggle: (id: string) => void; members?: boolean }) {
  const [q, setQ] = useState("");
  const shown = PEOPLE.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="sj-picker">
      <label className="sj-search">
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hae palvelimen käyttäjistä" aria-label="Hae palvelimen käyttäjistä" />
      </label>
      <ul className="sj-people" aria-label="Palvelimen käyttäjät">
        {shown.map((p) => {
          const on = picked.includes(p.id);
          return (
            <li key={p.id}>
              <button type="button" className="sj-person" data-person={p.id} aria-pressed={on} onClick={() => toggle(p.id)}>
                <Avatar p={p} />
                <span className="sj-person-name">
                  <strong>{p.name}</strong>
                  {members && p.note ? <span>{p.note}</span> : null}
                </span>
                <span className="sj-check" aria-hidden="true">{on ? <Icon name="check" /> : null}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Sheet({ title, children, onClose, foot }: { title: string; children: ReactNode; onClose: () => void; foot?: ReactNode }) {
  return (
    <div className="sj-scrim" onClick={onClose}>
      <div className="sj-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="sj-sheet-head">
          <h3>{title}</h3>
          <Btn id="sj-close" icon="cross" kind="quiet" label="Sulje" onClick={onClose} />
        </header>
        <div className="sj-sheet-body">{children}</div>
        {foot ? <footer className="sj-sheet-foot">{foot}</footer> : null}
      </div>
    </div>
  );
}

/** A frozen view as the recipient reads it: fictional survey results. */
function ViewContent() {
  const rows: [string, number][] = [["Asiakaspalvelu", 4.4], ["Toimitusaika", 3.6], ["Hinta", 3.2], ["Verkkokauppa", 4.1], ["Tuotelaatu", 4.5]];
  return (
    <div className="sj-viewdoc" aria-label="Näkymän sisältö">
      <h4>Syyskysely 2026</h4>
      <p>412 vastausta · keskiarvo 4,0 / 5</p>
      <ul>
        {rows.map(([k, v]) => (
          <li key={k}>
            <span>{k}</span>
            <span className="sj-bar"><span style={{ width: `${(v / 5) * 100}%` }} /></span>
            <b>{v.toLocaleString("fi-FI")}</b>
          </li>
        ))}
      </ul>
      <p className="sj-viewdoc-note">Toimitusaika laski keväästä 0,3. Avoimissa vastauksissa toistuu odotusaika puhelinpalvelussa.</p>
    </div>
  );
}

/* ---------- The app frame: rail and place. ---------- */

function Frame({ who, place, rail, children }: { who: Person | "admin"; place: string; rail: ReactNode; children: ReactNode }) {
  const label = who === "admin" ? "Leena Mäkinen · ylläpitäjä" : who.name;
  return (
    <div className="sj-app">
      <aside className="sj-rail" aria-label="Navigaatio">
        <div className="sj-rail-brand"><Icon name="home" /> Habitat</div>
        {rail}
        <div className="sj-rail-who"><Avatar p={who === "admin" ? person("leena") : who} small /> {label}</div>
      </aside>
      <main className="sj-main">
        <header className="sj-place">
          <span className="sj-phone-menu"><Icon name="menu" /></span>
          <h2>{place}</h2>
          <span className="sj-place-who">{label}</span>
        </header>
        <div className="sj-place-body">{children}</div>
      </main>
    </div>
  );
}
function RailRow({ icon, children, current, count, data }: { icon: IconName; children: ReactNode; current?: boolean; count?: number; data?: string }) {
  return (
    <div className={`sj-rail-row${current ? " is-current" : ""}`} data-rail={data} aria-current={current ? "page" : undefined}>
      <Icon name={icon} /><span>{children}</span>
      {count ? <span className="sj-count" aria-label={`${count} uutta`}>{count}</span> : null}
    </div>
  );
}
const ownerRail = (current: "conv" | "outputs") => (
  <>
    <RailRow icon="outputs" current={current === "outputs"}>Tuotokset</RailRow>
    <p className="sj-rail-ws">markkinointi</p>
    <RailRow icon="message" current={current === "conv"}>{VIEW.conversation}</RailRow>
    <RailRow icon="message">Uutiskirje, tammikuu</RailRow>
  </>
);

/** A conversation excerpt ending in the agent's offer card. */
function Conversation({ card, extra }: { card: ReactNode; extra?: ReactNode }) {
  return (
    <div className="sj-conv">
      <div className="sj-msg sj-msg-user">Tee kyselyn tuloksista näkymä, jonka voin näyttää Matille ja tiimille ennen torstaita.</div>
      <div className="sj-msg sj-msg-agent">Näkymä on valmis: yhteenveto, vastausten jakauma ja avointen vastausten teemat. Toimitusajan lasku on nostettu ensimmäiseksi.</div>
      {card}
      {extra}
    </div>
  );
}
function Card({ item, actions, foot }: { item: { title: string; facts: string; version: string }; actions: ReactNode; foot?: ReactNode }) {
  return (
    <article className="sj-card" aria-label={item.title}>
      <div className="sj-card-head">
        <span className="sj-thumb" aria-hidden="true"><Icon name="browser" /></span>
        <span className="sj-card-title">
          <strong>{item.title}</strong>
          <span>{item.facts} · {item.version}</span>
        </span>
        <span className="sj-card-actions">{actions}</span>
      </div>
      <div className="sj-card-buttons">
        <Btn icon="eye">Avaa</Btn>
        <Btn icon="external" kind="quiet">Avaa omalle välilehdelle</Btn>
      </div>
      {foot}
    </article>
  );
}

/* ---------- Direction 1: Taso. ---------- */

function LevelMark({ w, onClick }: { w: World; onClick: () => void }) {
  const n = effective(w).filter((id) => !w.withdrawn.includes(id)).length;
  const lvl = LEVELS.find((l) => l.id === w.level)!;
  return (
    <button id="sj-mark" type="button" className={`sj-mark${w.level === "own" ? "" : " is-shared"}`} onClick={onClick} aria-label={`Kuka näkee: ${lvl.label}`}>
      <Icon name={lvl.icon} />
      <span>{w.level === "own" ? "Vain sinä" : w.level === "named" ? `${n} henkilöä` : "Palvelimella"}</span>
    </button>
  );
}

function TasoOwner({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Level>(w.level === "own" ? "own" : w.level);
  const [picked, setPicked] = useState<string[]>(w.shared);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const ready = draft === "server" || (draft === "named" && picked.length > 0) || draft === "own";
  return (
    <Frame who={OWNER} place={VIEW.conversation} rail={ownerRail("conv")}>
      <Conversation card={<Card item={VIEW} actions={<LevelMark w={w} onClick={() => setOpen(true)} />} />} />
      {open ? (
        <Sheet
          title="Kuka näkee tämän?"
          onClose={() => setOpen(false)}
          foot={
            <>
              <Btn kind="quiet" onClick={() => setOpen(false)}>Peruuta</Btn>
              <Btn id="sj-share" kind="primary" disabled={!ready} onClick={() => { set((x) => ({ ...x, level: draft, shared: draft === "named" ? picked : x.shared })); setOpen(false); }}>
                {draft === "own" ? "Tallenna" : draft === "named" ? `Jaa ${picked.length || ""} henkilölle`.replace("  ", " ") : "Jaa kaikille palvelimella"}
              </Btn>
            </>
          }
        >
          <div className="sj-levels" role="radiogroup" aria-label="Taso">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="radio" data-level={l.id} aria-checked={draft === l.id} disabled={l.id === "public"} className="sj-level" onClick={() => l.id !== "public" && setDraft(l.id)}>
                <Icon name={l.icon} />
                <span><strong>{l.label}</strong><span>{l.desc}</span></span>
              </button>
            ))}
          </div>
          {draft === "named" ? (
            <>
              <button type="button" className="sj-linkish" onClick={() => setPicked((p) => [...new Set([...p, "matti"])])}>
                <Icon name="users" /> Jaa keskustelun ihmisille (Matti Korhonen)
              </button>
              <PeoplePicker picked={picked} toggle={toggle} members />
            </>
          ) : null}
          {draft !== "own" ? <Frozen version={VIEW.version} /> : null}
          {draft === "server" ? <p className="sj-note">Myös palvelimelle myöhemmin liittyvät näkevät tämän.</p> : null}
        </Sheet>
      ) : null}
    </Frame>
  );
}

const sharedWithMe = [
  { id: "kysely", from: "aino", title: VIEW.title, facts: VIEW.facts, when: "17.12. klo 10.42", isNew: true, level: "Sinulle ja 2 muulle" },
  { id: "loma", from: "oskari", title: "Lomakalenteri 2027", facts: "Näkymä · 1 sivu", when: "15.12.", level: "Kaikki palvelimella" },
  { id: "budjetti", from: "aino", title: FILES.title, facts: FILES.facts, when: "9.12.", level: "Sinulle ja 1 muulle" },
];

function ResponseBar({ w, set, ask }: { w: World; set: (f: (w: World) => World) => void; ask?: boolean }) {
  const [kind, setKind] = useState<Response["kind"]>();
  const [text, setText] = useState("");
  if (w.response)
    return (
      <div className={`sj-response is-done sj-tone-${w.response.kind === "ok" ? "ok" : "warn"}`} role="status">
        <Icon name={w.response.kind === "ok" ? "check" : "pencil"} />
        <span>
          {w.response.kind === "ok" ? "Hyväksyit tämän version" : "Pyysit muutoksia tähän versioon"} klo {w.response.at}.
          {w.response.text ? <> ”{w.response.text}”</> : null}
        </span>
        <Btn kind="quiet" onClick={() => set((x) => ({ ...x, response: undefined }))}>Muuta</Btn>
      </div>
    );
  return (
    <div className="sj-response">
      <p className="sj-response-lead">{ask ? "Aino Lehto pyytää hyväksyntää tälle versiolle." : "Vastaa jakajalle tästä versiosta."}</p>
      <div className="sj-response-row">
        <Btn id="sj-approve" icon="check" kind={kind === "ok" ? "primary" : "secondary"} onClick={() => setKind("ok")}>Hyväksyn</Btn>
        <Btn id="sj-changes" icon="pencil" kind={kind === "changes" ? "primary" : "secondary"} onClick={() => setKind("changes")}>Pyydän muutoksia</Btn>
      </div>
      {kind ? (
        <div className="sj-response-row">
          <textarea aria-label="Kommentti jakajalle" placeholder="Kommentti jakajalle (valinnainen)" value={text} onChange={(e) => setText(e.target.value)} rows={2} />
          <Btn id="sj-send-response" kind="primary" onClick={() => set((x) => ({ ...x, response: { kind, text: text || (kind === "ok" ? "Hyvä, tällä mennään." : "Lisää vastaajamäärä per alue."), at: "11.05" } }))}>Lähetä</Btn>
        </div>
      ) : null}
    </div>
  );
}

function OpenedView({ head, children, onBack, files }: { head: ReactNode; children?: ReactNode; onBack: () => void; files?: boolean }) {
  return (
    <div className="sj-opened">
      <div className="sj-opened-head">
        <Btn icon="back" kind="quiet" label="Takaisin" onClick={onBack} />
        <div className="sj-opened-title">{head}</div>
        {files ? <Btn icon="download" kind="quiet" label="Lataa" /> : <Btn icon="external" kind="quiet" label="Avaa omalle välilehdelle" />}
      </div>
      {children}
      <div className="sj-frame"><ViewContent /></div>
    </div>
  );
}

function RecipientHead({ from, version }: { from: string; version: string }) {
  return (
    <>
      <strong>{VIEW.title}</strong>
      <span>{person(from).name} jakoi · versio {version} · vain luku</span>
      <span className="sj-receipt"><Icon name="eye" /> Jakaja näkee, että olet avannut tämän.</span>
    </>
  );
}

function TasoRecipient({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [openId, setOpen] = useState<string>();
  const me = person("matti");
  const rail = (
    <>
      <RailRow icon="outputs" current count={openId ? undefined : 1} data="outputs">Tuotokset</RailRow>
      <p className="sj-rail-ws">talous</p>
      <RailRow icon="message">Kuukausiraportti</RailRow>
    </>
  );
  return (
    <Frame who={me} place="Tuotokset" rail={rail}>
      {openId ? (
        <OpenedView head={<RecipientHead from="aino" version={VIEW.version} />} onBack={() => setOpen(undefined)}>
          <ResponseBar w={w} set={set} />
        </OpenedView>
      ) : (
        <div className="sj-list-page">
          <div className="sj-filters" role="tablist" aria-label="Ryhmä">
            {["Kaikki", "Julkiset", "Vain sinä", "Jaettu sinulle 3", "Päättyneet"].map((f, i) => (
              <span key={f} role="tab" aria-selected={i === 3} className="sj-filter">{f}</span>
            ))}
          </div>
          <h3 className="sj-group">Jaettu sinulle</h3>
          <ul className="sj-rows">
            {sharedWithMe.map((s) => (
              <li key={s.id}>
                <button type="button" className="sj-row" data-share={s.id} onClick={() => setOpen(s.id)}>
                  <Avatar p={person(s.from)} />
                  <span className="sj-row-main">
                    <strong>{s.title}{s.isNew ? <span className="sj-new">Uusi</span> : null}</strong>
                    <span>{person(s.from).name} · {s.when} · {s.level}</span>
                  </span>
                  <Icon name="forward" />
                </button>
              </li>
            ))}
            <li className="sj-row sj-row-gone">
              <Avatar p={person("sanna")} />
              <span className="sj-row-main">
                <strong>Kevään kampanjaraportti</strong>
                <span>Sanna Virtanen · jako peruttu 12.12.</span>
              </span>
              <Btn icon="cross" kind="quiet" label="Poista listalta" />
            </li>
          </ul>
        </div>
      )}
    </Frame>
  );
}

function RecipientList({ w, set, withdrawLabel = "Poista" }: { w: World; set: (f: (w: World) => World) => void; withdrawLabel?: string }) {
  return (
    <ul className="sj-who">
      {effective(w).map((id) => {
        const s = status(w, id);
        const gone = w.withdrawn.includes(id);
        return (
          <li key={id} className={gone ? "is-gone" : ""}>
            <Avatar p={person(id)} />
            <span className="sj-who-main">
              <strong>{person(id).name}</strong>
              <span className={s.tone ? `sj-tone-${s.tone}` : ""}>{s.icon ? <Icon name={s.icon} /> : null}{s.line}</span>
            </span>
            {gone ? (
              <Btn kind="quiet" onClick={() => set((x) => ({ ...x, withdrawn: x.withdrawn.filter((y) => y !== id) }))}>Palauta</Btn>
            ) : (
              <Btn kind="quiet" data={{ withdraw: id }} onClick={() => set((x) => ({ ...x, withdrawn: [...x.withdrawn, id] }))}>{withdrawLabel}</Btn>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function TasoFollow({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [open, setOpen] = useState(false);
  const shown = { ...w, level: w.level === "own" ? ("named" as Level) : w.level };
  const n = effective(w).length;
  return (
    <Frame who={OWNER} place={VIEW.conversation} rail={ownerRail("conv")}>
      <Conversation
        card={<Card item={VIEW} actions={<LevelMark w={shown} onClick={() => setOpen(true)} />} />}
        extra={
          <>
            <p className="sj-notice"><Icon name="check" /> Matti Korhonen hyväksyi jakamasi version ”{VIEW.title}” klo 11.05. <button type="button" className="sj-linkish">Lainaa agentille</button></p>
            <div className="sj-msg sj-msg-user">Lisää vastaajamäärä per alue ja tee uusi versio.</div>
            <Card
              item={{ ...VIEW, version: "17.12. klo 11.20" }}
              actions={<span className="sj-mark"><Icon name="lock" /><span>Vain sinä</span></span>}
              foot={
                <div className="sj-card-foot">
                  <span>Edellinen versio on jaettu {n} henkilölle.</span>
                  <Btn icon="users">Jaa samoille</Btn>
                  <Btn kind="quiet">Päivitä jako tähän versioon</Btn>
                </div>
              }
            />
          </>
        }
      />
      {open ? (
        <Sheet
          title="Kuka näkee tämän?"
          onClose={() => setOpen(false)}
          foot={<><Btn icon="plus" kind="quiet">Lisää henkilöitä</Btn><Btn kind="danger">Lopeta jakaminen</Btn></>}
        >
          <p className="sj-sheet-lead"><Icon name="user" /> <b>Valitut henkilöt</b> · versio {VIEW.version}</p>
          <RecipientList w={w} set={set} />
        </Sheet>
      ) : null}
    </Frame>
  );
}

/* ---------- Direction 2: Lähetys. ---------- */

function LahetysOwner({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [ask, setAsk] = useState(false);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const sent = w.shared.length > 0;
  return (
    <Frame who={OWNER} place={VIEW.conversation} rail={ownerRail("conv")}>
      <Conversation
        card={
          <Card
            item={VIEW}
            actions={<Btn id="sj-send" icon="mail" onClick={() => setOpen(true)}>Lähetä…</Btn>}
            foot={sent ? (
              <div className="sj-card-foot">
                <Icon name="mail" />
                <span>Lähetetty: {w.shared.map((id) => person(id).name).join(", ")}{ask ? " · odottaa hyväksyntää" : ""}</span>
              </div>
            ) : null}
          />
        }
      />
      {open ? (
        <Sheet
          title={`Lähetä ”${VIEW.title}”`}
          onClose={() => setOpen(false)}
          foot={
            <>
              <Btn kind="quiet" onClick={() => setOpen(false)}>Peruuta</Btn>
              <Btn id="sj-share" kind="primary" icon="mail" disabled={!picked.length} onClick={() => { set((x) => ({ ...x, level: "named", shared: picked })); setOpen(false); }}>Lähetä</Btn>
            </>
          }
        >
          <div className="sj-to" aria-label="Vastaanottajat">
            <span>Vastaanottajat</span>
            {picked.length ? picked.map((id) => <span key={id} className="sj-chip"><Avatar p={person(id)} small />{person(id).name}</span>) : <span className="sj-to-empty">Valitse alta</span>}
          </div>
          <PeoplePicker picked={picked} toggle={toggle} />
          <label className="sj-field">
            <span>Saate</span>
            <textarea rows={2} defaultValue="Tässä syyskyselyn yhteenveto. Voisitko katsoa sen ennen torstain palaveria?" />
          </label>
          <label className="sj-toggle">
            <input id="sj-ask" type="checkbox" checked={ask} onChange={(e) => setAsk(e.target.checked)} />
            <span><strong>Pyydä hyväksyntää</strong><span>Vastaanottaja voi hyväksyä tämän version tai pyytää muutoksia.</span></span>
          </label>
          <Frozen version={VIEW.version} />
        </Sheet>
      ) : null}
    </Frame>
  );
}

function LahetysRecipient({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [openId, setOpen] = useState<string>();
  const rail = (
    <>
      <RailRow icon="mail" current count={openId ? undefined : 2} data="inbox">Saapuneet</RailRow>
      <RailRow icon="outputs">Tuotokset</RailRow>
      <p className="sj-rail-ws">talous</p>
      <RailRow icon="message">Kuukausiraportti</RailRow>
    </>
  );
  const inbox = [
    { id: "kysely", from: "aino", title: VIEW.title, note: "Tässä syyskyselyn yhteenveto. Voisitko katsoa sen ennen torstain palaveria?", when: "10.42", ask: true, isNew: true },
    { id: "loma", from: "oskari", title: "Lomakalenteri 2027", note: "Kaikille palvelimella: merkitkää lomatoiveet tammikuun loppuun mennessä.", when: "15.12.", isNew: true },
    { id: "budjetti", from: "aino", title: FILES.title, note: "Budjetin luonnos, kolme taulukkoa.", when: "9.12." },
  ];
  return (
    <Frame who={person("matti")} place="Saapuneet" rail={rail}>
      {openId ? (
        <OpenedView head={<RecipientHead from="aino" version={VIEW.version} />} onBack={() => setOpen(undefined)}>
          <blockquote className="sj-letter"><Avatar p={OWNER} small /><span><b>Aino Lehto</b> · 10.42<br />Tässä syyskyselyn yhteenveto. Voisitko katsoa sen ennen torstain palaveria?</span></blockquote>
          <ResponseBar w={w} set={set} ask />
        </OpenedView>
      ) : (
        <ul className="sj-rows sj-inbox">
          {inbox.map((s) => (
            <li key={s.id}>
              <button type="button" className={`sj-row${s.isNew ? " is-new" : ""}`} data-share={s.id} onClick={() => setOpen(s.id)}>
                <Avatar p={person(s.from)} />
                <span className="sj-row-main">
                  <strong>{person(s.from).name}<span className="sj-row-time">{s.when}</span></strong>
                  <span className="sj-row-title">{s.title}{s.ask ? <span className="sj-badge">Pyytää hyväksyntää</span> : null}</span>
                  <span className="sj-row-note">{s.note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

function LahetysFollow({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const r = w.response ?? SEED_RESPONSE;
  const log = [
    ["10.42", "Lähetit: " + effective(w).map((id) => person(id).name).join(", ") + " · pyydetään hyväksyntää"],
    ["10.55", "Matti Korhonen avasi"],
    ["10.58", "Jussi Niemi avasi"],
    [r.at, `Matti Korhonen ${r.kind === "ok" ? "hyväksyi" : "pyytää muutoksia"}: ”${r.text}”`],
    ...w.withdrawn.map((id) => ["11.12", `Perit lähetyksen: ${person(id).name}`]),
  ];
  return (
    <Frame who={OWNER} place="Tuotokset" rail={ownerRail("outputs")}>
      <div className="sj-list-page">
        <div className="sj-filters" role="tablist" aria-label="Ryhmä">
          {["Kaikki", "Julkiset", "Vain sinä", "Lähetetyt 2", "Päättyneet"].map((f, i) => (
            <span key={f} role="tab" aria-selected={i === 3} className="sj-filter">{f}</span>
          ))}
        </div>
        <article className="sj-sent">
          <header>
            <span className="sj-thumb" aria-hidden="true"><Icon name="browser" /></span>
            <span className="sj-card-title"><strong>{VIEW.title}</strong><span>Versio {VIEW.version} · {VIEW.conversation}</span></span>
          </header>
          <RecipientList w={w} set={set} withdrawLabel="Peru" />
          <ol className="sj-log" aria-label="Tapahtumat">
            {log.map(([t, l], i) => <li key={i}><time>{t}</time><span>{l}</span></li>)}
          </ol>
          <footer className="sj-sent-foot">
            <span>Agentti teki uuden version klo 11.20.</span>
            <Btn icon="mail">Lähetä uusi versio samoille</Btn>
            <Btn kind="danger">Peru kaikilta</Btn>
          </footer>
        </article>
      </div>
    </Frame>
  );
}

/* ---------- Direction 3: Kirjanpito. ---------- */

function KirjaOwner({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const [adding, setAdding] = useState(false);
  const items = [
    { ...VIEW, mark: w.level === "own" ? "Vain sinä" : w.level === "server" ? "Kaikki palvelimella" : `${w.shared.length} henkilöä` },
    { ...FILES, mark: "2 henkilöä" },
    { id: "uutis", title: "Uutiskirjeen luonnos", facts: "Näkymä · 1 sivu", version: "16.12.", mark: "Vain sinä" },
  ];
  const toggle = (id: string) => set((x) => ({ ...x, shared: x.shared.includes(id) ? x.shared.filter((y) => y !== id) : [...x.shared, id] }));
  return (
    <Frame who={OWNER} place="Tuotokset" rail={ownerRail("outputs")}>
      <div className="sj-split">
        <ul className="sj-rows sj-split-list" aria-label="Tuotokset">
          {items.map((it, i) => (
            <li key={it.id}>
              <div className={`sj-row${i === 0 ? " is-current" : ""}`}>
                <span className="sj-thumb" aria-hidden="true"><Icon name={it.id === "budjetti" ? "files" : "browser"} /></span>
                <span className="sj-row-main"><strong>{it.title}</strong><span>{it.facts} · {it.mark}</span></span>
              </div>
            </li>
          ))}
        </ul>
        <section className="sj-detail" aria-label={VIEW.title}>
          <h3>{VIEW.title}</h3>
          <p className="sj-meta">{VIEW.facts} · versio {VIEW.version} · keskustelusta {VIEW.conversation}</p>
          <h4 className="sj-h4">Kuka näkee</h4>
          <div className="sj-seg" role="radiogroup" aria-label="Taso">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="radio" data-level={l.id} aria-checked={w.level === l.id} disabled={l.id === "public"} onClick={() => l.id !== "public" && set((x) => ({ ...x, level: l.id as Level }))}>
                <Icon name={l.icon} /><span>{l.label}</span>
              </button>
            ))}
          </div>
          <p className="sj-note">{LEVELS.find((l) => l.id === w.level)!.desc}</p>
          {w.level === "named" ? (
            <>
              <ul className="sj-who">
                {w.shared.map((id) => (
                  <li key={id}>
                    <Avatar p={person(id)} />
                    <span className="sj-who-main"><strong>{person(id).name}</strong><span>Ei ole vielä avannut</span></span>
                    <Btn kind="quiet" onClick={() => toggle(id)}>Poista</Btn>
                  </li>
                ))}
              </ul>
              {adding ? <PeoplePicker picked={w.shared} toggle={toggle} members /> : (
                <Btn id="sj-add" icon="plus" onClick={() => setAdding(true)}>Lisää henkilö</Btn>
              )}
            </>
          ) : null}
          {w.level !== "own" ? <Frozen version={VIEW.version} /> : null}
          <div className="sj-frame sj-frame-small"><ViewContent /></div>
        </section>
      </div>
    </Frame>
  );
}

function KirjaRecipient() {
  const [from, setFrom] = useState<string>();
  const [openId, setOpen] = useState<string>();
  const groups = [
    { id: "aino", items: sharedWithMe.filter((s) => s.from === "aino") },
    { id: "oskari", items: sharedWithMe.filter((s) => s.from === "oskari") },
  ];
  const rail = (
    <>
      <RailRow icon="outputs" current data="outputs" count={from ? undefined : 1}>Tuotokset</RailRow>
      <p className="sj-rail-ws">talous</p>
      <RailRow icon="message">Kuukausiraportti</RailRow>
    </>
  );
  return (
    <Frame who={person("matti")} place="Tuotokset · Jaettu sinulle" rail={rail}>
      {openId ? (
        <OpenedView head={<><strong>{VIEW.title}</strong><span>Aino Lehto jakoi · versio {VIEW.version} · vain luku</span></>} onBack={() => setOpen(undefined)} />
      ) : (
        <div className="sj-list-page">
          <p className="sj-note">Muiden tällä palvelimella sinulle jakamat näkymät ja tiedostot. Voit lukea ja ladata ne; muuttaa et voi.</p>
          {groups.map((g) => (
            <section key={g.id} className="sj-bygroup">
              <button type="button" className="sj-row sj-group-row" data-from={g.id} aria-expanded={from === g.id} onClick={() => setFrom(from === g.id ? undefined : g.id)}>
                <Avatar p={person(g.id)} />
                <span className="sj-row-main"><strong>{person(g.id).name}</strong><span>{g.items.length} {g.items.length === 1 ? "jako" : "jakoa"}{g.id === "aino" ? " · 1 uusi" : ""}</span></span>
                <Icon name={from === g.id ? "up" : "down"} />
              </button>
              {from === g.id ? (
                <ul className="sj-rows sj-nested">
                  {g.items.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="sj-row" data-share={s.id} onClick={() => setOpen(s.id)}>
                        <span className="sj-thumb" aria-hidden="true"><Icon name={s.id === "budjetti" ? "files" : "browser"} /></span>
                        <span className="sj-row-main"><strong>{s.title}{s.isNew ? <span className="sj-new">Uusi</span> : null}</strong><span>{s.facts} · {s.when}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </Frame>
  );
}

function KirjaFollow({ w, set }: { w: World; set: (f: (w: World) => World) => void }) {
  const has: Record<string, string[]> = {
    matti: [VIEW.title, FILES.title],
    sanna: [VIEW.title, "Uutiskirjeen luonnos"],
    jussi: [VIEW.title],
  };
  return (
    <Frame who={OWNER} place="Tuotokset · Ihmiset" rail={ownerRail("outputs")}>
      <div className="sj-list-page">
        <div className="sj-filters" role="tablist" aria-label="Näkymä">
          {["Tuotokset", "Ihmiset"].map((f, i) => <span key={f} role="tab" aria-selected={i === 1} className="sj-filter">{f}</span>)}
        </div>
        <p className="sj-note">Kuka näkee mitäkin. Kaikki palvelimella -jaot: 1 (Lomakalenterin luonnos).</p>
        <ul className="sj-people-ledger">
          {Object.entries(has).map(([id, list]) => {
            const gone = w.withdrawn.includes(id);
            return (
              <li key={id} className={gone ? "is-gone" : ""}>
                <Avatar p={person(id)} />
                <span className="sj-who-main">
                  <strong>{person(id).name}</strong>
                  <span>{gone ? "Ei enää näe mitään jakamaasi" : list.join(" · ")}</span>
                </span>
                {gone ? null : <Btn kind="quiet" data={{ "withdraw-all": id }} onClick={() => set((x) => ({ ...x, withdrawn: [...x.withdrawn, id] }))}>Lopeta kaikki</Btn>}
              </li>
            );
          })}
          <li className="is-gone">
            <Avatar p={GONE} />
            <span className="sj-who-main"><strong>{GONE.name}</strong><span>Ei enää palvelimella · jaot päättyivät 2.12.</span></span>
          </li>
        </ul>
      </div>
    </Frame>
  );
}

/* ---------- Administrator, all directions. ---------- */

function Admin({ v, w, set }: { v: number; w: World; set: (f: (w: World) => World) => void }) {
  const rows = [
    { id: "kysely", title: VIEW.title, owner: "aino", level: "Valitut henkilöt", people: effective(w).filter((id) => !w.withdrawn.includes(id)), since: "17.12.", extra: v === 1 ? "pyytää hyväksyntää" : "" },
    { id: "budjetti", title: FILES.title, owner: "aino", level: "Valitut henkilöt", people: ["matti", "jussi"], since: "9.12.", extra: "" },
    { id: "loma", title: "Lomakalenteri 2027", owner: "oskari", level: "Kaikki palvelimella", people: [], since: "15.12.", extra: "" },
  ].filter((r) => !w.adminWithdrawn.includes(r.id));
  const paused = w.setting === "off";
  const rail = (
    <>
      <RailRow icon="gear" current>Asetukset</RailRow>
      <RailRow icon="access">Käyttäjät ja pääsy</RailRow>
    </>
  );
  const row = (r: (typeof rows)[number], withOwner = true) => (
    <li key={r.id} className={paused ? "is-paused" : ""}>
      <span className="sj-who-main">
        <strong>{r.title}</strong>
        <span>
          {withOwner ? `${person(r.owner).name} · ` : ""}{r.level}
          {r.people.length ? ` · ${r.people.length} henkilöä (${r.people.map(first).join(", ")})` : ""} · {r.since} alkaen
          {r.extra ? ` · ${r.extra}` : ""}
        </span>
      </span>
      <Btn kind="danger" data={{ "admin-withdraw": r.id }} onClick={() => set((x) => ({ ...x, adminWithdrawn: [...x.adminWithdrawn, r.id] }))}>Lopeta jako</Btn>
    </li>
  );
  return (
    <Frame who="admin" place="Asetukset · Käyttäjät ja pääsy" rail={rail}>
      <div className="sj-settings">
        <section className="sj-srow">
          <div className="sj-slbl">
            <strong>Jakaminen palvelimen sisällä</strong>
            <span>Saavatko ihmiset näyttää näkymiä ja tiedostoja toisille tämän palvelimen käyttäjille. Jaettu kohde on vain luettava kopio.</span>
          </div>
          <div className="sj-seg" role="radiogroup" aria-label="Jakaminen palvelimen sisällä">
            {([["off", "Pois"], ["named", "Valituille henkilöille"], ["server", "Myös kaikille palvelimella"]] as const).map(([id, l]) => (
              <button key={id} type="button" role="radio" data-setting={id} aria-checked={w.setting === id} onClick={() => set((x) => ({ ...x, setting: id }))}>{l}</button>
            ))}
          </div>
        </section>
        <section className="sj-srow">
          <div className="sj-slbl">
            <strong>Julkiset linkit</strong>
            <span>Ei käytössä tällä palvelimella. Asennuksen asetus, ei muutettavissa täältä.</span>
          </div>
        </section>
        <section className="sj-srow sj-srow-wide">
          <div className="sj-slbl">
            <strong>Jaot</strong>
            <span>Ihmisten jakamat näkymät ja tiedostot. Näet kuka jakaa ja kenelle, et sisältöä. Lopetettu jako ei palaa.</span>
          </div>
          {paused ? <p className="sj-banner" role="status"><Icon name="warning" /> Sisäiset jaot ovat tauolla. Ne palaavat, kun jakaminen sallitaan uudelleen.</p> : null}
          {w.setting === "named" ? <p className="sj-banner" role="status"><Icon name="info" /> Kaikki palvelimella -jaot ovat tauolla; valituille henkilöille tehdyt toimivat.</p> : null}
          {v === 2 ? (
            ["aino", "oskari"].map((o) => (
              <div key={o} className="sj-admin-group">
                <h4 className="sj-h4"><Avatar p={person(o)} small /> {person(o).name}</h4>
                <ul className="sj-admin">{rows.filter((r) => r.owner === o).map((r) => row(r, false))}</ul>
              </div>
            ))
          ) : (
            <ul className="sj-admin">{rows.map((r) => row(r))}</ul>
          )}
        </section>
      </div>
    </Frame>
  );
}

/* ---------- The page. ---------- */

function App({ v }: { v: number }) {
  const [step, setStep] = useState(0);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [w, setW] = useState<World>({ level: "own", shared: [], withdrawn: [], setting: "server", adminWithdrawn: [] });
  const set = (f: (w: World) => World) => setW(f);
  const pickTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setTheme(t);
  };
  const scenes = [
    [<TasoOwner w={w} set={set} />, <TasoRecipient w={w} set={set} />, <TasoFollow w={w} set={set} />],
    [<LahetysOwner w={w} set={set} />, <LahetysRecipient w={w} set={set} />, <LahetysFollow w={w} set={set} />],
    [<KirjaOwner w={w} set={set} />, <KirjaRecipient />, <KirjaFollow w={w} set={set} />],
  ][v];
  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
        <div className="lab-row">
          {steps.map((s, i) => (
            <button key={s} id={`step-${i + 1}`} type="button" aria-pressed={step === i} onClick={() => setStep(i)}>{i + 1} {s}</button>
          ))}
          <span className="lab-sep" />
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
            <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => pickTheme(t)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="sj-stage" data-step={step + 1}>
        {step < 3 ? <div key={step}>{scenes[step]}</div> : <Admin v={v} w={w} set={set} />}
      </div>
    </>
  );
}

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
