import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/app/composerStack.css";
import {
  SectionCard, SectionLead, SectionRow, SectionSubhead, PeopleList, PeopleRow, UsageFigure, LimitReset,
} from "../../../../web/src/components/ServerSection";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { NumberStepper } from "../../../../web/src/components/NumberStepper";
import { Callout } from "../../../../web/src/components/Callout";
import { Surface } from "../../../../web/src/components/Surface";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ServiceFailureRow } from "../../../../web/src/components/ServiceFailureRow";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  people, ME, initialKeys, capOf, useOf, total, atCap, capText, fmt, periodName, placeholder,
  headerPresets, presetOf, hostProblem, headerProblem, runTest,
  type SiteKey, type PersonId, type Period, type TestResult, type HeaderPreset,
} from "./keys";
import "./round.css";

export const title = "Sivustoavaimet · Palveluavaimet ironin kautta, käyttö ja rajat";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#open-kuvagen", "#test", "#edit", "[data-testid=segment-x-api-key]", "#cancel", "[data-testid=segment-use]", "[data-testid=cap-mikko-more]", "[data-testid=cap-mikko-reset]", "#back", "#open-videopaja", "#remove", "#remove-cancel", "#as-person", "#as-chat", "#to-usage", "#as-admin"],
    ["[data-testid=segment-week]", "#cell-mikko-kuvagen", "[data-testid=cellcap-more]", "#cell-done", "#col-videopaja", "#test", "#swap-secret", "#drawer-close", "#add", "#drawer-close", "#as-person", "#capfull", "#as-chat", "#as-admin"],
    ["#test-kuvagen", "#test-videopaja", "#edit-puhekone", "[data-testid=segment-bearer]", "#test-puhekone", "#save-puhekone", "#add", "#cancel-new", "[data-testid=kcap-kuvagen-less]", "#as-person", "#as-chat", "#to-usage", "#as-admin"],
  ],
};
const names = ["Lista", "Taulukko", "Kortit"];
const ADMIN = "Aino Virtanen";

/* ---------- Shared state ---------- */

type Store = {
  keys: SiteKey[];
  save: (k: SiteKey) => void;
  remove: (id: string) => void;
  setCap: (id: string, cap: number | null) => void;
  setOwn: (id: string, p: PersonId, cap: number | null | undefined) => void;
  setTest: (id: string, t: TestResult) => void;
};

function useStore(full: boolean): Store {
  const [keys, setKeys] = useState<SiteKey[]>(initialKeys);
  const shown = keys.map((k) =>
    k.id === "kuvagen" && k.use.mikko ? { ...k, use: { ...k.use, mikko: { ...k.use.mikko, today: full ? 50 : 47 } } } : k);
  const edit = (id: string, f: (k: SiteKey) => SiteKey) => setKeys((ks) => ks.map((k) => (k.id === id ? f(k) : k)));
  return {
    keys: shown,
    save: (k) => setKeys((ks) => (ks.some((x) => x.id === k.id) ? ks.map((x) => (x.id === k.id ? k : x)) : [...ks, k])),
    remove: (id) => setKeys((ks) => ks.filter((k) => k.id !== id)),
    setCap: (id, cap) => edit(id, (k) => ({ ...k, cap })),
    setOwn: (id, p, cap) => edit(id, (k) => {
      const own = { ...k.own };
      if (cap === undefined) delete own[p];
      else own[p] = cap;
      return { ...k, own };
    }),
    setTest: (id, t) => edit(id, (k) => ({ ...k, lastTest: t })),
  };
}

/* ---------- Small pieces ---------- */

const Mark = ({ k, small }: { k: SiteKey; small?: boolean }) => <LetterMark mark={k.name[0]} tone={k.tone} small={small} />;

function Hosts({ hosts }: { hosts: string[] }) {
  return <span className="sk-hosts">{hosts.map((h) => <code key={h}>{h}</code>)}</span>;
}

function TestLine({ t, busy }: { t?: TestResult; busy?: boolean }) {
  if (busy) return <p className="sk-test" data-state="busy" role="status"><span className="sk-spin" aria-hidden="true" /> Lähetetään testipyyntöä ironin kautta…</p>;
  if (!t) return <p className="sk-test" data-state="none">Ei testattu.</p>;
  return (
    <p className="sk-test" data-state={t.ok ? "ok" : "fail"} role="status">
      <Icon name={t.ok ? "check" : "warning"} />
      <span><strong>{t.ok ? "Toimii" : "Ei toimi"}</strong> · <code>{t.status}</code>{t.ms ? ` · ${t.ms} ms` : ""} · {t.at}<br /><span className="sk-test-note">{t.note}</span></span>
    </p>
  );
}

function Status({ k }: { k: SiteKey }) {
  const t = k.lastTest;
  if (!t) return <span className="sk-pill">Ei testattu</span>;
  return <span className="sk-pill" data-state={t.ok ? "ok" : "fail"}><Icon name={t.ok ? "check" : "warning"} />{t.ok ? "Toimii" : `Ei toimi · ${t.status.split(" ")[0]}`}</span>;
}

/** The test, run as a person's agent would run it: through iron. */
function useTester(onDone: (t: TestResult) => void) {
  const [busy, setBusy] = useState(false);
  const timer = useRef<number>();
  const run = (d: Parameters<typeof runTest>[0]) => {
    setBusy(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setBusy(false); onDone(runTest(d)); }, 450);
  };
  return { busy, run };
}

/* ---------- The key form, shared by every direction ---------- */

type Draft = {
  id?: string;
  name: string;
  about: string;
  secret: string;
  swapSecret: boolean;
  header: string;
  preset: HeaderPreset;
  hosts: string[];
  hostInput: string;
  testPath: string;
};
const draftOf = (k?: SiteKey): Draft =>
  k
    ? { id: k.id, name: k.name, about: k.about, secret: "", swapSecret: false, header: k.header, preset: presetOf(k.header), hosts: [...k.hosts], hostInput: "", testPath: k.testPath }
    : { name: "", about: "", secret: "", swapSecret: true, header: headerPresets[0].template, preset: "bearer", hosts: [], hostInput: "", testPath: "/" };

