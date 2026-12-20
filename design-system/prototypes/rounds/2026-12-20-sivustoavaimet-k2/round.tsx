import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
  SectionCard, SectionLead, SectionRow, SectionSubhead, PeopleList, PeopleRow, UsageFigure,
} from "../../../../web/src/components/ServerSection";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { NumberStepper } from "../../../../web/src/components/NumberStepper";
import { Callout } from "../../../../web/src/components/Callout";
import { Surface } from "../../../../web/src/components/Surface";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { ServiceFailureRow } from "../../../../web/src/components/ServiceFailureRow";
import { StatusBell, type StatusItem } from "../../../../web/src/components/StatusBell";
import { AgentHeader } from "../../../../web/src/components/Navigation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ConversationTimeline, Composer, AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  people, personName, ME, ADMIN, initialKeys, capOf, useOf, total, atCap, capText, fmt, placeholder,
  headerPresets, presetOf, hostProblem, headerProblem, runTest, refused, refusedTotal, spanName, daily, dayLabel,
  type SiteKey, type PersonId, type TestResult, type HeaderPreset, type Span,
} from "./keys";
import "./round.css";

export const title = "Sivustoavaimet 2 · Etusivu, Rajat ja Raportti";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#tab-limits", "[data-cell=mikko-kuvagen]", "[data-testid=edit-more]", "#edit-reset", "#edit-done", "[data-col=videopaja]", "#default-videopaja", "#edit-done", "[data-testid=segment-own]", "#tab-report", "[data-testid=segment-month]", "#clear-focus", "#fix-mikko-kuvagen", "#edit-done", "#tab-keys", "#open-videopaja", "#edit", "#test", "#cancel", "#back", "#add", "#cancel", "#as-person", "#as-chat", "#to-usage", "#as-admin"],
    ["#strip-limits", "[data-cell=mikko-kuvagen]", "#edit-off", "#edit-reset", "#edit-done", "#back", "#strip-report", "#fix-laura-kaannos", "#edit-done", "#back", "#open-kuvagen", "#to-report", "#back", "[data-testid=status-bell]", "[data-testid=bell-open-videopaja]", "#test", "#back", "#as-person", "#capfull", "#as-chat", "#as-admin"],
    ["#open-limits", "[data-col=videopaja]", "[data-cell=elina-videopaja]", "[data-testid=edit-less]", "#edit-done", "#panel-close", "#open-report", "[data-testid=segment-month]", "#report-open-videopaja", "#edit", "[data-testid=segment-bearer]", "#cancel", "#panel-close", "#add", "#cancel", "#as-person", "#as-chat", "#as-admin"],
  ],
};
const names = ["Välilehdet", "Yhteenvedot", "Rinnakkain"];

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

/** Where the administrator is. Each direction draws the same places its own way. */
type Cell = { p: PersonId | "default"; k: string };
type Place = "keys" | "key" | "limits" | "report";
type Nav = { view: Place; key?: string; focus?: string; cell?: Cell };
type Go = (n: Nav) => void;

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

const broken = (k: SiteKey) => !!k.lastTest && !k.lastTest.ok;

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

/** The width a view actually has: the limits table becomes one key at a
 * time when the columns no longer fit, on a phone and in a narrow panel. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1000);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/* ---------- The key form (round 1, unchanged) ---------- */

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

