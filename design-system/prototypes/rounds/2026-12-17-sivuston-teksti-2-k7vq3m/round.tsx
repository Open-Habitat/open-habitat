import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import { Dialog as AriaDialog, Modal, ModalOverlay } from "react-aria-components";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/components/AccountSheet.css";
import "../../../../web/src/components/OnboardingSettings.css";
import "../../../../web/src/app/AgentInstructions.css";
import { AccountSettings, AccountIdentity } from "../../../../web/src/components/Account";
import { AppShell, WorkspaceRail, WorkspaceNavRow, NowSections, AgentHeader, type AgentNavModel } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Menu, Tabs } from "../../../../web/src/components/Overlays";
import { Checkbox, TextArea, TextField } from "../../../../web/src/components/Primitives";
import { Callout } from "../../../../web/src/components/Callout";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { NoteConversationStep } from "../../../../web/src/components/NoteConversationStep";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { settingsSection } from "../../../../web/src/app/settingsRoute";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { accountText } from "../../../../web/src/text/account";
import frame from "../../../../web/src/components/OnboardingFrame.module.css";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { installHost, who } from "./host";
import { Slot, after, append, before } from "./slot";
import {
  ADMIN, CHANGE_NOTE, LIMIT, PEOPLE, PERSON, REACH, SERVER, V2, V3, addedLines, agentBlock, history, layers,
} from "./text";
import "./base.css";
import "./round.css";

export const title = "Sivuston teksti 2 · Oma lohko käyttöönotossa";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#lab-type", '.st-tabs [role="tab"]:last-child', '[data-testid="ack-mode"] [data-testid="segment-fix"]', '[data-testid="ack-mode"] [data-testid="segment-all"]', "#text-publish", '[data-testid="onboarding-route-repositories"]', "#st-row", "#as-first", '[data-testid="gate-read"]', "#ack", "#to-habitat", "#as-changed", '[data-testid="gate-read"]', "#ack", "#as-later", "#drawer", '[data-testid="account-menu-trigger"]', '[data-menu-item="site-rules"]', "#rules-close", "#as-admin"],
    ["#lab-type", "#agent-order", "#text-publish", '[data-testid="onboarding-route-instructions"]', "#st-row", "#as-first", '[data-testid="gate-read"]', "#ack", '[data-testid="step-later"]', "#as-changed", "#notice-toggle", "#ack", "#as-later", "#as-admin"],
    ["#lab-type", '.st-tabs [role="tab"]:last-child', "#text-publish", '[data-testid="onboarding-route-ai"]', "#st-pinned", "#as-first", '[data-testid="gate-read"]', "#ack", "#to-habitat", "#as-changed", '[data-testid="gate-read"]', "#ack", "#as-later", "#old-1", "#as-admin"],
  ],
};
const names = ["Alussa", "Lopussa", "Kaikille"];
const TODAY = "17.12.2026";
const ACK_AT = `${TODAY} klo 9.14`;
const BLOCK = "Palvelimen säännöt";

/* ---------- the published text and the person's acknowledgement ---------- */

type Published = { n: number; text: string; at: string; by: string; note: string; acked: number; reack: boolean };
const v2: Published = { n: 2, text: V2, at: "28.11.2026", by: ADMIN, note: history[1].note, acked: PEOPLE, reack: true };
const v3 = (text = V3, note = CHANGE_NOTE, reack = true): Published =>
  ({ n: 3, text, at: TODAY, by: ADMIN, note, acked: reack ? 0 : PEOPLE, reack });

type View = "admin" | "first" | "changed" | "later";
type Site = {
  pub: Published;
  /** The version the person last acknowledged; 0 = never. */
  ack: number;
  draft: string;
  setDraft: (t: string) => void;
  publish: (note?: string, reack?: boolean) => void;
  acknowledge: () => void;
};

/** The text as people read it: paragraphs and one list, added lines marked. */
function TextBody({ text, added, compact }: { text: string; added?: Set<string>; compact?: boolean }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={blocks.length}>
        {list.map((l, i) => (
          <li key={i} className={added?.has(`- ${l}`) ? "st-added" : undefined}>
            {added?.has(`- ${l}`) && <span className="st-newmark">Uusi</span>}{l}
          </li>
        ))}
      </ul>,
    );
    list = [];
  };
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (l.startsWith("- ")) { list.push(l.slice(2)); continue; }
    flush();
    if (l) blocks.push(<p key={blocks.length} className={added?.has(l) ? "st-added" : undefined}>{l}</p>);
  }
  flush();
  return <div className={`st-text${compact ? " st-compact" : ""}`}>{blocks}</div>;
}