function draftProblems(d: Draft, keys: SiteKey[], stored?: SiteKey) {
  return {
    name: !d.name.trim() ? "Anna palvelulle nimi." : keys.some((k) => k.id !== d.id && k.name.toLowerCase() === d.name.trim().toLowerCase()) ? "Tämän niminen avain on jo." : null,
    secret: !stored && !d.secret ? "Liitä avain." : null,
    header: headerProblem(d.header),
    host: hostProblem(d.hostInput, keys, d.id),
    hosts: d.hosts.length ? null : "Lisää vähintään yksi osoite.",
  };
}
const canSave = (p: ReturnType<typeof draftProblems>) => !p.name && !p.secret && !p.header && !p.hosts;

function KeyForm({ d, set, keys, stored, idp = "" }: { d: Draft; set: (d: Draft) => void; keys: SiteKey[]; stored?: SiteKey; idp?: string }) {
  const p = draftProblems(d, keys, stored);
  const addHost = () => {
    const h = d.hostInput.trim().toLowerCase();
    if (!h || p.host || d.hosts.includes(h)) return;
    set({ ...d, hosts: [...d.hosts, h], hostInput: "" });
  };
  return (
    <div className="sk-form">
      {!stored ? (
        <label className="sk-field">
          <strong>Nimi</strong>
          <span className="s-desc">Näkyy ihmisille ja agenttien ohjeessa.</span>
          <input id={`name${idp}`} value={d.name} placeholder="Esim. Kuvagen" onChange={(e) => set({ ...d, name: e.target.value })} />
        </label>
      ) : null}
      <label className="sk-field">
        <strong>Mihin sitä käytetään</strong>
        <span className="s-desc">Yksi lause agentille ja ihmisille. Valinnainen.</span>
        <input value={d.about} placeholder="Esim. Kuvien luonti tekstikuvauksesta." onChange={(e) => set({ ...d, about: e.target.value })} />
      </label>
      <div className="sk-field">
        <strong>Avain</strong>
        {stored && !d.swapSecret ? (
          <span className="sk-inline">
            <code>…{stored.suffix}</code>
            <span className="s-desc">Vaihdettu {stored.changed}. Avainta ei näytetä kenellekään.</span>
            <ControlButton id={`swap-secret${idp}`} size="row" variant="secondary" onPress={() => set({ ...d, swapSecret: true })}>Vaihda avain</ControlButton>
          </span>
        ) : (
          <>
            <span className="s-desc">{stored ? "Uusi avain korvaa vanhan heti tallennettaessa. Agenttien paikkamerkki ei muutu, joten käynnissä olevat työt jatkuvat." : "Lähetetään kerran ironille. Sitä ei voi lukea takaisin."}</span>
            <span className="sk-inline">
              <input type="password" autoComplete="off" value={d.secret} placeholder="Liitä avain" aria-label="Avain" onChange={(e) => set({ ...d, secret: e.target.value })} />
              {stored ? <ControlButton size="row" variant="quiet" onPress={() => set({ ...d, swapSecret: false, secret: "" })}>Pidä nykyinen</ControlButton> : null}
            </span>
          </>
        )}
      </div>
      <div className="sk-field">
        <strong>Otsake</strong>
        <span className="s-desc">Mihin otsakkeeseen iron kirjoittaa avaimen. <code>{"{avain}"}</code> on avaimen paikka.</span>
        <Segmented
          label="Otsake"
          size="row"
          options={headerPresets.map((h) => ({ id: h.id, label: h.label }))}
          value={d.preset}
          onChange={(id) => {
            const t = headerPresets.find((h) => h.id === id)!.template;
            set({ ...d, preset: id, header: t || d.header });
          }}
        />
        <input className="sk-mono" value={d.header} aria-label="Otsakkeen malli" aria-invalid={!!p.header || undefined}
          onChange={(e) => set({ ...d, header: e.target.value, preset: presetOf(e.target.value) })} />
        {p.header ? <span className="sk-err" role="alert">{p.header}</span> : null}
      </div>
      <div className="sk-field">
        <strong>Sallitut osoitteet</strong>
        <span className="s-desc">Avain lähtee vain näihin osoitteisiin HTTPS:llä, täsmälleen tällaisina. Muualle iron ei sitä lisää.</span>
        {d.hosts.length ? (
          <ul className="sk-hostlist">
            {d.hosts.map((h) => (
              <li key={h}>
                <code>{h}</code>
                <button type="button" className="sk-x" aria-label={`Poista ${h}`} onClick={() => set({ ...d, hosts: d.hosts.filter((x) => x !== h) })}><Icon name="cross" /></button>
              </li>
            ))}
          </ul>
        ) : <span className="sk-err">{p.hosts}</span>}
        <form className="sk-inline" onSubmit={(e) => { e.preventDefault(); addHost(); }}>
          <input id={`host-input${idp}`} className="sk-mono" value={d.hostInput} placeholder="api.palvelu.example" aria-label="Uusi osoite" aria-invalid={!!p.host || undefined}
            onChange={(e) => set({ ...d, hostInput: e.target.value })} />
          <ControlButton size="row" variant="secondary" type="submit" isDisabled={!d.hostInput.trim() || !!p.host}>Lisää</ControlButton>
        </form>
        {p.host ? <span className="sk-err" role="alert">{p.host}</span> : null}
      </div>
      <div className="sk-field">
        <strong>Agentin paikkamerkki</strong>
        <span className="s-desc">Agentti käyttää tätä avaimen paikalla; iron vaihtaa sen oikeaan avaimeen matkalla. Jokaisella ihmisellä on oma, jotta käyttö kirjautuu hänelle.</span>
        <code className="sk-ph">{d.name.trim() ? placeholder(d) : "habitat-…"}-<em>henkilö</em></code>
      </div>
    </div>
  );
}