function KeyForm({ d, set, keys, stored }: { d: Draft; set: (d: Draft) => void; keys: SiteKey[]; stored?: SiteKey }) {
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
          <input id="name" value={d.name} placeholder="Esim. Kuvagen" onChange={(e) => set({ ...d, name: e.target.value })} />
        </label>
      ) : null}
      <label className="sk-field">
        <strong>Mihin sitä käytetään</strong>
        <span className="s-desc">Yksi lause agentille ja ihmisille. Näkyy henkilön Käyttö-sivulla ja agentin ympäristöohjeessa.</span>
        <input value={d.about} placeholder="Esim. Kuvien luonti tekstikuvauksesta." onChange={(e) => set({ ...d, about: e.target.value })} />
      </label>
      <div className="sk-field">
        <strong>Avain</strong>
        {stored && !d.swapSecret ? (
          <span className="sk-inline">
            <code>…{stored.suffix}</code>
            <span className="s-desc">Vaihdettu {stored.changed}. Avainta ei näytetä kenellekään.</span>
            <ControlButton id="swap-secret" size="row" variant="secondary" onPress={() => set({ ...d, swapSecret: true })}>Vaihda avain</ControlButton>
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
          <input id="host-input" className="sk-mono" value={d.hostInput} placeholder="api.palvelu.example" aria-label="Uusi osoite" aria-invalid={!!p.host || undefined}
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

function TestRow({ d, t, busy, onRun, set }: { d: Draft; t?: TestResult; busy: boolean; onRun: () => void; set: (d: Draft) => void }) {
  return (
    <div className="sk-field sk-testbox">
      <strong>Testipyyntö</strong>
      <span className="s-desc">Pyyntö kulkee ironin kautta samoin kuin agentin pyyntö. Valitse polku, joka ei maksa mitään, esim. tilin tiedot.</span>
      <span className="sk-inline">
        <code className="sk-get">GET https://{d.hosts[0] ?? "…"}</code>
        <input className="sk-mono sk-path" value={d.testPath} aria-label="Testin polku" onChange={(e) => set({ ...d, testPath: e.target.value })} />
        <ControlButton id="test" size="row" variant="secondary" isDisabled={busy || !d.hosts.length} onPress={onRun}>Kokeile</ControlButton>
      </span>
      <TestLine t={t} busy={busy} />
    </div>
  );
}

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

/* ---------- Settings frame and the administrator's bell ---------- */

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

function SettingsFrame({ current, admin, wide, children }: { current: string; admin: boolean; wide?: boolean; children: ReactNode }) {
  const item = (s: (typeof nav)[number]) => (
    <span className="s-nav-i" key={s.id} aria-current={s.id === current ? "page" : undefined}><Icon name={s.icon} />{s.label}</span>
  );
  return (
    <div className="sk-settings" data-wide={wide || undefined}>
      <section className="ah-account-settings s-page detail">
        {wide ? null : (
          <nav className="s-nav" aria-label="Asetusten osiot">
            <h1>Asetukset</h1>
            {nav.filter((s) => !s.admin).map(item)}
            {admin ? <><span className="s-nav-h">Palvelimen ylläpito</span>{nav.filter((s) => s.admin).map(item)}</> : null}
          </nav>
        )}
        <div className="s-main">{children}</div>
      </section>
    </div>
  );
}

/** A key that stops working is a server condition: it rings the administrator's
 * bell in the top bar, wherever they are, until the key works again. */
function bellItems(store: Store, go: Go): StatusItem[] {
  return store.keys.filter((k) => k.failingSince && broken(k)).map((k) => ({
    key: `site-key-${k.id}`,
    tone: "danger",
    icon: "key",
    group: "server",
    short: `${k.name} ei toimi`,
    title: `${k.name}: avain ei toimi`,
    meta: `${k.failingSince!.at} alkaen · ${k.failingSince!.failed} agentin pyyntöä palasi 401`,
    body: "Palvelu ei hyväksy avainta. Se on ehkä vanhentunut tai peruttu. Kun vaihdat avaimen, agenttien paikkamerkit toimivat taas ilman muutoksia.",
    actions: [{ label: `Avaa ${k.name}`, primary: true, testId: `bell-open-${k.id}`, onPress: () => go({ view: "key", key: k.id }) }],
  }));
}

function PageHead({ title, back, backLabel = "← Palveluavaimet", store, go, children }: { title: ReactNode; back?: () => void; backLabel?: string; store: Store; go: Go; children?: ReactNode }) {
  return (
    <header className="sk-head">
      <div className="sk-head-main">
        {back ? <button type="button" id="back" className="sk-link sk-back" onClick={back}>{backLabel}</button> : null}
        <h2 className="sk-title">{title}</h2>
      </div>
      <span className="sk-head-end">
        {children}
        <StatusBell items={bellItems(store, go)} />
      </span>
    </header>
  );
}

const lead = "Avaimet maksullisiin palveluihin, joita agentit käyttävät tavallisilla HTTPS-pyynnöillä. Avain on vain ironilla: agentti saa paikkamerkin, ja iron lisää oikean avaimen vain sallittuihin osoitteisiin. Käyttö lasketaan pyyntöinä henkilöittäin.";

/* ---------- Front page: the key list ---------- */

function FailureCallout({ store, go }: { store: Store; go: Go }) {
  const k = store.keys.find((x) => x.failingSince && broken(x));
  if (!k) return null;
  return (
    <Callout tone="danger" title={`${k.name} ei toimi ${k.failingSince!.at} alkaen`}>
      Palvelu vastaa agenttien pyyntöihin <code>401</code> ({k.failingSince!.failed} pyyntöä). Vaihda avain; ilmoitus on myös yläpalkin kellossa.{" "}
      <button type="button" id={`callout-open-${k.id}`} className="sk-link" onClick={() => go({ view: "key", key: k.id })}>Avaa {k.name}</button>
    </Callout>
  );
}

function KeyRows({ store, go }: { store: Store; go: Go }) {
  return (
    <PeopleList columns={["Palvelu", "Tänään", "Tila"]} actions>
      {store.keys.map((k) => (
        <PeopleRow key={k.id} mark={<Mark k={k} small />} name={k.name} detail={<Hosts hosts={k.hosts} />}
          cells={[<span className="sk-num">{fmt(total(k, "today"))} pyyntöä</span>, <Status k={k} />]}
          end={<ControlButton id={`open-${k.id}`} size="row" variant="secondary" onPress={() => go({ view: "key", key: k.id })}>Avaa</ControlButton>} />
      ))}
    </PeopleList>
  );
}

const addButton = (go: Go) => <ControlButton id="add" size="row" variant="secondary" onPress={() => go({ view: "key" })}><Icon name="plus" /> Lisää avain</ControlButton>;

/* ---------- Key page: settings and the test that guards saving ---------- */

function KeyPage({ store, id, go, inPanel }: { store: Store; id?: string; go: Go; inPanel?: boolean }) {
  const k = store.keys.find((x) => x.id === id);
  const [editing, setEditing] = useState(!k);
  const [d, setD] = useState<Draft>(draftOf(k));
  const [draftTest, setDraftTest] = useState<TestResult>();
  const [removing, setRemoving] = useState(false);
  const tester = useTester((t) => { if (editing || !k) setDraftTest(t); else store.setTest(k.id, t); });
  const runIt = () => tester.run({ ...d, hasStored: !!k, id: k?.id });
  // Saving waits for a passing test with exactly this key, header and hosts.
  const unchanged = !!k && !d.secret && d.header === k.header && d.hosts.join() === k.hosts.join();
  const formOk = canSave(draftProblems(d, store.keys, k));
  const ok = formOk && (unchanged || !!draftTest?.ok);
  const setDraft = (n: Draft) => { setD(n); if (n.secret !== d.secret || n.header !== d.header || n.hosts.join() !== d.hosts.join()) setDraftTest(undefined); };
  const save = () => {
    const nid = k?.id ?? placeholder(d).replace("habitat-", "");
    const t = draftTest ?? k?.lastTest;
    store.save({
      ...(k ?? { use: {}, own: {}, cap: 50, tone: 1, suffix: "", changed: "" }),
      id: nid, name: d.name.trim(), about: d.about, header: d.header, hosts: d.hosts, testPath: d.testPath,
      suffix: d.secret ? d.secret.slice(-4) : k!.suffix, changed: d.secret ? "20.12.2026" : k!.changed,
      lastTest: t, failingSince: t?.ok ? undefined : k?.failingSince,
    } as SiteKey);
    setEditing(false);
    setDraftTest(undefined);
    if (!k) go({ view: "key", key: nid });
  };
  const cancel = () => { if (!k) go({ view: "keys" }); else { setEditing(false); setD(draftOf(k)); setDraftTest(undefined); } };
  const own = k ? Object.keys(k.own).length : 0;
  const fullToday = k ? people.filter((p) => atCap(k, p.id)).length : 0;
  return (
    <>
      {inPanel ? null : (
        <PageHead store={store} go={go} back={() => go({ view: "keys" })} title={k ? <><Mark k={k} /> {k.name}</> : "Uusi palveluavain"} />
      )}
      <div className="s-stack">
        {k ? <SectionLead>{k.about}</SectionLead> : <SectionLead>Avain ei ole kenenkään käytössä ennen tallennusta. Tallennus avautuu, kun testipyyntö onnistuu tällä avaimella, otsakkeella ja osoitteilla.</SectionLead>}
        {editing ? (
          <Surface className="s-card sk-card">
            <KeyForm d={d} set={setDraft} keys={store.keys} stored={k} />
            <TestRow d={d} t={draftTest} busy={tester.busy} onRun={runIt} set={setDraft} />
            <div className="sk-actions">
              <ControlButton id="save" size="row" variant="primary" isDisabled={!ok} onPress={save}>{k ? "Tallenna" : "Lisää avain"}</ControlButton>
              <ControlButton id="cancel" size="row" variant="quiet" onPress={cancel}>Peru</ControlButton>
              {formOk && !ok ? <span className="s-desc">Kokeile ensin: {k ? "uusi avain, otsake tai osoite" : "uusi avain"} tallentuu vasta onnistuneen testipyynnön jälkeen.</span> : null}
            </div>
          </Surface>
        ) : k ? (
          <>
            {broken(k) ? (
              <Callout tone="danger" title={k.failingSince ? `Avain ei toimi ${k.failingSince.at} alkaen` : "Avain ei toimi"}>
                Agenttien pyynnöt palveluun {k.name} epäonnistuvat, kunnes avain vaihdetaan{k.failingSince ? ` (${k.failingSince.failed} pyyntöä tähän mennessä)` : ""}. Ihmiset näkevät tämän Käyttö-sivullaan.
              </Callout>
            ) : null}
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
            <div className="sk-actions">
              <ControlButton id="edit" size="row" variant={broken(k) ? "primary" : "secondary"} onPress={() => { setEditing(true); if (broken(k)) setD({ ...draftOf(k), swapSecret: true }); }}><Icon name="pencil" /> {broken(k) ? "Vaihda avain" : "Muokkaa tai vaihda avain"}</ControlButton>
              <ControlButton id="remove" size="row" variant="danger-subtle" onPress={() => setRemoving(true)}>Poista avain</ControlButton>
            </div>
            <SectionSubhead>Käyttö ja rajat</SectionSubhead>
            <SectionCard>
              <SectionRow label="Käyttö" description="Pyyntöjä, joihin iron lisäsi avaimen.">
                <span className="sk-num">Tänään {fmt(total(k, "today"))} · 7 pv {fmt(total(k, "week"))} · rajalla hylätty {fmt(refusedTotal(k, "week"))}</span>
              </SectionRow>
              <SectionRow label="Rajat" description={`Oletus ${capText(k.cap)}${own ? ` · ${own} omaa rajaa` : ""}${fullToday ? ` · ${fullToday} täynnä tänään` : ""}`}>
                <span className="sk-actions">
                  <ControlButton id="to-limits" size="row" variant="secondary" onPress={() => go({ view: "limits", focus: k.id })}>Rajat</ControlButton>
                  <ControlButton id="to-report" size="row" variant="secondary" onPress={() => go({ view: "report", focus: k.id })}>Raportti</ControlButton>
                </span>
              </SectionRow>
            </SectionCard>
          </>
        ) : null}
      </div>
      <RemoveDialog k={k} open={removing} onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); if (k) store.remove(k.id); go({ view: "keys" }); }} />
    </>
  );
}

