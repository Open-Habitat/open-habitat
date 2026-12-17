import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/components/AccountSheet.css";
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
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { settingsSection } from "../../../../web/src/app/settingsRoute";
import { settingsSections, shownSettingsSections } from "../../../../web/src/app/settingsIndex";
import settingsPaths from "../../../../internal/uiroutes/settings.json";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { accountText } from "../../../../web/src/text/account";
import frame from "../../../../web/src/components/OnboardingFrame.module.css";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { installHost, who } from "./host";
import { Slot, after, before } from "./slot";
import { actors, initialState, rules, valueText, type Rule, type State } from "./rules";
import {
  ADMIN, CHANGE_NOTE, LIMIT, PEOPLE, PERSON, REACH, SERVER, V2, V3, addedLines, agentBlock, history, layers,
} from "./text";
import "./rules.css";
import "./round.css";

export const title = "Sivuston teksti · Ylläpitäjän sanat kaikille ihmisille ja agenteille";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#text-edit", "#lab-type", '.st-tabs [role="tab"]:last-child', "#text-save", "#text-publish", "#as-first", "#ack", "#as-changed", "#ack", "#as-later", "#drawer", '[data-testid="account-menu-trigger"]', '[data-menu-item="site-rules"]', "#rules-close", "#as-admin"],
    ["#lab-type", '[data-testid="ack-mode"] [data-testid="segment-fix"]', '[data-testid="ack-mode"] [data-testid="segment-all"]', "#text-publish", "#as-first", '[data-testid="gate-read"]', "#ack", "#as-changed", '[data-testid="gate-read"]', "#ack", "#as-later", "#old-1", "#as-admin"],
    ["#lab-type", "#agent-view", "#text-save", "#text-publish", "#as-first", "#ack", "#as-changed", "#ack", "#as-later", "#as-admin", "#as-changed", "#notice-toggle", "#ack"],
  ],
};
const names = ["Ilmoitus", "Portti", "Ohjeissa"];
const TODAY = "17.12.2026";
const ACK_AT = `${TODAY} klo 9.14`;

/* ---------- Säännöt (admin) and, in Portti, Palvelimen säännöt (person) as settings sections ---------- */

const adminEntry = {
  id: "saannot", label: "Säännöt", icon: "shield", admin: true,
  kw: ["säännöt", "rules", "policy", "teksti", "kytkimet", "rajat"],
  intro: "Mitä tämän palvelimen ihmiset ja agentit saavat käyttää.", rows: [],
};
const personEntry = {
  id: "palvelimen-saannot", label: "Palvelimen säännöt", icon: "shield",
  kw: ["säännöt", "rules", "ylläpitäjä", "kuittaus", "ohjeet"],
  intro: "Ylläpitäjän teksti kaikille tämän palvelimen ihmisille ja agenteille.", rows: [],
};
const lists = () => [settingsSections, shownSettingsSections("fi")] as unknown as { id: string }[][];
for (const list of lists())
  if (!list.some((s) => s.id === "saannot"))
    list.splice(list.findIndex((s) => s.id === "kayttajat") + 1, 0, { ...adminEntry } as never);
(settingsPaths as Record<string, string>).saannot = "saannot";
(settingsPaths as Record<string, string>)["palvelimen-saannot"] = "palvelimen-saannot";
/** Only Portti gives the person a section of its own. */
function personSection(on: boolean) {
  for (const list of lists()) {
    const at = list.findIndex((s) => s.id === "palvelimen-saannot");
    if (on && at < 0) list.splice(list.findIndex((s) => s.id === "tili") + 1, 0, { ...personEntry } as never);
    if (!on && at >= 0) list.splice(at, 1);
  }
}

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

/* ---------- the chosen Säännöt page (Toimijoittain), compact ---------- */