function TestRow({ d, stored, t, busy, onRun, id = "test", set }: { d: Draft; stored?: SiteKey; t?: TestResult; busy: boolean; onRun: () => void; id?: string; set: (d: Draft) => void }) {
  return (
    <div className="sk-field sk-testbox">
      <strong>Testipyyntö</strong>
      <span className="s-desc">Pyyntö kulkee ironin kautta samoin kuin agentin pyyntö. Valitse polku, joka ei maksa mitään, esim. tilin tiedot.</span>
      <span className="sk-inline">
        <code className="sk-get">GET https://{d.hosts[0] ?? "…"}</code>
        <input className="sk-mono sk-path" value={d.testPath} aria-label="Testin polku" onChange={(e) => set({ ...d, testPath: e.target.value })} />
        <ControlButton id={id} size="row" variant="secondary" isDisabled={busy || !d.hosts.length} onPress={onRun}>Kokeile</ControlButton>
      </span>
      <TestLine t={t} busy={busy} />
    </div>
  );
}

/* ---------- Caps ---------- */

function DefaultCap({ k, store, id }: { k: SiteKey; store: Store; id: string }) {
  return (
    <SectionRow label="Oletusraja henkilöä kohden" description="Pyyntöjä vuorokaudessa; uusiutuu keskiyöllä. Koskee kaikkia, joilla ei ole omaa rajaa.">
      <span className="sk-capctl">
        <Segmented label="Raja" size="row" value={k.cap === null ? "none" : "cap"}
          options={[{ id: "none", label: "Ei rajaa" }, { id: "cap", label: "Raja" }]}
          onChange={(v) => store.setCap(k.id, v === "none" ? null : 50)} />
        {k.cap !== null ? <NumberStepper label={`${k.name}: oletusraja`} testId={id} value={k.cap} min={0} max={10000} step={10} unit="/ vrk" onChange={(n) => store.setCap(k.id, n)} /> : null}
      </span>
    </SectionRow>
  );
}

function PersonCap({ k, p, store, idp = "cap" }: { k: SiteKey; p: PersonId; store: Store; idp?: string }) {
  const own = p in k.own;
  const c = capOf(k, p);
  const name = people.find((x) => x.id === p)!.name;
  return (
    <span className="sk-personcap">
      <LimitReset own={own} label={`Palauta oletukseen (${capText(k.cap)})`} name={`${name}: palauta oletusraja`} testId={`${idp}-${p}-reset`}
        onPress={() => store.setOwn(k.id, p, undefined)}>
        {c === null ? (
          <ControlButton size="row" variant="quiet" id={`${idp}-${p}-set`} onPress={() => store.setOwn(k.id, p, 50)}>Ei rajaa · Aseta</ControlButton>
        ) : (
          <NumberStepper label={`${name}: raja`} testId={`${idp}-${p}`} value={c} min={0} max={10000} step={10} unit="/ vrk" onChange={(n) => store.setOwn(k.id, p, n)} />
        )}
      </LimitReset>
    </span>
  );
}

function UseCell({ k, p, period = "today" }: { k: SiteKey; p: PersonId; period?: Period }) {
  const u = useOf(k, p);
  const c = capOf(k, p);
  if (period !== "today" || c === null || c === 0) return <span className="sk-num">{fmt(u[period])}</span>;
  return <UsageFigure used={u.today} limit={c} text={`${fmt(u.today)} / ${fmt(c)}`} />;
}

/* ---------- Removal ---------- */