/* ---------- Limits: people × keys, every cell today's use and the limit ---------- */

const exceptional = (keys: SiteKey[], p: PersonId) => keys.some((k) => p in k.own || atCap(k, p));

function CellFace({ k, p }: { k: SiteKey; p: PersonId }) {
  const c = capOf(k, p);
  const u = useOf(k, p).today;
  const own = p in k.own;
  if (c === 0) return <span className="sk-cellnum sk-off">Ei käytössä{own ? <span className="sk-own">oma</span> : null}</span>;
  if (c === null) return <span className="sk-cellnum">{fmt(u)}<small> · ei rajaa</small>{own ? <span className="sk-own">oma</span> : null}</span>;
  return (
    <>
      <span className="sk-cellnum">{fmt(u)}<small> / {fmt(c)}</small>{atCap(k, p) ? <span className="sk-fullword">täynnä</span> : null}{own ? <span className="sk-own">oma</span> : null}</span>
      <span className="s-bar"><span style={{ width: `${Math.min(100, (100 * u) / c)}%` }} /></span>
    </>
  );
}
const cellLabel = (k: SiteKey, p: PersonId) => {
  const c = capOf(k, p);
  return `${personName(p)}, ${k.name}: tänään ${useOf(k, p).today} pyyntöä, raja ${capText(c)}${p in k.own ? " (oma)" : " (oletus)"}${atCap(k, p) ? ", täynnä" : ""}`;
};