function RuleControl({ r, s, set }: { r: Rule; s: State; set: (id: string, v: string) => void }) {
  if (r.kind === "elsewhere" || r.kind === "fixed") return <span className="sr-value">{r.link!.value}</span>;
  if (r.kind === "allow") return <span className="sr-value">{valueText(r, s)}</span>;
  if (r.kind === "switch") {
    const on = s.v[r.id] !== "off";
    return (
      <span className="sr-switchwrap">
        <span className="sr-state" aria-hidden="true">{on ? "Käytössä" : "Ei käytössä"}</span>
        <button type="button" role="switch" aria-checked={on} aria-label={r.label} className="sr-switch" onClick={() => set(r.id, on ? "off" : "on")}>
          <span className="sr-knob" />
        </button>
      </span>
    );
  }
  const opts = r.steps!.map((st) => ({ id: st.id, label: st.id === "off" ? "Pois" : st.label, title: st.note }));
  return (
    <span className="sr-ladder">
      <Segmented size="row" label={r.label} options={opts} value={s.v[r.id]} onChange={(id) => set(r.id, id)} className={`sr-seg sr-seg-${r.id}`} />
    </span>
  );
}
function RuleGroups() {
  const [s, setS] = useState<State>(initialState);
  const set = (id: string, v: string) => setS((x) => ({ ...x, v: { ...x.v, [id]: v } }));
  return (
    <>
      {actors.map((a) => (
        <section key={a.id} className="sr-group">
          <h3 className="s-h3">{a.label}</h3>
          <p className="s-intro sr-lead">{a.lead}</p>
          <Surface pad="none" divided className="s-card sr-d2">
            {rules.filter((r) => r.actor === a.id).map((r) => (
              <div key={r.id} className="sr-rule" data-rule={r.id}>
                <div className="s-row">
                  <div className="s-lbl">
                    <strong>{r.label}</strong>
                    <span className="s-desc">{r.desc}</span>
                  </div>
                  <div className="s-val"><RuleControl r={r} s={s} set={set} /></div>
                </div>
              </div>
            ))}
          </Surface>
        </section>
      ))}
    </>
  );
}

/* ---------- direction 1, Ilmoitus: a card on Säännöt; a dialog for the person ---------- */

function D1Admin({ site }: { site: Site }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [tab, setTab] = useState<"person" | "agent">("person");
  const p = site.pub;
  const changed = site.draft.trim() !== p.text.trim();
  return (
    <section className="sr-group st-d1" data-testid="site-text">
      <h3 className="s-h3">Teksti kaikille</h3>
      <p className="s-intro sr-lead">Näkyy jokaiselle ihmiselle, kun hän kirjautuu, ja menee jokaisen agentin ohjeisiin ennen työtilan omia.</p>
      <Surface pad="card" className="st-card">
        {mode === "view" ? (
          <>
            <TextBody text={p.text} />
            <div className="st-cardfoot">
              <Facts parts={["Kaikilla", `${PEOPLE} ihmistä ja heidän agenttinsa`, p.at === TODAY ? `Muutti ${p.by} tänään` : `Muutti ${p.by} ${p.at}`, ackText(p)]} />
              <ControlButton id="text-edit" size="row" variant="secondary" onPress={() => { site.setDraft(p.text); setMode("edit"); }}>Muokkaa</ControlButton>
            </div>
            <LimitLine />
          </>
        ) : (
          <div className="st-edit">
            <TextArea data-testid="site-text-field" label="Teksti" value={site.draft} onChange={site.setDraft} rows={9}
              hint="Lyhyt teksti, kappaleet ja luettelo. Kirjoita niin, että sekä ihminen että agentti ymmärtää sen." />
            <div className="st-tabs">
              <Tabs label="Esikatselu" selected={tab} onChange={setTab} tabs={[
                { id: "person", label: "Ihminen näkee", panel: (
                  <div className="st-preview st-preview-dialog">
                    <strong>Palvelimen {SERVER} säännöt</strong>
                    <TextBody text={site.draft} added={addedLines(p.text, site.draft)} compact />
                    <span className="st-fakebtn">Olen lukenut</span>
                  </div>
                ) },
                { id: "agent", label: "Agentti saa", panel: (
                  <div className="st-preview">
                    <pre className="st-agent">{agentBlock(site.draft, TODAY)}</pre>
                    <p className="s-desc">{REACH}. Agentti näkee sen ennen henkilön omia ohjeita ja työtilan AGENTS.md:tä.</p>
                  </div>
                ) },
              ]} />
            </div>
            {mode === "confirm" ? (
              <Callout tone="warning" title="Kaikki kuittaavat muutetun tekstin" data-testid="site-text-confirm">
                <p>{PEOPLE} ihmistä näkee tekstin, kun he seuraavan kerran avaavat Habitatin, ja kuittaa sen ennen kuin jatkaa. Agentit saavat sen seuraavassa keskustelussa tai työssä.</p>
                <div className="sr-actions">
                  <ControlButton size="row" variant="secondary" onPress={() => setMode("edit")}>Takaisin</ControlButton>
                  <ControlButton id="text-publish" size="row" variant="primary" onPress={() => { site.publish(); setMode("view"); }}>Julkaise</ControlButton>
                </div>
              </Callout>
            ) : (
              <div className="sr-actions">
                <ControlButton size="row" variant="secondary" onPress={() => setMode("view")}>Peru</ControlButton>
                <ControlButton id="text-save" size="row" variant="primary" isDisabled={!changed || !site.draft.trim()} onPress={() => setMode("confirm")}>Tallenna</ControlButton>
              </div>
            )}
            <LimitLine />
          </div>
        )}
      </Surface>
    </section>
  );
}