function RemoveDialog({ k, open, onCancel, onConfirm }: { k?: SiteKey; open: boolean; onCancel: () => void; onConfirm: () => void }) {
  const users = k ? people.filter((p) => useOf(k, p.id).week > 0).map((p) => p.name) : [];
  return (
    <ModalOverlay className="ah-overlay" isOpen={open} isDismissable onOpenChange={(o) => { if (!o) onCancel(); }}>
      <Modal className="ah-modal">
        <Dialog className="ah-dialog" aria-label={`Poistetaanko ${k?.name}?`}>
          <Heading slot="title">Poistetaanko {k?.name}?</Heading>
          <p>Iron lakkaa lisäämästä avainta heti. Agenttien paikkamerkit lakkaavat toimimasta, ja agentin seuraava pyyntö palveluun epäonnistuu.</p>
          <p>{users.length ? `Viimeisen 7 päivän aikana käyttäneet: ${users.join(", ")}.` : "Kukaan ei ole käyttänyt avainta viimeisen 7 päivän aikana."}</p>
          <p className="s-desc">Avain poistetaan vain Habitatista. Peru se myös palvelussa, jos sitä ei enää tarvita.</p>
          <div className="ah-dialog-actions">
            <ControlButton id="remove-cancel" size="row" onPress={onCancel}>Peru</ControlButton>
            <ControlButton id="remove-confirm" size="row" variant="danger-subtle" onPress={onConfirm}>Poista avain</ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/* ---------- Settings frame ---------- */

const nav: { id: string; label: string; icon: IconName; admin?: boolean }[] = [
  { id: "tili", label: "Tili", icon: "user" },
  { id: "tekoaly", label: "Tekoäly", icon: "agent" },
  { id: "kaytto", label: "Käyttö", icon: "gauge" },
  { id: "tiedot", label: "Tiedot agenteille", icon: "plug" },
  { id: "palvelin", label: "Palvelin", icon: "server", admin: true },
  { id: "palvelinintegraatiot", label: "Palvelinintegraatiot", icon: "plug", admin: true },
  { id: "aiavain", label: "AI-avain", icon: "key", admin: true },
  { id: "palveluavaimet", label: "Palveluavaimet", icon: "globe", admin: true },
  { id: "kayttajat", label: "Käyttäjät ja pääsy", icon: "users", admin: true },
];

function SettingsFrame({ current, admin, children }: { current: string; admin: boolean; children: ReactNode }) {
  const item = (s: (typeof nav)[number]) => (
    <span className="s-nav-i" key={s.id} aria-current={s.id === current ? "page" : undefined}><Icon name={s.icon} />{s.label}</span>
  );
  return (
    <div className="sk-settings">
      <section className="ah-account-settings s-page detail">
        <nav className="s-nav" aria-label="Asetusten osiot">
          <h1>Asetukset</h1>
          {nav.filter((s) => !s.admin).map(item)}
          {admin ? <><span className="s-nav-h">Palvelimen ylläpito</span>{nav.filter((s) => s.admin).map(item)}</> : null}
        </nav>
        <div className="s-main">{children}</div>
      </section>
    </div>
  );
}

const lead = "Avaimet maksullisiin palveluihin, joita agentit käyttävät tavallisilla HTTPS-pyynnöillä. Avain on vain ironilla: agentti saa paikkamerkin, ja iron lisää oikean avaimen vain sallittuihin osoitteisiin. Käyttö lasketaan pyyntöinä henkilöittäin.";

/* ---------- Direction 1: Avainlista ---------- */

function KeyList({ store }: { store: Store }) {
  const [page, setPage] = useState<string | null>(null);
  if (page) return <KeyDetail key={page} store={store} id={page === "new" ? undefined : page} back={() => setPage(null)} opened={setPage} />;
  return (
    <SettingsFrame current="palveluavaimet" admin>
      <h2>Palveluavaimet</h2>
      <div className="s-stack">
        <SectionLead>{lead}</SectionLead>
        <SectionSubhead aside={<ControlButton id="add" size="row" variant="secondary" onPress={() => setPage("new")}><Icon name="plus" /> Lisää avain</ControlButton>}>
          {store.keys.length} avainta
        </SectionSubhead>
        <PeopleList columns={["Palvelu", "Tänään", "Tila"]} actions>
          {store.keys.map((k) => (
            <PeopleRow key={k.id} mark={<Mark k={k} />} name={k.name} detail={<Hosts hosts={k.hosts} />}
              cells={[<span className="sk-num">{fmt(total(k, "today"))} pyyntöä</span>, <Status k={k} />]}
              end={<ControlButton id={`open-${k.id}`} size="row" variant="secondary" onPress={() => setPage(k.id)}>Avaa</ControlButton>} />
          ))}
        </PeopleList>
      </div>
    </SettingsFrame>
  );
}

function KeyDetail({ store, id, back, opened }: { store: Store; id?: string; back: () => void; opened: (id: string) => void }) {
  const k = store.keys.find((x) => x.id === id);
  const [tab, setTab] = useState<"settings" | "use">("settings");
  const [editing, setEditing] = useState(!k);
  const [d, setD] = useState<Draft>(draftOf(k));
  const [draftTest, setDraftTest] = useState<TestResult>();
  const [removing, setRemoving] = useState(false);
  const tester = useTester((t) => { if (editing || !k) setDraftTest(t); else store.setTest(k.id, t); });
  const runIt = () => tester.run({ ...d, hasStored: !!k, id: k?.id });
  const ok = canSave(draftProblems(d, store.keys, k));
  const save = () => {
    const nid = k?.id ?? placeholder(d).replace("habitat-", "");
    store.save({
      ...(k ?? { use: {}, own: {}, cap: 50, tone: 1, suffix: "", changed: "" }),
      id: nid, name: d.name.trim(), about: d.about, header: d.header, hosts: d.hosts, testPath: d.testPath,
      suffix: d.secret ? d.secret.slice(-4) : k!.suffix, changed: d.secret ? "17.12.2026" : k!.changed,
      lastTest: draftTest ?? k?.lastTest,
    } as SiteKey);
    setEditing(false);
    setDraftTest(undefined);
    if (!k) opened(nid);
  };
  return (
    <SettingsFrame current="palveluavaimet" admin>
      <button type="button" id="back" className="sk-link sk-back" onClick={back}>← Palveluavaimet</button>
      <h2 className="sk-title">{k ? <><Mark k={k} /> {k.name}</> : "Uusi palveluavain"}</h2>
      <div className="s-stack">
        {k ? (
          <Segmented label="Näkymä" size="row" value={tab} onChange={(t) => setTab(t)}
            options={[{ id: "settings", label: "Asetukset" }, { id: "use", label: "Käyttö ja rajat" }]} />
        ) : <SectionLead>Avaimen lisääminen ei vielä anna sitä kenellekään käyttöön ennen tallennusta. Kokeile testipyynnöllä, että palvelu hyväksyy avaimen tässä otsakkeessa.</SectionLead>}
        {tab === "settings" ? (
          <>
            {editing ? (
              <Surface className="s-card sk-card">
                <KeyForm d={d} set={setD} keys={store.keys} stored={k} />
                <TestRow d={d} stored={k} t={draftTest} busy={tester.busy} onRun={runIt} set={setD} />
                <div className="sk-actions">
                  <ControlButton id="save" size="row" variant="primary" isDisabled={!ok} onPress={save}>{k ? "Tallenna" : "Lisää avain"}</ControlButton>
                  <ControlButton id="cancel" size="row" variant="quiet" onPress={() => { if (!k) back(); else { setEditing(false); setD(draftOf(k)); setDraftTest(undefined); } }}>Peru</ControlButton>
                </div>
              </Surface>
            ) : k ? (
              <>
                <SectionCard>
                  <SectionRow label="Avain" description={`Vaihdettu ${k.changed}. Avainta ei näytetä.`}><code>…{k.suffix}</code></SectionRow>
                  <SectionRow label="Otsake"><code className="sk-wrap">{k.header}</code></SectionRow>
                  <SectionRow label="Sallitut osoitteet" description="Avain lähtee vain näihin."><Hosts hosts={k.hosts} /></SectionRow>
                  <SectionRow label="Agentin paikkamerkki" description="Henkilökohtainen; iron vaihtaa sen avaimeen."><code>{placeholder(k)}-<em>henkilö</em></code></SectionRow>
                  <div className="s-row sk-rowtest">
                    <div className="s-lbl"><strong>Testipyyntö</strong><span className="s-desc"><code>GET https://{k.hosts[0]}{k.testPath}</code></span><TestLine t={k.lastTest} busy={tester.busy} /></div>
                    <div className="s-val"><ControlButton id="test" size="row" variant="secondary" isDisabled={tester.busy} onPress={runIt}>Kokeile</ControlButton></div>
                  </div>
                </SectionCard>
                {k.lastTest && !k.lastTest.ok ? (
                  <Callout tone="danger" title="Avain ei toimi">Agenttien pyynnöt palveluun {k.name} epäonnistuvat, kunnes avain vaihdetaan. Ihmiset näkevät tämän Käyttö-sivullaan.</Callout>
                ) : null}
                <div className="sk-actions">
                  <ControlButton id="edit" size="row" variant="secondary" onPress={() => setEditing(true)}><Icon name="pencil" /> Muokkaa tai vaihda avain</ControlButton>
                  <ControlButton id="remove" size="row" variant="danger-subtle" onPress={() => setRemoving(true)}>Poista avain</ControlButton>
                </div>
              </>
            ) : null}
          </>
        ) : k ? (
          <>
            <SectionCard><DefaultCap k={k} store={store} id="dcap" /></SectionCard>
            <SectionSubhead>Ihmiset</SectionSubhead>
            <PeopleList columns={["Henkilö", "Tänään", "7 pv", "Raja"]}>
              {people.map((p) => (
                <PeopleRow key={p.id} data-full={atCap(k, p.id) ? "" : undefined} name={p.name} detail={atCap(k, p.id) ? <span className="sk-full">Raja täynnä</span> : capOf(k, p.id) === 0 ? <span className="s-desc">Ei käytössä</span> : undefined}
                  cells={[<UseCell k={k} p={p.id} />, <span className="sk-num">{fmt(useOf(k, p.id).week)}</span>, <PersonCap k={k} p={p.id} store={store} />]} />
              ))}
            </PeopleList>
            <p className="s-desc">Raja 0 ottaa palvelun pois henkilöltä. Luvut ovat pyyntöjä, joihin iron lisäsi avaimen; palvelun laskutusta Habitat ei näe.</p>
          </>
        ) : null}
      </div>
      <RemoveDialog k={k} open={removing} onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); if (k) store.remove(k.id); back(); }} />
    </SettingsFrame>
  );
}