function Limits({ store, focus, setFocus, cell, setCell }: { store: Store; focus?: string; setFocus: (k: string) => void; cell?: Cell; setCell: (c?: Cell) => void }) {
  const [ref, w] = useWidth();
  const [rows, setRows] = useState<"all" | "own">("all");
  const keys = store.keys;
  const shown = rows === "all" ? people : people.filter((p) => exceptional(keys, p.id));
  const narrow = w < 600;
  const fk = keys.find((k) => k.id === focus) ?? keys[0];
  const sel = (c: Cell) => setCell(cell && cell.p === c.p && cell.k === c.k ? undefined : c);
  const pressed = (c: Cell) => !!cell && cell.p === c.p && cell.k === c.k;
  return (
    <div className="sk-limits" ref={ref}>
      <div className="sk-tools">
        <Segmented label="Näytä" size="row" value={rows} onChange={setRows}
          options={[{ id: "all", label: `Kaikki (${people.length})` }, { id: "own", label: `Poikkeukset (${people.filter((p) => exceptional(keys, p.id)).length})` }]} />
        <span className="s-desc">Solussa tämän päivän pyynnöt / päiväraja. <span className="sk-own">oma</span> on henkilön oma raja; muut seuraavat sarakkeen oletusta. Raja 0 ottaa palvelun pois.</span>
      </div>
      {narrow ? (
        <>
          <div className="sk-chips" role="group" aria-label="Avain">
            {keys.map((k) => (
              <button key={k.id} type="button" data-col={k.id} className="sk-chip" aria-pressed={k.id === fk.id} onClick={() => setFocus(k.id)}>
                <Mark k={k} small /> {k.name}{broken(k) ? <Icon name="warning" /> : null}
              </button>
            ))}
          </div>
          <ul className="sk-plist">
            <li>
              <button type="button" id={`default-${fk.id}`} className="sk-prow sk-defrow" aria-pressed={pressed({ p: "default", k: fk.id })} onClick={() => sel({ p: "default", k: fk.id })}>
                <span className="sk-prow-name">Oletusraja</span><span className="sk-cellnum">{capText(fk.cap)}</span>
              </button>
            </li>
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" data-cell={`${p.id}-${fk.id}`} className="sk-prow" aria-pressed={pressed({ p: p.id, k: fk.id })}
                  data-full={atCap(fk, p.id) || undefined} data-off={capOf(fk, p.id) === 0 || undefined} aria-label={cellLabel(fk, p.id)} onClick={() => sel({ p: p.id, k: fk.id })}>
                  <span className="sk-prow-name">{p.name}</span>
                  <span className="sk-prow-val"><CellFace k={fk} p={p.id} /></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="sk-tablewrap">
          <table className="sk-lim" style={{ "--sk-cols": keys.length } as CSSProperties} aria-label="Päivärajat henkilöittäin ja avaimittain">
            <colgroup><col className="sk-lim-whocol" />{keys.map((k) => <col key={k.id} />)}</colgroup>
            <thead>
              <tr>
                <th scope="col" className="sk-lim-who">Henkilö</th>
                {keys.map((k) => (
                  <th scope="col" key={k.id} data-focus={k.id === focus || undefined}>
                    <button type="button" data-col={k.id} className="sk-colbtn" onClick={() => setFocus(k.id)}>
                      <Mark k={k} small /> <span>{k.name}</span>{broken(k) ? <Icon name="warning" aria-label="ei toimi" /> : null}
                    </button>
                  </th>
                ))}
              </tr>
              <tr className="sk-defrow">
                <th scope="row" className="sk-lim-who">Oletus</th>
                {keys.map((k) => (
                  <td key={k.id} data-focus={k.id === focus || undefined}>
                    <button type="button" id={`default-${k.id}`} className="sk-cell" aria-pressed={pressed({ p: "default", k: k.id })} aria-label={`${k.name}: oletusraja ${capText(k.cap)}`} onClick={() => sel({ p: "default", k: k.id })}>
                      <span className="sk-cellnum">{capText(k.cap)}</span>
                    </button>
                  </td>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="sk-lim-who">{p.name}</th>
                  {keys.map((k) => (
                    <td key={k.id} data-focus={k.id === focus || undefined}>
                      <button type="button" data-cell={`${p.id}-${k.id}`} className="sk-cell" aria-pressed={pressed({ p: p.id, k: k.id })}
                        data-full={atCap(k, p.id) || undefined} data-off={capOf(k, p.id) === 0 || undefined} data-own={p.id in k.own || undefined}
                        aria-label={cellLabel(k, p.id)} onClick={() => sel({ p: p.id, k: k.id })}>
                        <CellFace k={k} p={p.id} />
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {cell ? <EditBar store={store} cell={cell} done={() => setCell(undefined)} /> : (
        <p className="s-desc">Valitse solu muuttaaksesi henkilön rajaa tai Oletus-rivin solu muuttaaksesi avaimen oletusta. Rajat ovat pyyntöjä vuorokaudessa ja uusiutuvat keskiyöllä.</p>
      )}
    </div>
  );
}

/** The editor for the chosen cell, held at the bottom of the view so the
 * table stays readable above it. */
function EditBar({ store, cell, done }: { store: Store; cell: Cell; done: () => void }) {
  const k = store.keys.find((x) => x.id === cell.k);
  if (!k) return null;
  if (cell.p === "default") {
    const n = people.filter((p) => !(p.id in k.own)).length;
    return (
      <Surface className="s-card sk-editbar" role="group" aria-label={`${k.name}: oletusraja`}>
        <div className="sk-editbar-head">
          <strong>{k.name} · oletusraja</strong>
          <span className="s-desc">Koskee {n} henkilöä, joilla ei ole omaa rajaa. Raja 0 ottaa palvelun pois kaikilta heiltä.</span>
        </div>
        <span className="sk-capctl">
          <Segmented label="Raja" size="row" value={k.cap === null ? "none" : "cap"}
            options={[{ id: "none", label: "Ei rajaa" }, { id: "cap", label: "Päiväraja" }]}
            onChange={(v) => store.setCap(k.id, v === "none" ? null : 50)} />
          {k.cap !== null ? <NumberStepper label={`${k.name}: oletusraja`} testId="defedit" value={k.cap} min={0} max={10000} step={10} unit="/ vrk" onChange={(v) => store.setCap(k.id, v)} /> : null}
          <ControlButton id="edit-done" size="row" variant="secondary" onPress={done}>Valmis</ControlButton>
        </span>
      </Surface>
    );
  }
  const p = cell.p;
  const u = useOf(k, p);
  const c = capOf(k, p);
  const own = p in k.own;
  return (
    <Surface className="s-card sk-editbar" role="group" aria-label={`${personName(p)}, ${k.name}: raja`}>
      <div className="sk-editbar-head">
        <strong>{personName(p)} · {k.name}</strong>
        <span className="s-desc">Tänään {fmt(u.today)} · 7 pv {fmt(u.week)} · 30 pv {fmt(u.month)}{refused(u, "week") ? ` · rajalla hylätty 7 pv: ${refused(u, "week")}` : ""} · {own ? "oma raja" : `seuraa oletusta (${capText(k.cap)})`}</span>
      </div>
      <span className="sk-capctl">
        {c === null ? (
          <ControlButton id="edit-set" size="row" variant="secondary" onPress={() => store.setOwn(k.id, p, 50)}>Ei rajaa · Aseta raja</ControlButton>
        ) : c === 0 ? (
          <span className="s-desc">Palvelu ei näy henkilölle, ja iron hylkää hänen pyyntönsä.</span>
        ) : (
          <NumberStepper label={`${personName(p)}: raja`} testId="edit" value={c} min={0} max={10000} step={10} unit="/ vrk" onChange={(v) => store.setOwn(k.id, p, v)} />
        )}
        {c !== 0 ? <ControlButton id="edit-off" size="row" variant="quiet" onPress={() => store.setOwn(k.id, p, 0)}>Ota pois</ControlButton> : null}
        {own ? <ControlButton id="edit-reset" size="row" variant="quiet" onPress={() => store.setOwn(k.id, p, undefined)}><Icon name="restore" /> Oletukseen ({capText(k.cap)})</ControlButton> : null}
        <ControlButton id="edit-done" size="row" variant="secondary" onPress={done}>Valmis</ControlButton>
      </span>
    </Surface>
  );
}

/* ---------- Report: use over 7 or 30 days, refusals and failures ---------- */

function Bars({ k, who, span, label }: { k: SiteKey; who?: PersonId; span: Span; label: string }) {
  const { req, ref } = daily(k, who);
  const n = span === "week" ? 7 : 30;
  const from = 30 - n;
  const max = Math.max(1, ...req.slice(from));
  const failDay = k.failingSince?.day;
  return (
    <span className="sk-bars" data-span={span} role="img" aria-label={label}>
      {req.slice(from).map((v, i) => {
        const day = from + i;
        return (
          <span key={day} className="sk-bar" title={`${dayLabel(day)} ${v} pyyntöä${ref[day] ? `, ${ref[day]} hylätty rajalla` : ""}`}
            data-ref={ref[day] ? "" : undefined} data-fail={failDay !== undefined && day >= failDay ? "" : undefined}>
            <span style={{ height: `${Math.max(4, (100 * v) / max)}%` }} />
          </span>
        );
      })}
    </span>
  );
}

function Report({ store, focus, setFocus, go }: { store: Store; focus?: string; setFocus: (k?: string) => void; go: Go }) {
  const [span, setSpan] = useState<Span>("week");
  const keys = focus ? store.keys.filter((k) => k.id === focus) : store.keys;
  const w = span === "week" ? "week" : "month";
  const req = keys.reduce((s, k) => s + total(k, w), 0);
  const ref = keys.reduce((s, k) => s + refusedTotal(k, span), 0);
  const users = people.filter((p) => keys.some((k) => useOf(k, p.id)[w] > 0));
  const byPerson = users
    .map((p) => {
      const n = keys.reduce((s, k) => s + useOf(k, p.id)[w], 0);
      const r = keys.reduce((s, k) => s + refused(k.use[p.id], span), 0);
      const top = [...keys].sort((a, b) => useOf(b, p.id)[w] - useOf(a, p.id)[w])[0];
      return { p, n, r, top };
    })
    .sort((a, b) => b.n - a.n);
  const hits = keys.flatMap((k) => people.filter((p) => refused(k.use[p.id], span) > 0).map((p) => ({ k, p })));
  const fails = keys.filter((k) => k.failingSince && broken(k));
  const fk = focus ? store.keys.find((k) => k.id === focus) : undefined;
  return (
    <div className="sk-report">
      <div className="sk-tools">
        <Segmented label="Jakso" size="row" value={span} onChange={setSpan}
          options={(["week", "month"] as Span[]).map((s) => ({ id: s, label: spanName[s] }))} />
        {fk ? (
          <span className="sk-focuschip"><Mark k={fk} small /> Vain {fk.name}
            <button type="button" id="clear-focus" className="sk-x" aria-label="Näytä kaikki avaimet" onClick={() => setFocus(undefined)}><Icon name="cross" /></button>
          </span>
        ) : null}
      </div>
      <div className="sk-figures">
        <div><span className="sk-big">{fmt(req)}</span><span className="s-desc">pyyntöä · {spanName[span]}</span></div>
        <div data-warn={ref || undefined}><span className="sk-big">{fmt(ref)}</span><span className="s-desc">hylätty rajalla (<code>429</code>)</span></div>
        <div><span className="sk-big">{users.length}</span><span className="s-desc">käyttäjää</span></div>
        <div data-fail={fails.length || undefined}><span className="sk-big">{fails.length}</span><span className="s-desc">{fails.length === 1 ? "avain ei toimi" : "avainta ei toimi"}</span></div>
      </div>

      {fails.length || hits.length ? <SectionSubhead>Huomattavaa</SectionSubhead> : null}
      {fails.length || hits.length ? (
        <PeopleList columns={["Mitä tapahtui", "Milloin"]} actions>
          {fails.map((k) => (
            <PeopleRow key={`f-${k.id}`} mark={<Mark k={k} small />} data-tone="fail" name={`${k.name} lakkasi toimimasta`}
              detail={<span className="s-desc">{k.failingSince!.failed} agentin pyyntöä palasi <code>401</code>. Ylläpitäjä sai ilmoituksen kelloon.</span>}
              cells={[<span className="sk-num">{k.failingSince!.at}</span>]}
              end={<ControlButton id={`report-open-${k.id}`} size="row" variant="secondary" onPress={() => go({ view: "key", key: k.id })}>Avaa avain</ControlButton>} />
          ))}
          {hits.map(({ k, p }) => {
            const r = refused(k.use[p.id], span);
            const { ref: days } = daily(k, p.id);
            const nd = days.slice(span === "week" ? 23 : 0).filter(Boolean).length;
            return (
              <PeopleRow key={`h-${k.id}-${p.id}`} mark={<Mark k={k} small />} name={`${p.name} · ${k.name}`}
                detail={<span className="s-desc">{r} pyyntöä hylätty rajalla {nd === 1 ? "yhtenä päivänä" : `${nd} päivänä`} · raja {capText(capOf(k, p.id))}</span>}
                cells={[<span className="sk-num">{nd === 1 ? dayLabel(days.findIndex(Boolean)) : spanName[span]}</span>]}
                end={<ControlButton id={`fix-${p.id}-${k.id}`} size="row" variant="secondary" onPress={() => go({ view: "limits", focus: k.id, cell: { p: p.id, k: k.id } })}>Muuta rajaa</ControlButton>} />
            );
          })}
        </PeopleList>
      ) : null}

      <SectionSubhead>Avaimittain</SectionSubhead>
      <PeopleList columns={["Avain", "Pyynnöt", "Hylätty", "Päivittäin"]}>
        {keys.map((k) => (
          <PeopleRow key={k.id} mark={<Mark k={k} small />} name={k.name}
            detail={<span className="s-desc">{people.filter((p) => useOf(k, p.id)[w] > 0).length} käyttäjää · oletus {capText(k.cap)}</span>}
            cells={[
              <span className="sk-num">{fmt(total(k, w))}</span>,
              <span className="sk-num" data-warn={refusedTotal(k, span) || undefined}>{fmt(refusedTotal(k, span))}</span>,
              <Bars k={k} span={span} label={`${k.name}: pyynnöt päivittäin, ${spanName[span]}`} />,
            ]} />
        ))}
      </PeopleList>
      <p className="s-desc sk-legend"><span className="sk-key" data-ref="" /> päivä, jona rajalla hylättiin pyyntöjä · <span className="sk-key" data-fail="" /> avain ei toiminut</p>

      <SectionSubhead>Henkilöittäin</SectionSubhead>
      <PeopleList columns={["Henkilö", "Pyynnöt", "Hylätty", fk ? "Päivittäin" : "Eniten"]}>
        {byPerson.map(({ p, n, r, top }) => (
          <PeopleRow key={p.id} name={p.name}
            cells={[
              <span className="sk-num">{fmt(n)}</span>,
              <span className="sk-num" data-warn={r || undefined}>{fmt(r)}</span>,
              fk ? <Bars k={fk} who={p.id} span={span} label={`${p.name}: ${fk.name} päivittäin`} /> : <span className="sk-top"><Mark k={top} small /> {top.name}</span>,
            ]} />
        ))}
      </PeopleList>
      <p className="s-desc">Luvut ovat pyyntöjä, joihin iron lisäsi avaimen, ja pyyntöjä, jotka iron hylkäsi rajan takia. Palvelun laskutusta Habitat ei näe.</p>
    </div>
  );
}

/* ---------- Direction 1: Välilehdet ---------- */

function TabBar({ value, set }: { value: Place; set: (p: Place) => void }) {
  const tabs: [Place, string][] = [["keys", "Avaimet"], ["limits", "Rajat"], ["report", "Raportti"]];
  return (
    <div className="sk-tabs" role="tablist" aria-label="Palveluavaimet">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={value === id} onClick={() => set(id)}>{label}</button>
      ))}
    </div>
  );
}

function Tabbed({ store }: { store: Store }) {
  const [n, go] = useState<Nav>({ view: "keys" });
  const setFocus = (focus?: string) => go({ ...n, focus });
  const setCell = (cell?: Cell) => go({ ...n, cell });
  if (n.view === "key") return <SettingsFrame current="palveluavaimet" admin><KeyPage key={n.key ?? "new"} store={store} id={n.key} go={go} /></SettingsFrame>;
  return (
    <SettingsFrame current="palveluavaimet" admin>
      <PageHead store={store} go={go} title="Palveluavaimet" />
      <div className="s-stack">
        <SectionLead>{lead}</SectionLead>
        <TabBar value={n.view} set={(view) => go({ view, focus: n.focus })} />
        {n.view === "keys" ? (
          <>
            <FailureCallout store={store} go={go} />
            <SectionSubhead aside={addButton(go)}>{store.keys.length} avainta</SectionSubhead>
            <KeyRows store={store} go={go} />
          </>
        ) : n.view === "limits" ? (
          <Limits store={store} focus={n.focus} setFocus={setFocus} cell={n.cell} setCell={setCell} />
        ) : (
          <Report store={store} focus={n.focus} setFocus={setFocus} go={go} />
        )}
      </div>
    </SettingsFrame>
  );
}

/* ---------- Direction 2: Yhteenvedot ---------- */

function Strip({ id, icon, title, lines, onPress, tone }: { id: string; icon: IconName; title: string; lines: ReactNode[]; onPress: () => void; tone?: "warn" | "fail" }) {
  return (
    <button type="button" id={id} className="sk-strip" data-tone={tone} onClick={onPress}>
      <span className="sk-strip-icon"><Icon name={icon} /></span>
      <span className="sk-strip-body">
        <strong>{title}</strong>
        {lines.map((l, i) => <span key={i} className="s-desc">{l}</span>)}
      </span>
      <span className="sk-strip-go" aria-hidden="true">›</span>
    </button>
  );
}

function Summaries({ store, go }: { store: Store; go: Go }) {
  const keys = store.keys;
  const own = keys.reduce((s, k) => s + Object.values(k.own).filter((c) => c !== 0).length, 0);
  const off = keys.reduce((s, k) => s + Object.values(k.own).filter((c) => c === 0).length, 0);
  const full = keys.flatMap((k) => people.filter((p) => atCap(k, p.id)).map((p) => `${p.name.split(" ")[0]} (${k.name})`));
  const req = keys.reduce((s, k) => s + total(k, "week"), 0);
  const ref = keys.reduce((s, k) => s + refusedTotal(k, "week"), 0);
  const fail = keys.find((k) => k.failingSince && broken(k));
  return (
    <div className="sk-strips">
      <Strip id="strip-limits" icon="gauge" title="Rajat" tone={full.length ? "warn" : undefined} onPress={() => go({ view: "limits" })}
        lines={[`Oletusraja ${keys.filter((k) => k.cap !== null).length} avaimella · ${own} omaa rajaa · ${off} ilman palvelua`, full.length ? `Täynnä tänään: ${full.join(", ")}` : "Kenenkään raja ei ole täynnä tänään"]} />
      <Strip id="strip-report" icon="table" title="Raportti" tone={fail ? "fail" : undefined} onPress={() => go({ view: "report" })}
        lines={[`7 pv: ${fmt(req)} pyyntöä · ${fmt(ref)} hylätty rajalla`, fail ? `${fail.name} ei ole toiminut ${fail.failingSince!.at} alkaen` : "Kaikki avaimet toimivat"]} />
    </div>
  );
}

function Summarised({ store }: { store: Store }) {
  const [n, go] = useState<Nav>({ view: "keys" });
  const setFocus = (focus?: string) => go({ ...n, focus });
  const setCell = (cell?: Cell) => go({ ...n, cell });
  const back = () => go({ view: "keys" });
  return (
    <SettingsFrame current="palveluavaimet" admin>
      {n.view === "key" ? <KeyPage key={n.key ?? "new"} store={store} id={n.key} go={go} />
        : n.view === "limits" ? (
          <>
            <PageHead store={store} go={go} back={back} title="Rajat" />
            <div className="s-stack">
              <SectionLead>Päivärajat henkilöittäin ja avaimittain. Henkilö näkee oman rajansa ja sen, että rajasta päättää {ADMIN}.</SectionLead>
              <Limits store={store} focus={n.focus} setFocus={setFocus} cell={n.cell} setCell={setCell} />
            </div>
          </>
        ) : n.view === "report" ? (
          <>
            <PageHead store={store} go={go} back={back} title="Raportti" />
            <div className="s-stack">
              <SectionLead>Käyttö avaimittain ja henkilöittäin, rajalla hylätyt pyynnöt ja avaimet, jotka lakkasivat toimimasta.</SectionLead>
              <Report store={store} focus={n.focus} setFocus={setFocus} go={go} />
            </div>
          </>
        ) : (
          <>
            <PageHead store={store} go={go} title="Palveluavaimet" />
            <div className="s-stack">
              <SectionLead>{lead}</SectionLead>
              <Summaries store={store} go={go} />
              <SectionSubhead aside={addButton(go)}>{store.keys.length} avainta</SectionSubhead>
              <KeyRows store={store} go={go} />
            </div>
          </>
        )}
    </SettingsFrame>
  );
}

/* ---------- Direction 3: Rinnakkain ---------- */

function SideBySide({ store }: { store: Store }) {
  const [n, go] = useState<Nav>({ view: "keys" });
  const setFocus = (focus?: string) => go({ ...n, focus });
  const setCell = (cell?: Cell) => go({ ...n, cell });
  if (n.view === "keys")
    return (
      <SettingsFrame current="palveluavaimet" admin>
        <PageHead store={store} go={go} title="Palveluavaimet" />
        <div className="s-stack">
          <SectionLead>{lead}</SectionLead>
          <FailureCallout store={store} go={go} />
          <SectionSubhead aside={
            <span className="sk-actions">
              <ControlButton id="open-limits" size="row" variant="secondary" onPress={() => go({ view: "limits" })}><Icon name="gauge" /> Rajat</ControlButton>
              <ControlButton id="open-report" size="row" variant="secondary" onPress={() => go({ view: "report" })}><Icon name="table" /> Raportti</ControlButton>
              {addButton(go)}
            </span>
          }>{store.keys.length} avainta</SectionSubhead>
          <KeyRows store={store} go={go} />
        </div>
      </SettingsFrame>
    );
  // The list stays at the side: in Rajat and Raportti it picks the key the
  // panel is about, and in a key's page it moves between keys.
  const pick = (id: string) => (n.view === "key" ? go({ view: "key", key: id }) : go({ ...n, focus: n.focus === id ? undefined : id, cell: undefined }));
  const current = (id: string) => (n.view === "key" ? n.key === id : n.focus === id);
  const k = store.keys.find((x) => x.id === n.key);
  const heading = n.view === "limits" ? "Rajat" : n.view === "report" ? "Raportti" : k ? <><Mark k={k} small /> {k.name}</> : "Uusi palveluavain";
  return (
    <SettingsFrame current="palveluavaimet" admin wide>
      <div className="sk-split">
        <aside className="sk-side" aria-label="Palveluavaimet">
          <button type="button" id="side-keys" className="sk-link" onClick={() => go({ view: "keys" })}>← Asetukset</button>
          <h2 className="sk-side-title">Palveluavaimet</h2>
          <div className="sk-side-views" role="group" aria-label="Näkymä">
            <button type="button" id="side-limits" aria-current={n.view === "limits" || undefined} onClick={() => go({ view: "limits", focus: n.focus ?? n.key })}><Icon name="gauge" /> Rajat</button>
            <button type="button" id="side-report" aria-current={n.view === "report" || undefined} onClick={() => go({ view: "report", focus: n.focus ?? n.key })}><Icon name="table" /> Raportti</button>
          </div>
          <span className="sk-side-h">{n.view === "key" ? "Avaimet" : "Rajaa avaimeen"}</span>
          <ul className="sk-side-list">
            {store.keys.map((x) => (
              <li key={x.id}>
                <button type="button" data-pick={x.id} aria-current={current(x.id) || undefined} onClick={() => pick(x.id)}>
                  <Mark k={x} small />
                  <span className="sk-side-name">{x.name}<span className="s-desc">{fmt(total(x, "today"))} tänään</span></span>
                  {broken(x) ? <Icon name="warning" aria-label="ei toimi" className="sk-side-warn" /> : null}
                </button>
              </li>
            ))}
          </ul>
          {addButton(go)}
        </aside>
        <section className="sk-panel" aria-label={typeof heading === "string" ? heading : k?.name}>
          <header className="sk-panel-head">
            <button type="button" id="panel-back" className="sk-link sk-panel-back" onClick={() => go({ view: "keys" })}>← Palveluavaimet</button>
            <h2 className="sk-title">{heading}</h2>
            <span className="sk-head-end">
              <StatusBell items={bellItems(store, go)} />
              <ControlButton id="panel-close" size="row" variant="quiet" aria-label="Sulje" onPress={() => go({ view: "keys" })}><Icon name="cross" /></ControlButton>
            </span>
          </header>
          <div className="s-stack sk-panel-body">
            {n.view === "key" ? <KeyPage key={n.key ?? "new"} store={store} id={n.key} go={go} inPanel />
              : n.view === "limits" ? <Limits store={store} focus={n.focus} setFocus={(f) => setFocus(f)} cell={n.cell} setCell={setCell} />
              : <Report store={store} focus={n.focus} setFocus={setFocus} go={go} />}
          </div>
        </section>
      </div>
    </SettingsFrame>
  );
}

/* ---------- The person's own view (round 1) ---------- */

function PersonUsage({ store }: { store: Store }) {
  const mine = store.keys.filter((k) => capOf(k, ME) !== 0);
  const hidden = store.keys.length - mine.length;
  return (
    <SettingsFrame current="kaytto" admin={false}>
      <h2>Käyttö</h2>
      <div className="s-stack">
        <SectionLead>Paljonko kustakin tilauksesta ja avaimesta on käytetty, milloin rajat uusiutuvat ja mistä luvut tulevat.</SectionLead>
        <h3 className="s-h3">Palvelimen palvelut</h3>
        <p className="s-desc">Ylläpitäjä {ADMIN} on antanut agenteille nämä palvelut. Agenttisi kutsuu niitä tavalliseen tapaan; avain lisätään matkalla, joten et tarvitse sitä etkä näe sitä. Raja on pyyntöjä vuorokaudessa ja uusiutuu keskiyöllä. Rajasta päättää {ADMIN}.</p>
        <div className="sk-mine">
          {mine.map((k) => {
            const c = capOf(k, ME);
            const u = useOf(k, ME);
            const full = atCap(k, ME);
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
                ) : broken(k) ? (
                  <Callout tone="danger" title="Avain ei toimi">Palvelu ei hyväksynyt avainta. Agentin pyynnöt epäonnistuvat, kunnes ylläpitäjä vaihtaa sen; hän on saanut tästä ilmoituksen.</Callout>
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

/* ---------- The conversation where the cap is met (round 1) ---------- */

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
            <p>Voin tehdä kolmannen vaihtoehdon huomenna, kun raja uusiutuu. Rajasta päättää {ADMIN}.</p>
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
        {/* Admin state lives in the direction, so it survives a visit to Mikko's view. */}
        <div hidden={view !== "admin"}>
          {v === 0 ? <Tabbed store={store} /> : v === 1 ? <Summarised store={store} /> : <SideBySide store={store} />}
        </div>
        {view === "chat" ? <Chat store={store} toUsage={() => setView("person")} />
          : view === "person" ? <PersonUsage store={store} /> : null}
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