function Facts({ parts }: { parts: ReactNode[] }) {
  return (
    <span className="sr-meta">
      {parts.map((p, i) => <Fragment key={i}>{i > 0 && <span aria-hidden="true"> · </span>}{p}</Fragment>)}
    </span>
  );
}
const ackText = (p: Published) => `${p.acked}/${PEOPLE} kuitannut`;
const LimitLine = () => (
  <p className="st-limit"><Icon name="info" width={14} height={14} /> {LIMIT}</p>
);
/** The production panel's "Henkilö näkee:" line (OnboardingSettings Effect). */
const Effect = ({ children }: { children: ReactNode }) => (
  <p className="ob-effect" data-testid="onboarding-effect"><strong>Henkilö näkee:</strong> {children}</p>
);

/* ---------- the block as a person meets it: one card, three moments ---------- */

type Moment = "first" | "changed" | "read";

function BlockCard({ site, moment, onDone, onClose }: { site: Site; moment: Moment; onDone?: () => void; onClose?: () => void }) {
  const [read, setRead] = useState(false);
  const p = site.pub;
  const changed = moment === "changed";
  return (
    <section className="ah-onboarding-step st-block" data-testid="site-rules-block" aria-labelledby="st-block-title">
      <header>
        <p className="st-eyebrow"><Icon name="shield" width={14} height={14} /> {BLOCK}</p>
        <h1 id="st-block-title" className="st-block-title">
          {changed ? `Palvelimen ${SERVER} säännöt muuttuivat` : moment === "read" ? `Palvelimen ${SERVER} säännöt` : `Ennen kuin aloitat: palvelimen ${SERVER} säännöt`}
        </h1>
        {!changed && (
          <p>Ylläpitäjä {p.by} on kirjoittanut tämän kaikille tämän palvelimen ihmisille ja agenteille. Agenttisi saavat saman tekstin ohjeisiinsa joka työtilassa.</p>
        )}
      </header>
      {changed && (
        <Callout tone="info" title="Mitä muuttui">
          <p>{p.note}</p>
          <p className="s-desc">Versio {p.n} · {p.by} {p.at}. Kuittasit edellisen version 28.11.2026.</p>
        </Callout>
      )}
      <TextBody text={p.text} added={changed ? addedLines(V2, p.text) : undefined} />
      <LimitLine />
      {moment === "read" ? (
        <div className="ah-onboarding-actions st-block-actions">
          <span className="s-desc">Versio {p.n} · kuittasit {ACK_AT}.</span>
          <ControlButton id="rules-close" size="page" variant="secondary" onPress={onClose}>Sulje</ControlButton>
        </div>
      ) : (
        <>
          <Checkbox data-testid="gate-read" label="Olen lukenut säännöt" checked={read} onChange={setRead} />
          <div className="ah-onboarding-actions st-block-actions">
            <span />
            <ControlButton id="ack" size="page" variant="primary" isDisabled={!read} onPress={() => { site.acknowledge(); onDone?.(); }}>Jatka</ControlButton>
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- the person's route: the production Kartta frame's styles ---------- */

type RouteItem = { id: string; label: string; state: "done" | "current" | "next"; note?: string };

function KarttaFrame({ kicker, route, pinned, children }: { kicker: string; route: RouteItem[]; pinned?: RouteItem; children: ReactNode }) {
  const dot = (r: RouteItem, n: ReactNode) => (
    <span className={frame.dot} aria-hidden="true">{r.state === "done" ? <Icon name="check" /> : n}</span>
  );
  const line = (r: RouteItem, n: ReactNode) => (
    <>
      {dot(r, n)}
      <span className={frame.label}><strong>{r.label}</strong><small>{r.note ?? (r.state === "current" ? "Nyt" : r.state === "done" ? "Valmis" : "Seuraavaksi")}</small></span>
    </>
  );
  return (
    <div className="st-gatepage">
      <div className={`ah-onboarding-frame ${frame.frame}`}>
        <div className={frame.identity}>
          <strong>Open Habitat</strong>
          <span aria-hidden="true" className={frame.divider} />
          <span className={frame.host}>{SERVER.toLowerCase()}.example</span>
        </div>
        <div className={frame.map}>
          <nav className={frame.route} aria-label="Käyttöönoton vaiheet">
            {pinned && (
              <div className="st-pinned-route">
                <p className={frame.kicker}>Kaikille</p>
                <ol>
                  <li data-state={pinned.state} aria-current={pinned.state === "current" ? "step" : undefined}>
                    {line(pinned, <Icon name="shield" width={14} height={14} />)}
                  </li>
                </ol>
              </div>
            )}
            <p className={frame.kicker}>{kicker}</p>
            <ol>
              {route.map((r, i) => (
                <li key={r.id} data-state={r.state} aria-current={r.state === "current" ? "step" : undefined}>
                  {line(r, i + 1)}
                </li>
              ))}
            </ol>
          </nav>
          <div className={frame.step}>
            <div className={frame.card} data-testid="onboarding-card">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const ROUTE: Record<number, string[]> = {
  0: ["github", "site", "repositories", "ai", "instructions"],
  1: ["github", "repositories", "ai", "site", "instructions"],
  2: ["github", "repositories", "ai", "instructions"],
};
const LABEL: Record<string, string> = { github: "GitHub", site: BLOCK, repositories: "Repot", ai: "AI-tili", instructions: "Ohjeet agentille" };
const NOTE: Record<string, string> = { github: "Kirjauduttu", repositories: "2 haetaan", ai: "ChatGPT", site: "Kuitattu" };

/** The route at a given step: earlier steps done, later ones next. */
function routeAt(d: number, at: string): RouteItem[] {
  const ids = ROUTE[d];
  const i = ids.indexOf(at);
  return ids.map((id, j) => ({
    id, label: LABEL[id],
    state: j < i ? "done" : j === i ? "current" : "next",
    note: j < i ? NOTE[id] : undefined,
  }));
}

/** First sign-in: the block in its place on the route, then the step after it. */
function FirstSignIn({ d, site, onHabitat }: { d: number; site: Site; onHabitat: () => void }) {
  // Riffs 1 and 3 start at the block; riff 2 reaches it after the AI account.
  const [past, setPast] = useState(false);
  const blockAt = d === 2 ? "github" : "site";
  const next = d === 1 ? "instructions" : "repositories";
  if (d === 2) {
    const route = routeAt(2, past ? "repositories" : "github").map((r) =>
      r.id === "github" ? { ...r, state: "done" as const, note: "Kirjauduttu" } : past ? r : { ...r, state: "next" as const });
    const pinned: RouteItem = { id: "site", label: BLOCK, state: past ? "done" : "current", note: past ? "Kuitattu" : "Ennen reittiä" };
    return (
      <KarttaFrame kicker="Oma reittisi" route={route} pinned={pinned}>
        {past ? <NextStep id={next} onHabitat={onHabitat} /> : <BlockCard site={site} moment="first" onDone={() => setPast(true)} />}
      </KarttaFrame>
    );
  }
  return (
    <KarttaFrame kicker="Oma reittisi" route={routeAt(d, past ? next : blockAt)}>
      {past ? <NextStep id={next} onHabitat={onHabitat} /> : <BlockCard site={site} moment="first" onDone={() => setPast(true)} />}
    </KarttaFrame>
  );
}

const NOTE_INSTRUCTION = `Haluan, että kirjoitat minulle muistilapun, jonka luet aina ensin. Kysy minulta yksi asia kerrallaan:

- Millä kielellä vastaat.
- Millaisia vastauksia haluan.
- Mitä et saa tehdä kysymättä.

Palvelimen ${SERVER} säännöt ovat jo ohjeissasi, joten älä kirjoita niitä lappuun; kerro vain lyhyesti, että tiedät ne.

Ylläpitäjän ohje: Kysy, missä tiimissä henkilö on. Muutokset kulkevat katselmoinnin kautta; kerro se ja kirjaa lappuun.`;

function NextStep({ id, onHabitat }: { id: string; onHabitat: () => void }) {
  if (id === "instructions")
    return <NoteConversationStep preview instruction={NOTE_INSTRUCTION} fromSite autoFocus={false} onStart={onHabitat} onLater={onHabitat} />;
  return (
    <section className="ah-onboarding-step" aria-labelledby="st-next-title">
      <header>
        <h1 id="st-next-title">{LABEL[id]}</h1>
        <p>Tästä reitti jatkuu tuotannon vaiheilla (repovalitsin, AI-tili, Ohjeet agentille). Prototyyppi hyppää niiden yli Habitatiin.</p>
      </header>
      <div className="ah-onboarding-actions">
        <span />
        <ControlButton id="to-habitat" size="page" variant="primary" onPress={onHabitat}>Avaa Habitat</ControlButton>
      </div>
    </section>
  );
}

/** Riff 1: a changed text brings the onboarding back with this one block. */
function ChangedRoute({ site, onHabitat }: { site: Site; onHabitat: () => void }) {
  return (
    <KarttaFrame kicker="Muuttunut lohko" route={[{ id: "site", label: BLOCK, state: "current", note: `Versio ${site.pub.n}` }]}>
      <BlockCard site={site} moment="changed" onDone={onHabitat} />
    </KarttaFrame>
  );
}

/** Riff 1, later: the account menu reopens the same block on the finished route. */
function ReadRoute({ site, onClose }: { site: Site; onClose: () => void }) {
  const route = routeAt(0, "site").map((r) => r.id === "site" ? { ...r, note: `Versio ${site.pub.n}` } : { ...r, state: "done" as const, note: NOTE[r.id] ?? "Valmis" });
  return (
    <KarttaFrame kicker="Käyttöönottosi" route={route}>
      <BlockCard site={site} moment="read" onClose={onClose} />
    </KarttaFrame>
  );
}

/* ---------- the administrator: the block on Asetukset › Käyttöönotto ---------- */

function PersonPreview({ site, changed, note }: { site: Site; changed: boolean; note: string }) {
  return (
    <div className="st-preview st-preview-gate" aria-label="Esikatselu">
      <strong>{changed ? `Palvelimen ${SERVER} säännöt muuttuivat` : `Ennen kuin aloitat: palvelimen ${SERVER} säännöt`}</strong>
      {changed && note.trim() && <span className="st-mini-note">Mitä muuttui: {note}</span>}
      <TextBody text={site.draft} added={changed ? addedLines(site.pub.text, site.draft) : undefined} compact />
      <span className="st-mini-check"><span className="ah-checkbox-box" aria-hidden="true" /> Olen lukenut säännöt</span>
      <span className="st-fakebtn">Jatka</span>
    </div>
  );
}

function AgentPreview({ site }: { site: Site }) {
  return (
    <div className="st-preview">
      <pre className="st-agent">{agentBlock(site.draft, TODAY)}</pre>
      <p className="s-desc">{REACH}. Agentti saa sen ennen henkilön omia ohjeita ja työtilan AGENTS.md:tä.</p>
    </div>
  );
}

function Versions({ site, detailed }: { site: Site; detailed?: boolean }) {
  const p = site.pub;
  const list = [...history.slice(0, p.n === 3 ? 2 : 1), { ...p, text: p.text }].reverse();
  return (
    <Surface pad="none" divided className="s-card st-versions">
      {list.map((h) => (
        <div key={h.n} className="s-row st-version">
          <div className="s-lbl">
            <strong>Versio {h.n}{h.n === p.n && <span className="sr-chipstate sr-cs-open">Voimassa</span>}</strong>
            <span className="s-desc">{h.note}</span>
            <Facts parts={[`${h.by} ${h.at}`, detailed ? `jo liittyneistä ${h.acked}/${PEOPLE} kuitannut` : `${h.acked}/${PEOPLE} kuitannut`]} />
          </div>
        </div>
      ))}
    </Surface>
  );
}

function BlockSettings({ d, site }: { d: number; site: Site }) {
  const p = site.pub;
  const [note, setNote] = useState("");
  const [reack, setReack] = useState<"all" | "fix">("all");
  const [tab, setTab] = useState<"person" | "agent">("person");
  const [order, setOrder] = useState(false);
  const changed = site.draft.trim() !== p.text.trim();
  const lede = [
    "Toinen vaihe heti kirjautumisen jälkeen: ihminen lukee ja kuittaa tekstin ennen kuin valitsee repoja tai tekoälyä. Agentit saavat sen ohjeisiinsa joka työtilassa.",
    "Viimeistä edellinen vaihe, juuri ennen kuin henkilö aloittaa keskustelun agenttinsa kanssa. Sama teksti menee jokaisen agentin ohjeisiin ennen henkilön omia.",
    "Ainoa lohko, joka koskee myös jo liittyneitä. Uusi ihminen kuittaa sen ennen reittiä, jo liittynyt aina, kun julkaiset uuden version.",
  ][d];
  const effect = [
    <>uusi henkilö toisena vaiheena. Jo liittynyt pysähtyy tähän lohkoon ennen Habitatia, kun julkaiset version, joka vaatii kuittauksen.</>,
    <>uusi henkilö ennen Ohjeet agentille -vaihetta. Jo liittynyt näkee muutoksen ilmoituksena keskustelun alalaidassa ja voi kirjoittaa heti.</>,
    <>uusi henkilö ennen reitin ensimmäistä vaihetta. Jo liittynyt näkee lohkon ikkunana Habitatin päällä, kun hän seuraavan kerran avaa sen.</>,
  ][d];
  return (
    <section className="ob-config st-config" data-step="site-rules" aria-label={`Vaiheen ${BLOCK} asetukset`} data-testid="site-text">
      <p className="ob-eyebrow">Asetuksesi</p>
      <h3>{BLOCK}</h3>
      <p className="ob-muted">{lede}</p>
      <Facts parts={[`Versio ${p.n} voimassa`, `${p.by} ${p.at === TODAY ? "tänään" : p.at}`, ackText(p)]} />
      <TextArea data-testid="site-text-field" label={`Versio ${p.n + 1} (luonnos)`} value={site.draft} onChange={site.setDraft} rows={9}
        hint="Kappaleita ja luettelo. Kirjoita niin, että sekä ihminen että agentti ymmärtää sen." />
      <TextField data-testid="site-text-note" label="Mitä muuttui" value={note} onChange={setNote} hint="Näytetään jo liittyneille uuden version yläpuolella." />
      <div className="st-field">
        <p className="ob-lbl">Kuittaus</p>
        <Segmented size="row" label="Kuittaus" value={reack} onChange={setReack} options={[
          { id: "all", label: "Kaikki kuittaavat uudelleen" },
          { id: "fix", label: "Kielikorjaus, ei kuittausta" },
        ]} data-testid="ack-mode" />
        <span className="ob-muted">{reack === "all" ? `${PEOPLE} jo liittynyttä kuittaa uuden version.` : "Versio vaihtuu, mutta kukaan ei pysähdy. Vain kirjoitusvirheisiin; audit-tieto kirjaa, että versio vaihtui ilman kuittausta."}</span>
      </div>
      {d === 1 ? (
        <>
          <p className="ob-lbl">Agentin ohjeiden järjestys</p>
          <ol className="st-layers st-layers-compact">
            {layers.map((l, i) => (
              <li key={l.id} className={`st-layer${l.id === "site" ? " st-layer-site" : ""}`}>
                <span className="st-layer-n" aria-hidden="true">{i + 1}</span>
                <div className="st-layer-body">
                  <div className="st-layer-head"><strong>{l.label}</strong><span className="s-desc">{l.who}</span></div>
                  <span className="s-desc">{l.id === "site" ? "Tämä lohko." : l.desc}</span>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" id="agent-order" className="sr-peek" aria-expanded={order} onClick={() => setOrder(!order)}>
            <Icon name="eye" width={14} height={14} /> {order ? "Piilota agentin saama teksti" : "Näin agentti saa sen"}
          </button>
          {order && <AgentPreview site={site} />}
          <p className="ob-lbl">Ihminen näkee</p>
          <PersonPreview site={site} changed={changed} note={note} />
        </>
      ) : (
        <div className="st-tabs">
          <Tabs label="Esikatselu" selected={tab} onChange={setTab} tabs={[
            { id: "person", label: "Ihminen näkee", panel: <PersonPreview site={site} changed={changed} note={note} /> },
            { id: "agent", label: "Agentti saa", panel: <AgentPreview site={site} /> },
          ]} />
        </div>
      )}
      <div className="sr-actions">
        <ControlButton size="row" variant="secondary" isDisabled={!changed} onPress={() => site.setDraft(p.text)}>Hylkää luonnos</ControlButton>
        <ControlButton id="text-publish" size="row" variant="primary" isDisabled={!changed || !site.draft.trim()}
          onPress={() => { site.publish(note.trim() || (reack === "fix" ? "Kielikorjaus." : "Teksti päivitetty."), reack === "all"); setNote(""); }}>
          Julkaise versio {p.n + 1}
        </ControlButton>
      </div>
      <Effect>{effect}</Effect>
      <LimitLine />
      <p className="ob-lbl">Versiot</p>
      <Versions site={site} detailed={d === 2} />
    </section>
  );
}

/** Riffs 1 and 2: one more row in the production route list. */
function RouteRow({ site, selected, onSelect }: { site: Site; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" id="st-row" className="st-rowbtn" data-testid="onboarding-route-site-rules" data-shown="true"
      aria-current={selected ? "step" : undefined} onClick={onSelect}>
      <span className="ob-num" aria-hidden="true" />
      <span className="ob-txt">
        <strong>{BLOCK}</strong>
        <small>Versio {site.pub.n} · {ackText(site.pub)}</small>
      </span>
    </button>
  );
}

/** Riff 3: the block above the route, because it is the only one that
 * reaches people who have already joined. */
function PinnedBlock({ site, selected, onSelect }: { site: Site; selected: boolean; onSelect: () => void }) {
  const p = site.pub;
  return (
    <Surface pad="row" className="s-card st-pinned">
      <div className="st-pinned-head">
        <p className="ob-eyebrow">Kaikille, myös jo liittyneille</p>
        <span className="ob-muted">Muut lohkot koskevat vain uusia ihmisiä.</span>
      </div>
      <button type="button" id="st-pinned" className="st-pinned-btn" aria-current={selected ? "step" : undefined} onClick={onSelect}>
        <span className="ob-num" aria-hidden="true"><Icon name="shield" width={14} height={14} /></span>
        <span className="ob-txt">
          <strong>{BLOCK}</strong>
          <small>Versio {p.n} · {PEOPLE} jo liittynyttä, {ackText(p)} · {p.reack && p.acked < PEOPLE ? `${PEOPLE - p.acked} odottaa` : "kaikki ajan tasalla"}</small>
        </span>
        <span className="st-pinned-go" aria-hidden="true"><Icon name="forward" width={14} height={14} /></span>
      </button>
    </Surface>
  );
}

const F = {
  github: () => document.querySelector('[data-testid="onboarding-route-github"]')?.closest("li") ?? null,
  instructions: () => document.querySelector('[data-testid="onboarding-route-instructions"]')?.closest("li") ?? null,
  layout: () => document.querySelector('[data-settings-row="onboarding-route"]'),
  panel: () => document.querySelector(".ob-cfg-card"),
  tili: () => document.querySelector('.s-main[data-settings-page="tili"] > h2'),
  instr: () => document.querySelector('[data-settings-row="instructions"]'),
};

function AdminBlock({ d, site, own, setOwn }: { d: number; site: Site; own: boolean; setOwn: (on: boolean) => void }) {
  // A production row takes the selection back.
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const b = (e.target as Element).closest?.(".ob-steplist button");
      if (b && !b.classList.contains("st-rowbtn")) setOwn(false);
    };
    document.addEventListener("click", f, true);
    return () => document.removeEventListener("click", f, true);
  }, [setOwn]);
  return (
    <>
      {d === 0 && <Slot find={F.github} place={after} tag="li" className="st-rowslot"><RouteRow site={site} selected={own} onSelect={() => setOwn(true)} /></Slot>}
      {d === 1 && <Slot find={F.instructions} place={before} tag="li" className="st-rowslot"><RouteRow site={site} selected={own} onSelect={() => setOwn(true)} /></Slot>}
      {d === 2 && <Slot find={F.layout} place={before} className="st-pinslot"><PinnedBlock site={site} selected={own} onSelect={() => setOwn(true)} /></Slot>}
      {own && <Slot find={F.panel} place={append} className="st-panelslot"><BlockSettings d={d} site={site} /></Slot>}
    </>
  );
}

/* ---------- the person later, in Asetukset › Tili ---------- */

function TiliLayers({ site }: { site: Site }) {
  const p = site.pub;
  return (
    <div className="st-instr" data-testid="site-text-layer">
      <h3 className="s-h3">Ennen omia ohjeitasi</h3>
      <p className="s-desc">Agentti lukee ensin Habitatin ympäristön ja palvelimen {SERVER} säännöt, sitten alla olevan muistilappusi ja lopuksi työtilan AGENTS.md:n.</p>
      <Surface pad="card" className="st-card">
        <strong className="st-sub"><Icon name="shield" width={14} height={14} /> Palvelimen {SERVER} säännöt</strong>
        <TextBody text={p.text} compact />
        <Facts parts={[`Versio ${p.n}`, `${p.by} ${p.at}`, `Kuittasit ${ACK_AT}`]} />
        <LimitLine />
      </Surface>
    </div>
  );
}

function TiliRules({ site }: { site: Site }) {
  const p = site.pub;
  const [open, setOpen] = useState<number | null>(null);
  const older = history.filter((h) => h.n < p.n);
  return (
    <div className="s-stack st-personpage" data-testid="site-text-tili">
      <h3 className="s-h3">{BLOCK}</h3>
      <Surface pad="card" className="st-card">
        <TextBody text={p.text} />
        <Facts parts={[`Versio ${p.n}`, `${p.by} ${p.at}`, `Kuittasit ${ACK_AT}`]} />
        <LimitLine />
      </Surface>
      <p className="s-desc">Kuittasit tämän käyttöönotossa. Agenttisi saavat sen ohjeisiinsa ennen omia ohjeitasi ja työtilan AGENTS.md:tä.</p>
      <Surface pad="none" divided className="s-card">
        {older.map((h) => (
          <div key={h.n} className="st-version">
            <div className="s-row">
              <div className="s-lbl"><strong>Versio {h.n}</strong><span className="s-desc">{h.note} {h.by} {h.at}.</span></div>
              <div className="s-val">
                <ControlButton id={`old-${h.n - 1}`} size="row" variant="secondary" aria-expanded={open === h.n} onPress={() => setOpen(open === h.n ? null : h.n)}>
                  {open === h.n ? "Piilota" : "Näytä"}
                </ControlButton>
              </div>
            </div>
            {open === h.n && <div className="sr-under"><TextBody text={h.text} compact /></div>}
          </div>
        ))}
      </Surface>
    </div>
  );
}

/* ---------- the person's Habitat: production shell, one conversation ---------- */

const row = (id: string, title: string, ws: string, activity: AgentNavModel["activity"], selected: boolean, ago: number): AgentNavModel => ({
  agentId: id, href: `/c/${id}`, title, workspaceId: ws, workspaceName: ws, activity,
  activityLabel: activity === "working" ? "Työskentelee" : "Odottaa", controlLabel: "", changedAt: Date.now() - ago * 60_000, selected,
} as AgentNavModel);

function usePhone() {
  const q = "(max-width: 800px)";
  const [phone, setPhone] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setPhone(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return phone;
}

function AccountMenu({ phone, onRules, onSettings }: { phone: boolean; onRules: () => void; onSettings: () => void }) {
  const t = useText(accountText);
  const [isOpen, setOpen] = useState(false);
  const profile = { name: PERSON, email: "", avatar_url: "" };
  type Item = Parameters<typeof Menu>[0]["items"][number];
  const items: Item[] = [
    { id: "settings", label: t.settings, icon: <Icon name="gear" />, section: t.groupPages },
    { id: "site-rules", label: `Palvelimen ${SERVER} säännöt`, icon: <Icon name="shield" />, section: t.groupHelp },
    { id: "feedback", label: t.feedback, icon: <Icon name="message" />, section: t.groupHelp },
    { id: "logout", label: t.logout, icon: <Icon name="logout" />, danger: true },
  ];
  return (
    <div className="ah-account-shelf" data-account-controls>
      <Menu sheet={phone} isOpen={isOpen} onOpenChange={setOpen} label={t.accountMenu} triggerLabel={t.accountMenuOf("Leena")}
        triggerPresentation="account"
        trigger={<span className="ah-account-trigger"><AccountIdentity profile={profile} compact /></span>}
        heading={<AccountIdentity profile={profile} />}
        popoverClassName="ah-account-menu" placement="top start" items={items}
        onAction={(id) => { setOpen(false); if (id === "site-rules") onRules(); if (id === "settings") onSettings(); }} />
    </div>
  );
}

/** Riff 2: a changed text is a notice above the composer; typing goes on. */
function ComposerNotice({ site }: { site: Site }) {
  const p = site.pub;
  const [open, setOpen] = useState(false);
  return (
    <div className="st-notice">
      <Callout tone="info" icon="shield" data-testid="site-rules-notice"
        title={`Palvelimen ${SERVER} säännöt muuttuivat ${p.at}`}
        action={<ControlButton id="ack" size="row" variant="primary" onPress={site.acknowledge}>Olen lukenut</ControlButton>}>
        <p>{p.note} Agenttisi noudattaa uutta versiota jo.{" "}
          <button type="button" id="notice-toggle" className="st-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Piilota teksti" : "Näytä koko teksti"}</button>
        </p>
        {open && <div className="st-notice-text"><TextBody text={p.text} added={addedLines(V2, p.text)} compact /><LimitLine /></div>}
      </Callout>
    </div>
  );
}

/** Riff 3: the same onboarding block, over Habitat, until acknowledged. */
function BlockOverlay({ site }: { site: Site }) {
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable={false} isKeyboardDismissDisabled>
      <Modal className="ah-modal st-modal">
        <AriaDialog className="ah-dialog st-blockdialog" aria-label={`Palvelimen ${SERVER} säännöt muuttuivat`}>
          <BlockCard site={site} moment="changed" />
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function Habitat({ d, site, onRules, onSettings }: { d: number; site: Site; onRules: () => void; onSettings: () => void }) {
  const phone = usePhone();
  const [draft, setDraft] = useState("");
  const pending = site.ack < site.pub.n;
  const user = (id: string, text: string, time: string) => ({
    id, kind: "user", content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
  });
  const items = [
    user("u1", "Tee tarjouslaskurin hinnoittelusäännöille testit ja korjaa pyöristysvirhe.", "8.52"),
    { id: "a1", kind: "assistant", content: (
      <AssistantMessage time="9.06" streamState="complete" onCopy={() => {}}>
        Pyöristys tehtiin ennen alennusta, joten loppusumma heitti sentin. Siirsin pyöristyksen viimeiseksi ja lisäsin kahdeksan testiä synteettisillä hinnoilla; kaikki menevät läpi.
      </AssistantMessage>
    ) },
  ];
  const conversation = (
    <ConversationFrame>
      <AgentHeader title="Tarjouslaskurin pyöristys" workspaceLabel="tarjouslaskuri" workspaceHref="/" activityLabel="Odottaa" controlLabel=""
        detailsExpanded={false} onToggleDetails={() => {}} detailsFacts={[{ label: "Työtila", value: "tarjouslaskuri" }]} />
      <ConversationStream>
        <ConversationTimeline state="ready" items={items as never} onJumpToLatest={() => {}} />
      </ConversationStream>
      <div className="ah-composer-stack">
        <div className="ah-composer-hold">
          <Composer value={draft} onChange={setDraft}
            beforeField={d === 1 && pending ? <ComposerNotice site={site} /> : undefined}
            activity="idle" selectedWorkingMode="steer" onModeChange={() => {}}
            onSteer={() => setDraft("")} onFollowUp={() => setDraft("")} onSendNow={() => setDraft("")} />
        </div>
      </div>
    </ConversationFrame>
  );
  const rail = (
    <div className="st-rail" onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a[href]")) e.preventDefault(); }}>
      <WorkspaceRail
        phoneLayout={phone}
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: () => {} }, filter: false }}
        collapsed={false} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="2"
        listState="ready" onToggle={() => {}} onFilter={() => {}} onRefresh={() => {}}
        now={<NowSections yours={[row("a", "Tarjouslaskurin pyöristys", "tarjouslaskuri", "waiting", true, 4)]}
          running={[row("b", "Testiaineiston generointi", "tarjouslaskuri", "working", false, 1)]}
          workspaces={[{ id: "tarjouslaskuri", name: "tarjouslaskuri" }]} collapsed={false} />}
        sessionActions={<AccountMenu phone={phone} onRules={onRules} onSettings={onSettings} />}
      >
        {["tarjouslaskuri", "kotisivu"].map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />)}
      </WorkspaceRail>
    </div>
  );
  return (
    <>
      <AppShell mobileTitle="Tarjouslaskurin pyöristys" rail={rail} main={<div className="st-main">{conversation}</div>} />
      {d === 2 && pending && <BlockOverlay site={site} />}
    </>
  );
}

/* ---------- frame ---------- */

type Screen = "habitat" | "settings" | "first" | "changed-route" | "read-route";

function App({ d }: { d: number }) {
  const [view, setView] = useState<View>("admin");
  const [screen, setScreen] = useState<Screen>("settings");
  const [section, setSection] = useState<string>("kayttoonotto");
  const [own, setOwn] = useState(true);
  const [pub, setPub] = useState<Published>(v2);
  const [ack, setAck] = useState(2);
  const [draft, setDraft] = useState(V2);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const site: Site = {
    pub, ack, draft, setDraft,
    publish: (note, reack = true) => { const next = v3(draft, note ?? CHANGE_NOTE, reack); setPub(next); setDraft(next.text); if (!reack) setAck(next.n); },
    acknowledge: () => setAck(pub.n),
  };
  const go = (v: View) => {
    window.scrollTo(0, 0);
    setView(v);
    who.admin = v === "admin";
    if (v === "admin") { setScreen("settings"); setSection("kayttoonotto"); }
    if (v === "first") { setAck(0); setScreen("first"); }
    if (v === "changed") {
      let p = pub;
      if (p.n === 2 || !p.reack) { p = v3(); setPub(p); setDraft(p.text); }
      setAck(p.n - 1);
      setScreen(d === 0 ? "changed-route" : "habitat");
    }
    if (v === "later") {
      setAck(pub.n);
      if (d === 0) setScreen("habitat");
      else { setScreen("settings"); setSection("tili"); }
    }
  };
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };
  const toHabitat = () => { window.scrollTo(0, 0); setScreen("habitat"); };
  const onRules = () => { window.scrollTo(0, 0); if (d === 0) setScreen("read-route"); else { setScreen("settings"); setSection("tili"); } };
  const page = screen === "settings";
  return (
    <div className={`sr st st-v${d + 1}${screen === "habitat" ? " st-shell" : ""}${own && view === "admin" ? " st-own-on" : ""}`}>
      <div className="lab" role="toolbar" aria-label="Kierroksen tila">
        <span className="lab-group">
          <span className="lab-l">Näkymä</span>
          <button id="as-admin" type="button" aria-pressed={view === "admin"} onClick={() => go("admin")}>Ylläpitäjä · Käyttöönotto</button>
          <button id="as-first" type="button" aria-pressed={view === "first"} onClick={() => go("first")}>Henkilö · Ensimmäinen kirjautuminen</button>
          <button id="as-changed" type="button" aria-pressed={view === "changed"} onClick={() => go("changed")}>Henkilö · Teksti muuttui</button>
          <button id="as-later" type="button" aria-pressed={view === "later"} onClick={() => go("later")}>Henkilö · Myöhemmin</button>
        </span>
        <span className="lab-group">
          {view === "admin" && <button id="lab-type" type="button" onClick={() => { setOwn(true); setDraft(V3); }} title="Kirjoittaa tekstiin uuden kohdan">Kirjoita muutos</button>}
          <button id="drawer" type="button" title="Puhelimessa avaa sivupalkin laatikon" onClick={() => {
            const b = document.querySelector<HTMLElement>(".ah-mobile-toolbar .ah-navigation-open");
            if (b && b.offsetParent) b.click();
          }}>Avaa valikko (puhelin)</button>
          <button id="reset" type="button" onClick={() => { setPub(v2); setAck(2); setDraft(V2); setOwn(true); go("admin"); }}>Alusta</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Teema</span>
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
            <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
          ))}
        </span>
      </div>
      {screen === "first" ? <FirstSignIn key={`${view}-${pub.n}`} d={d} site={site} onHabitat={toHabitat} />
        : screen === "changed-route" ? <ChangedRoute site={site} onHabitat={toHabitat} />
        : screen === "read-route" ? <ReadRoute site={site} onClose={toHabitat} />
        : page ? (
          <MemoryRouter>
            <PiModelsProvider enabled={false}>
              <div className="ah-settings-layer">
                <div className="ah-state">
                  <AccountSettings key={`${view}-${section}`} routeSection={section}
                    onNavigate={(path) => { setSection(settingsSection(path.split("#")[0]) ?? "tili"); window.scrollTo(0, 0); }}
                    profile={view === "admin" ? { name: ADMIN, email: "", avatar_url: "" } : { name: PERSON, email: "", avatar_url: "" }}
                    csrf="prototype" onClose={() => (view === "admin" ? undefined : toHabitat())} />
                </div>
              </div>
            </PiModelsProvider>
            {view === "admin" && section === "kayttoonotto" && <AdminBlock d={d} site={site} own={own} setOwn={setOwn} />}
            {view !== "admin" && section === "tili" && d === 1 && <Slot find={F.instr} place={before} className="st-before-instr"><TiliLayers site={site} /></Slot>}
            {view !== "admin" && section === "tili" && d === 2 && <Slot find={F.tili} place={after} className="st-tili"><TiliRules site={site} /></Slot>}
          </MemoryRouter>
        ) : (
          <MemoryRouter initialEntries={["/c/a"]}>
            <Habitat key={`${view}-${pub.n}`} d={d} site={site} onRules={onRules}
              onSettings={() => { setScreen("settings"); setSection("tili"); }} />
          </MemoryRouter>
        )}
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