/* ---------- Direction 2: Käyttö edellä ---------- */

function UseFirst({ store }: { store: Store }) {
  const [period, setPeriod] = useState<Period>("today");
  const [cell, setCell] = useState<{ p: PersonId; k: string } | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null);
  const keys = store.keys;
  const ck = cell && keys.find((k) => k.id === cell.k);
  return (
    <SettingsFrame current="palveluavaimet" admin>
      <h2>Palveluavaimet</h2>
      <div className="s-stack">
        <SectionLead>{lead}</SectionLead>
        <SectionSubhead aside={<ControlButton id="add" size="row" variant="secondary" onPress={() => setDrawer("new")}><Icon name="plus" /> Lisää avain</ControlButton>}>Käyttö</SectionSubhead>
        <Segmented label="Jakso" size="row" value={period} onChange={setPeriod}
          options={(["today", "week", "month"] as Period[]).map((p) => ({ id: p, label: periodName[p] }))} />
        <div className="sk-matrix" style={{ "--sk-cols": keys.length } as CSSProperties} role="table" aria-label="Käyttö henkilöittäin ja avaimittain">
          <div className="sk-mrow sk-mhead" role="row">
            <span role="columnheader">Henkilö</span>
            {keys.map((k) => (
              <span role="columnheader" key={k.id}>
                <button type="button" id={`col-${k.id}`} className="sk-colbtn" onClick={() => setDrawer(k.id)}>
                  <Mark k={k} small /> <span>{k.name}</span>{k.lastTest && !k.lastTest.ok ? <Icon name="warning" /> : null}
                </button>
                <span className="sk-colcap">{capText(k.cap)}</span>
              </span>
            ))}
          </div>
          {people.map((p) => (
            <div className="sk-mrow" role="row" key={p.id}>
              <span role="rowheader" className="sk-who">{p.name}</span>
              {keys.map((k) => {
                const c = capOf(k, p.id);
                const u = useOf(k, p.id)[period];
                return (
                  <span role="cell" key={k.id}>
                    <button type="button" id={`cell-${p.id}-${k.id}`} className="sk-cell" aria-pressed={cell?.p === p.id && cell.k === k.id}
                      data-full={atCap(k, p.id) || undefined} data-off={c === 0 || undefined} data-own={p.id in k.own || undefined}
                      aria-label={`${p.name}, ${k.name}: ${u} pyyntöä, raja ${capText(c)}`}
                      onClick={() => setCell(cell?.p === p.id && cell.k === k.id ? null : { p: p.id, k: k.id })}>
                      <span className="sk-cellname" aria-hidden="true">{k.name}</span>
                      <span className="sk-cellnum">{c === 0 ? "–" : fmt(u)}{period === "today" && c ? <small> / {fmt(c)}</small> : null}</span>
                      {period === "today" && c ? <span className="s-bar"><span style={{ width: `${Math.min(100, (100 * u) / c)}%` }} /></span> : null}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
          <div className="sk-mrow sk-mfoot" role="row">
            <span role="rowheader">Yhteensä</span>
            {keys.map((k) => <span role="cell" key={k.id} className="sk-num"><span className="sk-cellname" aria-hidden="true">{k.name}</span>{fmt(total(k, period))}</span>)}
          </div>
        </div>
        {ck && cell ? (
          <Surface className="s-card sk-cellpop">
            <div className="sk-cellpop-head">
              <strong>{people.find((x) => x.id === cell.p)!.name} · {ck.name}</strong>
              <span className="s-desc">Tänään {fmt(useOf(ck, cell.p).today)} · 7 pv {fmt(useOf(ck, cell.p).week)} · 30 pv {fmt(useOf(ck, cell.p).month)}</span>
            </div>
            <span className="sk-capctl">
              {capOf(ck, cell.p) === null ? (
                <ControlButton size="row" variant="secondary" onPress={() => store.setOwn(ck.id, cell.p, 50)}>Aseta raja</ControlButton>
              ) : (
                <NumberStepper label="Raja" testId="cellcap" value={capOf(ck, cell.p)!} min={0} max={10000} step={10} unit="/ vrk" onChange={(n) => store.setOwn(ck.id, cell.p, n)} />
              )}
              {cell.p in ck.own ? <ControlButton size="row" variant="quiet" onPress={() => store.setOwn(ck.id, cell.p, undefined)}><Icon name="restore" /> Oletukseen ({capText(ck.cap)})</ControlButton> : <span className="s-desc">Oletusraja</span>}
              <ControlButton id="cell-done" size="row" variant="secondary" onPress={() => setCell(null)}>Valmis</ControlButton>
            </span>
          </Surface>
        ) : (
          <p className="s-desc">Valitse solu muuttaaksesi henkilön rajaa; sarakkeen otsikko avaa avaimen asetukset. Raja 0 ottaa palvelun pois henkilöltä.</p>
        )}
      </div>
      {drawer ? <KeyDrawer key={drawer} store={store} id={drawer === "new" ? undefined : drawer} close={() => setDrawer(null)} /> : null}
    </SettingsFrame>
  );
}

function KeyDrawer({ store, id, close }: { store: Store; id?: string; close: () => void }) {
  const k = store.keys.find((x) => x.id === id);
  const [d, setD] = useState<Draft>(draftOf(k));
  const [t, setT] = useState<TestResult | undefined>(k?.lastTest);
  const [removing, setRemoving] = useState(false);
  const tester = useTester(setT);
  const ok = canSave(draftProblems(d, store.keys, k));
  const save = () => {
    store.save({
      ...(k ?? { use: {}, own: {}, cap: 50, tone: 1 }),
      id: k?.id ?? placeholder(d).replace("habitat-", ""), name: d.name.trim(), about: d.about, header: d.header, hosts: d.hosts, testPath: d.testPath,
      suffix: d.secret ? d.secret.slice(-4) : k!.suffix, changed: d.secret ? "17.12.2026" : k!.changed, lastTest: t,
    } as SiteKey);
    close();
  };
  return (
    <>
      <div className="sk-scrim" onClick={close} />
      <aside className="sk-drawer" aria-label={k ? k.name : "Uusi palveluavain"}>
        <header className="sk-drawer-head">
          <h3 className="sk-drawer-title">{k ? <><Mark k={k} small /> {k.name}</> : "Uusi palveluavain"}</h3>
          <ControlButton id="drawer-close" size="row" variant="quiet" aria-label="Sulje" onPress={close}><Icon name="cross" /></ControlButton>
        </header>
        <div className="sk-drawer-body">
          <KeyForm d={d} set={setD} keys={store.keys} stored={k} />
          <TestRow d={d} stored={k} t={t} busy={tester.busy} onRun={() => tester.run({ ...d, hasStored: !!k, id: k?.id })} set={setD} />
          {k ? <SectionCard><DefaultCap k={k} store={store} id="dcap" /></SectionCard> : null}
        </div>
        <footer className="sk-drawer-foot">
          <ControlButton id="save" size="row" variant="primary" isDisabled={!ok} onPress={save}>{k ? "Tallenna" : "Lisää avain"}</ControlButton>
          <ControlButton size="row" variant="quiet" onPress={close}>Peru</ControlButton>
          {k ? <ControlButton id="remove" size="row" variant="danger-subtle" onPress={() => setRemoving(true)}>Poista</ControlButton> : null}
        </footer>
      </aside>
      <RemoveDialog k={k} open={removing} onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); if (k) store.remove(k.id); close(); }} />
    </>
  );
}

/* ---------- Direction 3: Kaikki auki ---------- */

function AllOpen({ store }: { store: Store }) {
  const [adding, setAdding] = useState(false);
  return (
    <SettingsFrame current="palveluavaimet" admin>
      <h2>Palveluavaimet</h2>
      <div className="s-stack">
        <SectionLead>{lead}</SectionLead>
        {adding ? <OpenCard store={store} done={() => setAdding(false)} /> : (
          <div><ControlButton id="add" size="row" variant="secondary" onPress={() => setAdding(true)}><Icon name="plus" /> Lisää avain</ControlButton></div>
        )}
        {store.keys.map((k) => <OpenCard key={k.id} k={k} store={store} />)}
      </div>
    </SettingsFrame>
  );
}

function OpenCard({ k, store, done }: { k?: SiteKey; store: Store; done?: () => void }) {
  const idp = k ? `-${k.id}` : "-new";
  const [editing, setEditing] = useState(!k);
  const [d, setD] = useState<Draft>(draftOf(k));
  const [draftTest, setDraftTest] = useState<TestResult>();
  const [removing, setRemoving] = useState(false);
  const tester = useTester((t) => { if (editing || !k) setDraftTest(t); else store.setTest(k.id, t); });
  // Saving waits for a test that passed with exactly this draft.
  const tested = draftTest?.ok;
  const ok = canSave(draftProblems(d, store.keys, k)) && (!!tested || (!!k && !d.secret && d.header === k.header && d.hosts.join() === k.hosts.join()));
  const setDraft = (n: Draft) => { setD(n); if (n.secret !== d.secret || n.header !== d.header || n.hosts.join() !== d.hosts.join()) setDraftTest(undefined); };
  const cancel = () => { if (!k) done?.(); else { setEditing(false); setD(draftOf(k)); setDraftTest(undefined); } };
  const save = () => {
    store.save({
      ...(k ?? { use: {}, own: {}, cap: 50, tone: 1 }),
      id: k?.id ?? placeholder(d).replace("habitat-", ""), name: d.name.trim(), about: d.about, header: d.header, hosts: d.hosts, testPath: d.testPath,
      suffix: d.secret ? d.secret.slice(-4) : k!.suffix, changed: d.secret ? "17.12.2026" : k!.changed, lastTest: draftTest ?? k?.lastTest,
    } as SiteKey);
    setEditing(false);
    done?.();
  };
  const users = k ? people.filter((p) => useOf(k, p.id).month > 0 || p.id in k.own) : [];
  return (
    <Surface className="s-card sk-open" data-editing={editing || undefined} id={`card${idp}`}>
      <header className="sk-open-head">
        {k ? <Mark k={k} /> : <span className="sk-newmark"><Icon name="plus" /></span>}
        <span className="sk-open-name">
          <strong>{k ? k.name : "Uusi palveluavain"}</strong>
          <span className="s-desc">{k ? k.about : "Tallennus avautuu, kun testipyyntö onnistuu."}</span>
        </span>
        {k ? <Status k={k} /> : null}
      </header>
      {editing ? (
        <div className="sk-open-body">
          <KeyForm d={d} set={setDraft} keys={store.keys} stored={k} idp={idp} />
          <TestRow d={d} stored={k} t={draftTest} busy={tester.busy} id={`test${idp}`} set={setDraft} onRun={() => tester.run({ ...d, hasStored: !!k, id: k?.id })} />
          <div className="sk-actions">
            <ControlButton id={`save${idp}`} size="row" variant="primary" isDisabled={!ok} onPress={save}>{k ? "Tallenna" : "Lisää avain"}</ControlButton>
            <ControlButton id={`cancel${idp}`} size="row" variant="quiet" onPress={cancel}>Peru</ControlButton>
            {!ok && canSave(draftProblems(d, store.keys, k)) ? <span className="s-desc">Kokeile ensin: tallennus vaatii onnistuneen testipyynnön.</span> : null}
          </div>
        </div>
      ) : k ? (
        <>
          <dl className="sk-facts">
            <div><dt>Avain</dt><dd><code>…{k.suffix}</code> <span className="s-desc">vaihdettu {k.changed}</span></dd></div>
            <div><dt>Otsake</dt><dd><code className="sk-wrap">{k.header}</code></dd></div>
            <div><dt>Osoitteet</dt><dd><Hosts hosts={k.hosts} /></dd></div>
            <div><dt>Paikkamerkki</dt><dd><code>{placeholder(k)}-<em>henkilö</em></code></dd></div>
          </dl>
          <div className="sk-open-test">
            <span className="s-desc"><code>GET https://{k.hosts[0]}{k.testPath}</code></span>
            <TestLine t={k.lastTest} busy={tester.busy} />
            <span className="sk-actions">
              <ControlButton id={`test${idp}`} size="row" variant="secondary" isDisabled={tester.busy} onPress={() => tester.run({ ...d, hasStored: true, id: k.id })}>Kokeile</ControlButton>
              <ControlButton id={`edit${idp}`} size="row" variant="secondary" onPress={() => setEditing(true)}><Icon name="pencil" /> Muokkaa</ControlButton>
              <ControlButton id={`remove${idp}`} size="row" variant="danger-subtle" onPress={() => setRemoving(true)}>Poista</ControlButton>
            </span>
          </div>
          <div className="sk-open-use">
            <div className="sk-open-usehead">
              <strong>Käyttö ja rajat</strong>
              <span className="s-desc">Tänään {fmt(total(k, "today"))} · 7 pv {fmt(total(k, "week"))} · 30 pv {fmt(total(k, "month"))} pyyntöä</span>
            </div>
            <SectionCard><DefaultCap k={k} store={store} id={`kcap-${k.id}`} /></SectionCard>
            {users.length ? (
              <PeopleList columns={["Henkilö", "Tänään", "30 pv", "Raja"]}>
                {users.map((p) => (
                  <PeopleRow key={p.id} data-full={atCap(k, p.id) ? "" : undefined} name={p.name} detail={atCap(k, p.id) ? <span className="sk-full">Raja täynnä</span> : undefined}
                    cells={[<UseCell k={k} p={p.id} />, <span className="sk-num">{fmt(useOf(k, p.id).month)}</span>, <PersonCap k={k} p={p.id} store={store} idp={`cap${idp}`} />]} />
                ))}
              </PeopleList>
            ) : <p className="s-desc">Kukaan ei ole vielä käyttänyt.</p>}
          </div>
        </>
      ) : null}
      <RemoveDialog k={k} open={removing} onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); if (k) store.remove(k.id); }} />
    </Surface>
  );
}