function RulesDialog({ site, read, onClose }: { site: Site; read: boolean; onClose: () => void }) {
  const p = site.pub;
  const changed = !read && site.ack > 0 && site.ack < p.n;
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable={read} isKeyboardDismissDisabled={!read}
      onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal st-modal">
        <AriaDialog className="ah-dialog" data-testid="site-rules-dialog" aria-label={`Palvelimen ${SERVER} säännöt`}>
          <Heading slot="title" className="st-dialog-title">
            {changed ? `Palvelimen ${SERVER} säännöt muuttuivat` : `Palvelimen ${SERVER} säännöt`}
          </Heading>
          <p className="s-desc">
            {changed ? `${p.by} muutti tekstiä ${p.at}. Uusi kohta on merkitty.` : `Ylläpitäjä ${p.by} on kirjoittanut tämän kaikille tämän palvelimen ihmisille ja agenteille.`}
          </p>
          <TextBody text={p.text} added={changed ? addedLines(V2, p.text) : undefined} />
          <LimitLine />
          <p className="s-desc">Agenttisi saavat saman tekstin ohjeisiinsa joka työtilassa.</p>
          <div className="ah-dialog-actions st-dialog-actions">
            {read ? (
              <>
                <span className="s-desc">Kuittasit version {p.n} {ACK_AT}.</span>
                <ControlButton id="rules-close" size="page" variant="secondary" onPress={onClose}>Sulje</ControlButton>
              </>
            ) : (
              <ControlButton id="ack" size="page" variant="primary" onPress={site.acknowledge}>Olen lukenut</ControlButton>
            )}
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/* ---------- direction 2, Portti: a versioned document; a step before Habitat opens ---------- */

function D2Admin({ site }: { site: Site }) {
  const p = site.pub;
  const [note, setNote] = useState("");
  const [reack, setReack] = useState<"all" | "fix">("all");
  const changed = site.draft.trim() !== p.text.trim();
  const versions = [...history.slice(0, p.n === 3 ? 2 : 1).map((h) => ({ ...h })), { n: p.n, at: p.at, by: p.by, note: p.note, acked: p.acked, text: p.text }].reverse();
  return (
    <section className="sr-group st-d2" data-testid="site-text">
      <h3 className="s-h3 sr-h3row"><span>Teksti kaikille</span><span className="sr-h3note">Versio {p.n} · {ackText(p)}</span></h3>
      <p className="s-intro sr-lead">Ihminen lukee ja kuittaa tekstin ennen kuin pääsee Habitatiin: ensimmäisellä kirjautumisella ja aina, kun julkaiset uuden version.</p>
      <div className="st-split">
        <Surface pad="card" className="st-card st-edit">
          <TextArea data-testid="site-text-field" label={`Versio ${p.n + 1} (luonnos)`} value={site.draft} onChange={site.setDraft} rows={10} />
          <TextField data-testid="site-text-note" label="Mitä muuttui" value={note} onChange={setNote} hint="Näytetään ihmisille uuden version yläpuolella." />
          <div className="st-field">
            <span className="st-label">Kuittaus</span>
            <Segmented size="row" label="Kuittaus" value={reack} onChange={setReack} options={[
              { id: "all", label: "Kaikki kuittaavat uudelleen" },
              { id: "fix", label: "Kielikorjaus, ei kuittausta" },
            ]} data-testid="ack-mode" />
            <span className="s-desc">{reack === "all" ? `${PEOPLE} ihmistä näkee uuden version ennen kuin pääsee jatkamaan.` : "Versio vaihtuu, mutta kukaan ei pysähdy. Käytä vain kirjoitusvirheisiin."}</span>
          </div>
          <div className="sr-actions">
            <ControlButton size="row" variant="secondary" isDisabled={!changed} onPress={() => site.setDraft(p.text)}>Hylkää luonnos</ControlButton>
            <ControlButton id="text-publish" size="row" variant="primary" isDisabled={!changed || !site.draft.trim()}
              onPress={() => { site.publish(note.trim() || (reack === "fix" ? "Kielikorjaus." : "Teksti päivitetty."), reack === "all"); setNote(""); }}>
              Julkaise versio {p.n + 1}
            </ControlButton>
          </div>
          <LimitLine />
        </Surface>
        <div className="st-previewcol">
          <span className="st-label">Ihminen näkee</span>
          <div className="st-preview st-preview-gate" aria-label="Esikatselu">
            <strong>{changed ? `Palvelimen ${SERVER} säännöt muuttuivat` : `Ennen kuin aloitat: palvelimen ${SERVER} säännöt`}</strong>
            {changed && note.trim() && <span className="st-mini-note">Mitä muuttui: {note}</span>}
            <TextBody text={site.draft} added={changed ? addedLines(p.text, site.draft) : undefined} compact />
            <span className="st-mini-check"><span className="ah-checkbox-box" aria-hidden="true" /> Olen lukenut säännöt</span>
            <span className="st-fakebtn">Jatka</span>
          </div>
          <span className="s-desc">Agentit: {REACH.toLowerCase()}.</span>
        </div>
      </div>
      <h4 className="st-h4">Versiot</h4>
      <Surface pad="none" divided className="s-card">
        {versions.map((h) => (
          <div key={h.n} className="s-row st-version">
            <div className="s-lbl">
              <strong>Versio {h.n}{h.n === p.n && <span className="sr-chipstate sr-cs-open">Voimassa</span>}</strong>
              <span className="s-desc">{h.note}</span>
              <Facts parts={[`${h.by} ${h.at}`, `${h.acked}/${PEOPLE} kuitannut`]} />
            </div>
          </div>
        ))}
      </Surface>
    </section>
  );
}

function Gate({ site, first }: { site: Site; first: boolean }) {
  const [read, setRead] = useState(false);
  const p = site.pub;
  const card = (
    <div className={frame.card} data-testid="site-rules-gate">
      <h2 className="st-gate-title">{first ? `Ennen kuin aloitat: palvelimen ${SERVER} säännöt` : `Palvelimen ${SERVER} säännöt muuttuivat`}</h2>
      {first ? (
        <p className="s-desc">Ylläpitäjä {p.by} on kirjoittanut tämän kaikille tämän palvelimen ihmisille ja agenteille. Agenttisi saavat saman tekstin ohjeisiinsa.</p>
      ) : (
        <Callout tone="info" title="Mitä muuttui">
          <p>{p.note}</p>
          <p className="s-desc">Versio {p.n} · {p.by} {p.at}. Kuittasit edellisen version 28.11.2026.</p>
        </Callout>
      )}
      <TextBody text={p.text} added={first ? undefined : addedLines(V2, p.text)} />
      <LimitLine />
      <Checkbox data-testid="gate-read" label="Olen lukenut säännöt" checked={read} onChange={setRead} />
      <div className="st-gate-actions">
        <ControlButton id="ack" size="page" variant="primary" isDisabled={!read} onPress={site.acknowledge}>Jatka</ControlButton>
      </div>
    </div>
  );
  // The production onboarding frame's markup with one more step first; the
  // implementation adds "Palvelimen säännöt" to OnboardingStepId.
  return (
    <div className="st-gatepage">
      <div className={`ah-onboarding-frame ${frame.frame}`}>
        <div className={frame.identity}>
          <strong>Open Habitat</strong>
          <span aria-hidden="true" className={frame.divider} />
          <span className={frame.host}>{SERVER.toLowerCase()}.example</span>
        </div>
        {first ? (
          <div className={frame.map}>
            <nav className={frame.route} aria-label="Vaiheet">
              <p className={frame.kicker}>Käyttöönotto</p>
              <ol>
                {["Palvelimen säännöt", "GitHub", "Tekoäly", "Ohjeet agentille"].map((l, i) => (
                  <li key={l} data-state={i === 0 ? "current" : "next"} aria-current={i === 0 ? "step" : undefined}>
                    <span className={frame.dot} aria-hidden="true">{i + 1}</span>
                    <span className={frame.label}><strong>{l}</strong><small>{i === 0 ? "Nyt" : "Seuraavaksi"}</small></span>
                  </li>
                ))}
              </ol>
            </nav>
            <div className={frame.step}>{card}</div>
          </div>
        ) : (
          <div className="st-gate-single">{card}</div>
        )}
      </div>
    </div>
  );
}

function D2PersonPage({ site }: { site: Site }) {
  const p = site.pub;
  const [open, setOpen] = useState<number | null>(null);
  const older = history.filter((h) => h.n < p.n && h.text);
  return (
    <div className="s-stack st-personpage">
      <Surface pad="card" className="st-card">
        <TextBody text={p.text} />
        <Facts parts={[`Versio ${p.n}`, `${p.by} ${p.at}`, `Kuittasit ${ACK_AT}`]} />
        <LimitLine />
      </Surface>
      <p className="s-desc">Agenttisi saavat tämän tekstin ohjeisiinsa ennen omia ohjeitasi ja työtilan AGENTS.md:tä. {REACH}.</p>
      <h3 className="s-h3">Aiemmat versiot</h3>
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

/* ---------- direction 3, Ohjeissa: one layer of the agent's instructions; a notice in the conversation ---------- */

function D3Admin({ site }: { site: Site }) {
  const p = site.pub;
  const [agentView, setAgentView] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const changed = site.draft.trim() !== p.text.trim();
  return (
    <section className="sr-group st-d3" data-testid="site-text">
      <h3 className="s-h3">Ohjeet kaikille agenteille</h3>
      <p className="s-intro sr-lead">Agentti lukee ohjeensa tässä järjestyksessä joka työtilassa. Ihmiset näkevät saman tekstin keskustelussa ja kuittaavat sen.</p>
      <ol className="st-layers">
        {layers.map((l, i) => (
          <li key={l.id} className={`st-layer${l.id === "site" ? " st-layer-site" : ""}`}>
            <span className="st-layer-n" aria-hidden="true">{i + 1}</span>
            <div className="st-layer-body">
              <div className="st-layer-head">
                <strong>{l.label}</strong>
                <span className="s-desc">{l.who}</span>
                {l.id !== "site" && <span className="st-layer-lock"><Icon name="lock" width={12} height={12} /> Ei muokattavissa täällä</span>}
              </div>
              {l.id !== "site" ? <span className="s-desc">{l.desc}</span> : (
                <div className="st-edit">
                  <TextArea data-testid="site-text-field" label="Teksti" value={site.draft} onChange={(t) => { site.setDraft(t); setConfirm(false); }} rows={8} />
                  <Facts parts={["Kaikilla", `${PEOPLE} ihmistä ja heidän agenttinsa`, `Muutti ${p.by} ${p.at === TODAY ? "tänään" : p.at}`, ackText(p)]} />
                  <span className="s-desc">Ulottuu: {REACH.toLowerCase()}.</span>
                  <button type="button" id="agent-view" className="sr-peek" aria-expanded={agentView} onClick={() => setAgentView(!agentView)}>
                    <Icon name="eye" width={14} height={14} /> {agentView ? "Piilota agentin näkymä" : "Näin agentti saa sen"}
                  </button>
                  {agentView && <pre className="st-agent">{agentBlock(site.draft, TODAY)}</pre>}
                  {confirm ? (
                    <Callout tone="warning" title="Ihmiset kuittaavat muutoksen keskustelussa" data-testid="site-text-confirm">
                      <p>Agentit saavat uuden tekstin seuraavassa vuorossa. {PEOPLE} ihmistä näkee sen ilmoituksena keskustelun alalaidassa, kunnes kuittaa.</p>
                      <div className="sr-actions">
                        <ControlButton size="row" variant="secondary" onPress={() => setConfirm(false)}>Takaisin</ControlButton>
                        <ControlButton id="text-publish" size="row" variant="primary" onPress={() => { site.publish(); setConfirm(false); }}>Julkaise</ControlButton>
                      </div>
                    </Callout>
                  ) : (
                    <div className="sr-actions">
                      <ControlButton size="row" variant="secondary" isDisabled={!changed} onPress={() => site.setDraft(p.text)}>Peru</ControlButton>
                      <ControlButton id="text-save" size="row" variant="primary" isDisabled={!changed || !site.draft.trim()} onPress={() => setConfirm(true)}>Tallenna</ControlButton>
                    </div>
                  )}
                  <LimitLine />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function D3Notice({ site }: { site: Site }) {
  const p = site.pub;
  const changed = site.ack > 0;
  const [open, setOpen] = useState(!changed);
  return (
    <div className="st-notice">
      <Callout tone="info" icon="shield" data-testid="site-rules-notice"
        title={changed ? `Palvelimen ${SERVER} säännöt muuttuivat ${p.at}` : `Palvelimen ${SERVER} säännöt`}
        action={<ControlButton id="ack" size="row" variant="primary" onPress={site.acknowledge}>Olen lukenut</ControlButton>}>
        <p>{changed ? p.note : `Ylläpitäjä ${p.by} on kirjoittanut tämän kaikille. Tämä agentti noudattaa sitä jo.`}{" "}
          <button type="button" id="notice-toggle" className="st-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Piilota teksti" : "Näytä koko teksti"}</button>
        </p>
        {open && <div className="st-notice-text"><TextBody text={p.text} added={changed ? addedLines(V2, p.text) : undefined} compact /><LimitLine /></div>}
      </Callout>
    </div>
  );
}

function D3Layers({ site }: { site: Site }) {
  const p = site.pub;
  return (
    <div className="st-instr" data-testid="site-text-layer">
      <h3 className="s-h3">Ennen omia ohjeitasi</h3>
      <p className="s-desc">Agentti lukee ensin Habitatin ympäristön ja palvelimen {SERVER} säännöt, sitten alla olevan muistilappusi ja lopuksi työtilan AGENTS.md:n.</p>
      <Surface pad="card" className="st-card">
        <strong className="st-sub"><Icon name="shield" width={14} height={14} /> Palvelimen {SERVER} säännöt</strong>
        <TextBody text={p.text} compact />
        <Facts parts={[`Ylläpitäjä ${p.by}`, `muutettu ${p.at}`, `Kuittasit ${ACK_AT}`]} />
        <LimitLine />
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

function AccountMenu({ d, phone, onRules, onSettings }: { d: number; phone: boolean; onRules: () => void; onSettings: (rules: boolean) => void }) {
  const t = useText(accountText);
  const [isOpen, setOpen] = useState(false);
  const profile = { name: PERSON, email: "", avatar_url: "" };
  type Item = Parameters<typeof Menu>[0]["items"][number];
  const items: Item[] = [
    { id: "settings", label: t.settings, icon: <Icon name="gear" />, section: t.groupPages },
    // Every direction lists the text in the menu; where it opens differs.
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
        onAction={(id) => { setOpen(false); if (id === "site-rules") (d === 0 ? onRules() : onSettings(true)); if (id === "settings") onSettings(false); }} />
    </div>
  );
}

function Habitat({ d, site, toSettings }: { d: number; site: Site; toSettings: (rules: boolean) => void }) {
  const phone = usePhone();
  const [draft, setDraft] = useState("");
  const [reading, setReading] = useState(false);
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
            beforeField={d === 2 && pending ? <D3Notice site={site} /> : undefined}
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
        sessionActions={<AccountMenu d={d} phone={phone} onRules={() => setReading(true)} onSettings={toSettings} />}
      >
        {["tarjouslaskuri", "kotisivu"].map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />)}
      </WorkspaceRail>
    </div>
  );
  return (
    <>
      <AppShell mobileTitle="Tarjouslaskurin pyöristys" rail={rail} main={<div className="st-main">{conversation}</div>} />
      {d === 0 && pending && <RulesDialog site={site} read={false} onClose={() => {}} />}
      {d === 0 && reading && <RulesDialog site={site} read onClose={() => setReading(false)} />}
    </>
  );
}

/* ---------- frame ---------- */

const F = {
  rules: () => document.querySelector('.s-main[data-settings-page="saannot"] > h2'),
  own: () => document.querySelector('.s-main[data-settings-page="palvelimen-saannot"] > h2'),
  instructions: () => document.querySelector('[data-settings-row="instructions"]'),
};

function App({ d }: { d: number }) {
  const [view, setView] = useState<View>("admin");
  const [pub, setPub] = useState<Published>(v2);
  const [ack, setAck] = useState(2);
  const [draft, setDraft] = useState(V2);
  const [settings, setSettings] = useState<string | null>(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  personSection(d === 1);
  const site: Site = {
    pub, ack, draft, setDraft,
    publish: (note, reack = true) => { const next = v3(draft, note ?? CHANGE_NOTE, reack); setPub(next); setDraft(next.text); if (!reack) setAck(next.n); },
    acknowledge: () => setAck(pub.n),
  };
  const go = (v: View) => {
    window.scrollTo(0, 0);
    setView(v);
    setSettings(null);
    who.admin = v === "admin";
    if (v === "first") setAck(0);
    if (v === "changed") {
      let p = pub;
      if (p.n === 2 || !p.reack) { p = v3(); setPub(p); setDraft(p.text); }
      setAck(p.n - 1);
    }
    if (v === "later") setAck(pub.n);
    // Portti and Ohjeissa: later = the person's settings page where the text lives.
    if (v === "later" && d === 1) setSettings("palvelimen-saannot");
    if (v === "later" && d === 2) setSettings("tili");
  };
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };
  const pending = ack < pub.n;
  const adminPage = (
    <div className="sr-page s-stack" data-direction={d + 1}>
      <p className="s-intro">
        Mitä tämän palvelimen ihmiset ja agentit saavat käyttää. Säännöt koskevat kaikkia; käytöstä poistaminen keskeyttää, se ei poista kenenkään tietoja.
      </p>
      {d === 0 ? <D1Admin site={site} /> : d === 1 ? <D2Admin site={site} /> : <D3Admin site={site} />}
      <RuleGroups />
    </div>
  );
  const section = view === "admin" ? "saannot" : settings;
  const inSettings = section !== null;
  const gate = d === 1 && view !== "admin" && pending;
  return (
    <div className={`sr st st-v${d + 1}${inSettings || gate ? "" : " st-shell"}`}>
      <div className="lab" role="toolbar" aria-label="Kierroksen tila">
        <span className="lab-group">
          <span className="lab-l">Näkymä</span>
          <button id="as-admin" type="button" aria-pressed={view === "admin"} onClick={() => go("admin")}>Ylläpitäjä · Säännöt</button>
          <button id="as-first" type="button" aria-pressed={view === "first"} onClick={() => go("first")}>Henkilö · Ensimmäinen kirjautuminen</button>
          <button id="as-changed" type="button" aria-pressed={view === "changed"} onClick={() => go("changed")}>Henkilö · Teksti muuttui</button>
          <button id="as-later" type="button" aria-pressed={view === "later"} onClick={() => go("later")}>Henkilö · Myöhemmin</button>
        </span>
        <span className="lab-group">
          {view === "admin" && <button id="lab-type" type="button" onClick={() => setDraft(V3)} title="Kirjoittaa tekstiin uuden kohdan">Kirjoita muutos</button>}
          <button id="drawer" type="button" title="Puhelimessa avaa sivupalkin laatikon" onClick={() => {
            const b = document.querySelector<HTMLElement>(".ah-mobile-toolbar .ah-navigation-open");
            if (b && b.offsetParent) b.click();
          }}>Avaa valikko (puhelin)</button>
          <button id="reset" type="button" onClick={() => { setPub(v2); setAck(2); setDraft(V2); go("admin"); }}>Alusta</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Teema</span>
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
            <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
          ))}
        </span>
      </div>
      {gate ? <Gate key={view} site={site} first={view === "first"} /> : inSettings ? (
        <MemoryRouter>
          <PiModelsProvider enabled={false}>
            <div className="ah-settings-layer">
              <div className="ah-state">
                <AccountSettings key={`${view}-${section}`} routeSection={section}
                  onNavigate={(path) => { setSettings(settingsSection(path.split("#")[0]) ?? null); window.scrollTo(0, 0); }}
                  profile={view === "admin" ? { name: ADMIN, email: "", avatar_url: "" } : { name: PERSON, email: "", avatar_url: "" }}
                  csrf="prototype" onClose={() => (view === "admin" ? undefined : setSettings(null))} />
              </div>
            </div>
          </PiModelsProvider>
          {section === "saannot" && <Slot find={F.rules} place={after} className="sr-rules">{adminPage}</Slot>}
          {section === "palvelimen-saannot" && <Slot find={F.own} place={after} className="st-own">{<D2PersonPage site={site} />}</Slot>}
          {d === 2 && section === "tili" && <Slot find={F.instructions} place={before} className="st-before-instr"><D3Layers site={site} /></Slot>}
        </MemoryRouter>
      ) : (
        <MemoryRouter initialEntries={["/c/a"]}>
          <Habitat key={`${view}-${pub.n}`} d={d} site={site} toSettings={(rules) => setSettings(rules && d === 1 ? "palvelimen-saannot" : "tili")} />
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