/* ---------- The person's own view (shared) ---------- */

function PersonUsage({ store }: { store: Store }) {
  const mine = store.keys.filter((k) => capOf(k, ME) !== 0);
  const hidden = store.keys.length - mine.length;
  return (
    <SettingsFrame current="kaytto" admin={false}>
      <h2>Käyttö</h2>
      <div className="s-stack">
        <SectionLead>Paljonko kustakin tilauksesta ja avaimesta on käytetty, milloin rajat uusiutuvat ja mistä luvut tulevat.</SectionLead>
        <h3 className="s-h3">Palvelimen palvelut</h3>
        <p className="s-desc">Ylläpitäjä {ADMIN} on antanut agenteille nämä palvelut. Agenttisi kutsuu niitä tavalliseen tapaan; avain lisätään matkalla, joten et tarvitse sitä etkä näe sitä. Raja on pyyntöjä vuorokaudessa ja uusiutuu keskiyöllä.</p>
        <div className="sk-mine">
          {mine.map((k) => {
            const c = capOf(k, ME);
            const u = useOf(k, ME);
            const full = atCap(k, ME);
            const broken = k.lastTest && !k.lastTest.ok;
            return (
              <Surface key={k.id} className="s-card sk-minecard" data-full={full || undefined} id={`mine-${k.id}`}>
                <header className="sk-open-head">
                  <Mark k={k} />
                  <span className="sk-open-name"><strong>{k.name}</strong><span className="s-desc">{k.about}</span></span>
                </header>
                <div className="sk-minefig">
                  {c === null ? <span><span className="sk-big">{fmt(u.today)}</span> pyyntöä tänään · ei rajaa</span> : <UsageFigure used={u.today} limit={c} text={`Tänään ${fmt(u.today)} / ${fmt(c)}`} />}
                  <span className="s-desc">7 pv {fmt(u.week)} · 30 pv {fmt(u.month)}</span>
                </div>
                {full ? (
                  <Callout tone="warning" title="Päivän raja täynnä">Agenttisi saa palvelulta vastauksen <code>429</code>, kunnes raja uusiutuu tänä yönä klo 00.00. Rajasta päättää {ADMIN}.</Callout>
                ) : broken ? (
                  <Callout tone="danger" title="Avain ei toimi">Palvelu ei hyväksynyt avainta. Agentin pyynnöt epäonnistuvat, kunnes ylläpitäjä vaihtaa sen.</Callout>
                ) : null}
                <details className="sk-how">
                  <summary>Miten agentti käyttää tätä</summary>
                  <p>Osoitteet: <Hosts hosts={k.hosts} /></p>
                  <p>Paikkamerkki avaimen paikalla: <code>{placeholder(k)}-mikko</code>. Se toimii vain näissä osoitteissa ja vain sinun agenteillasi. Sama tieto on agentin ympäristöohjeessa.</p>
                </details>
              </Surface>
            );
          })}
        </div>
        {hidden ? <p className="s-desc">{hidden === 1 ? "Yksi palvelu" : `${hidden} palvelua`} ei ole käytössäsi.</p> : null}
      </div>
    </SettingsFrame>
  );
}

/* ---------- The conversation where the cap is met (shared) ---------- */

function Chat({ store, toUsage }: { store: Store; toUsage: () => void }) {
  const [draft, setDraft] = useState("");
  const user = (id: string, text: string, time: string) => ({
    id, kind: "user", content: <UserMessage time={time} sourceText={text} onCopy={() => {}}>{text}</UserMessage>,
  });
  const kuva = store.keys.find((k) => k.id === "kuvagen");
  const cap = kuva ? capOf(kuva, ME) : 50;
  // The conversation follows the cap as set now: raising it clears the notice.
  const full = !!kuva && atCap(kuva, ME);
  const items = [
    user("u1", "Tee joulukampanjan laskeutumissivulle kolme kansikuvavaihtoehtoa Kuvagenilla. Talvinen, rauhallinen, ei tekstiä kuvaan.", "14.02"),
    { id: "a1", kind: "assistant", content: (
      <AssistantMessage time="14.06" streamState="complete" onCopy={() => {}}>
        {full ? (
          <>
            <p>Tein kaksi kuvaa: <code>kansikuva-1.png</code> (lumipeitteinen rantamaisema) ja <code>kansikuva-2.png</code> (ikkunalauta ja kynttilä). Kolmas pyyntö palasi Kuvagenilta vastauksella <code>429</code>: päivän raja ({cap} pyyntöä) on täynnä.</p>
            <p>Voin tehdä kolmannen vaihtoehdon huomenna, kun raja uusiutuu, tai voit pyytää ylläpitäjältä suurempaa rajaa.</p>
          </>
        ) : (
          <p>Tein kolme kuvaa: <code>kansikuva-1.png</code>, <code>kansikuva-2.png</code> ja <code>kansikuva-3.png</code>. Ne ovat kansiossa <code>kuvat/joulu/</code>.</p>
        )}
      </AssistantMessage>
    ) },
    ...(full ? [{ id: "n1", kind: "notice", content: (
      <div className="sk-notice">
        <ServiceFailureRow data-testid="site-cap" status="info" message={`Kuvagen: päivän raja täynnä (${cap} pyyntöä)`}
          detail={`Uusiutuu tänä yönä klo 00.00. Rajasta päättää ${ADMIN}.`}
          action={<ControlButton id="to-usage" size="row" variant="secondary" onPress={toUsage}>Näytä käyttö</ControlButton>} />
      </div>
    ) }] : []),
  ];
  const hint = full ? (
    <p className="sk-hint" role="status"><span>Kuvagen: päivän raja täynnä, uusiutuu 00.00.</span><button type="button" className="sk-link" onClick={toUsage}>Käyttö ›</button></p>
  ) : null;
  return (
    <div className="sk-chat">
      <ConversationFrame>
        <AgentHeader title="Joulukampanjan kansikuvat" workspaceLabel="kotisivu" workspaceHref="/" activityLabel="Odottaa" controlLabel=""
          detailsExpanded={false} onToggleDetails={() => {}} detailsFacts={[{ label: "Työtila", value: "kotisivu" }]} />
        <ConversationStream>
          <ConversationTimeline state="ready" items={items as never} onJumpToLatest={() => {}} />
        </ConversationStream>
        <div className="ah-composer-stack">
          <div className="ah-composer-hold">
            <Composer value={draft} onChange={setDraft} beforeField={hint} activity="idle" selectedWorkingMode="steer" onModeChange={() => {}}
              onSteer={() => setDraft("")} onFollowUp={() => setDraft("")} onSendNow={() => setDraft("")} />
          </div>
        </div>
      </ConversationFrame>
    </div>
  );
}

/* ---------- The page ---------- */

function App({ v }: { v: number }) {
  const [full, setFull] = useState(true);
  const store = useStore(full);
  const [view, setView] = useState<"admin" | "person" | "chat">("admin");
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };
  return (
    <MemoryRouter>
      <div className="sk-frame" data-view={view}>
        <div className="lab" role="toolbar" aria-label="Kierroksen tila">
          <span className="lab-group">
            <span className="lab-l">Näkymä</span>
            <button id="as-admin" type="button" aria-pressed={view === "admin"} onClick={() => setView("admin")}>Ylläpitäjä</button>
            <button id="as-person" type="button" aria-pressed={view === "person"} onClick={() => setView("person")}>Mikon käyttö</button>
            <button id="as-chat" type="button" aria-pressed={view === "chat"} onClick={() => setView("chat")}>Keskustelu</button>
          </span>
          <span className="lab-group">
            <button id="capfull" type="button" aria-pressed={full} onClick={() => setFull(!full)}>Mikon Kuvagen-raja täynnä</button>
          </span>
          <span className="lab-group">
            <span className="lab-l">Teema</span>
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
              <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
            ))}
          </span>
        </div>
        {view === "chat" ? <Chat store={store} toUsage={() => setView("person")} />
          : view === "person" ? <PersonUsage store={store} />
          : v === 0 ? <KeyList store={store} />
          : v === 1 ? <UseFirst store={store} />
          : <AllOpen store={store} />}
      </div>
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
