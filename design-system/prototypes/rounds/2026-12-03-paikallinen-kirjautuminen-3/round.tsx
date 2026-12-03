import {createContext, Fragment, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import frame from '../../../../web/src/components/OnboardingFrame.module.css';
import {AccountSettings, AccountShelf} from '../../../../web/src/components/Account';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {AppShell, NowSections, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Button, TextField} from '../../../../web/src/components/Primitives';
import {InlineNotice} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {Surface} from '../../../../web/src/components/Surface';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import {connectionStatus} from '../../../../web/src/app/WorkspaceRailView';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {ACCOUNT, AGO, type Ago, DAY, DISPLAY, HOST, KIND, type Kind, LINK_CMD, type Passkey, SYNC_LINE, WHY} from './text';
import './round.css';

export const title = 'Paikallinen kirjautuminen 3: vahvistus ennen pääsyavaimen lisäämistä tai poistoa';
export const check = {
  ready: '[data-testid="signin-card"]',
  clicks: [
    ['[data-testid="passkey-add"]', '[data-testid="reverify-go"]', '[data-testid="os-confirm"]', '[data-testid="os-key"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-revoke-other"]', '[data-testid="passkey-remove-3"]', '[data-testid="reverify-go"]', '[data-testid="os-cancel"]', '[data-testid="reverify-go"]', '[data-testid="os-fail"]', '[data-testid="reverify-go"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-link"]', '[data-testid="link-signin"]', '[data-testid="os-confirm"]', '[data-testid="offer-yes"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-revoke-self"]', '[data-testid="guide-ago-recent"]', '[data-testid="passkey-remove-1"]', '[data-testid="reverify-go"]', '[data-testid="signedout-signin"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-last"]'],
    ['[data-testid="passkey-add"]', '[data-testid="reverify-go"]', '[data-testid="os-confirm"]', '[data-testid="os-cancel"]', '[data-testid="create-retry"]', '[data-testid="os-key"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-revoke-other"]', '[data-testid="passkey-remove-3"]', '[data-testid="reverify-go"]', '[data-testid="os-fail"]', '[data-testid="reverify-go"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-link"]', '[data-testid="link-signin"]', '[data-testid="os-confirm"]', '[data-testid="offer-yes"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-revoke-self"]', '[data-testid="passkey-remove-1"]', '[data-testid="reverify-go"]', '[data-testid="os-confirm"]', '[data-testid="guide-scn-last"]', '[data-testid="guide-ago-recent"]'],
  ],
};

// proto-local-sign-in, round 3. Rounds 1 and 2 are settled: the owner signs
// in with passkeys, and Settings › Kirjautuminen lists them with rename and
// revoke (revoking the one in use signs out; the last one cannot be
// revoked). ADR 0041 adds the rule shown here: adding or revoking a passkey
// needs a passkey assertion made in this very session within 10 minutes, and
// a session that arrived by the device link (ADR 0018) never has one of its
// own. The guide toggles the last confirmation between 2 minutes and 3 hours
// ago. The picker's axis is where Habitat asks for the confirmation:
//   1 · Ikkuna    in Habitat's own modal; for a revoke, the "Poistetaanko?"
//                 modal itself carries the sentence and "Vahvista ja poista".
//   2 · Kortissa  inside the Kirjautuminen card, under the row it concerns;
//                 no Habitat modal under the browser's own passkey dialog.
// Shared: the browser window, the browser/OS passkey dialog, the Habitat
// shell (AppShell, WorkspaceRail, AccountShelf), Settings › Tili
// (AccountSettings) with the round's Kirjautuminen card portalled in.
// Nothing is fetched: /api answers are synthetic.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['1 · Ikkuna', '2 · Kortissa'];
const LINES = [
  '1 · Ikkuna: Habitat kysyy vahvistuksen omassa ikkunassaan. Poistossa sama ikkuna, joka kysyy "Poistetaanko?", kertoo syyn ja painike on Vahvista ja poista.',
  '2 · Kortissa (suositus): vahvistus avautuu Kirjautuminen-kortin sisään sen rivin alle, jota se koskee. Habitatin omaa ikkunaa ei ole selaimen pääsyavainikkunan alla.',
];
const RECOMMEND = 'Suositus: 2 · Kortissa. Selaimen pääsyavainikkuna on jo ikkuna. Kun Habitatin oma ikkuna ei ole sen alla, ruudulla on kerrallaan yksi kysymys, ja tulos (rivi poistuu tai uusi rivi ilmestyy) näkyy samassa kohdassa, josta toiminto alkoi. Hinta: poiston vahvistus ei ole ikkuna, kuten se oli kierroksessa 2.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Scn = 'add' | 'revoke-other' | 'revoke-self' | 'last' | 'link';
type Stage = 'choose' | 'touch' | 'hello' | 'key' | 'phone';
/** verify: the re-verification (an assertion); add: creating a passkey; signin: a fresh sign-in. */
type Os = {purpose: 'verify' | 'add' | 'signin'; stage: Stage} | null;
/** One add or revoke in progress, and where its confirmation stands. */
type Flow = {action: 'add' | 'revoke'; target?: number; step: 'ask' | 'cancelled' | 'failed' | 'create' | 'create-cancelled'; verified?: boolean} | null;
type S = {
  scn: Scn;
  /** What the guide toggle chose; `ago` becomes 'now' after a confirmation. */
  pick: 'recent' | 'old';
  ago: Ago;
  session: 'passkey' | 'link';
  /** The passkey that made this session (a device-link session inherits its parent's). */
  sessionKey: number;
  keys: Passkey[];
  nextId: number;
  flow: Flow;
  os: Os;
  scene: 'settings' | 'signedout';
  done: string;
  offer: boolean;
  seen: Scn[];
};
const SCNS: [Scn, string][] = [
  ['add', 'Lisää pääsyavain'],
  ['revoke-other', 'Poista toinen laite'],
  ['revoke-self', 'Poista tämä laite'],
  ['last', 'Viimeinen pääsyavain'],
  ['link', 'Laitelinkillä kirjautunut'],
];
const KINDS: Record<Scn, Kind[]> = {add: ['mac', 'phone', 'desktop'], 'revoke-other': ['mac', 'phone', 'desktop'], 'revoke-self': ['mac', 'phone'], last: ['mac'], link: ['mac', 'phone']};
const usedLine = (kind: Kind, scn: Scn, ago: Ago) => {
  if (kind === 'mac') return scn === 'link' ? 'tänään 13.55' : ago === 'now' ? 'juuri nyt' : `tänään ${AGO[ago].at}`;
  return kind === 'phone' ? 'eilen' : '28.11.2026';
};
function scenario(scn: Scn, pick: 'recent' | 'old', seen: Scn[]): S {
  const keys = KINDS[scn].map((kind, i): Passkey => ({id: i + 1, kind, name: KIND[kind].name, added: i === 0 ? '12.11.2026' : DAY, used: usedLine(kind, scn, pick)}));
  return {scn, pick, ago: pick, session: scn === 'link' ? 'link' : 'passkey', sessionKey: 1, keys, nextId: keys.length + 1, flow: null, os: null, scene: 'settings', done: '', offer: false, seen: seen.includes(scn) ? seen : [...seen, scn]};
}
const fresh = (): S => scenario('add', 'old', []);
const where = (s: S): 'mac' | 'desktop' => (s.scn === 'link' ? 'desktop' : 'mac');
const has = (s: S, kind: Kind) => s.keys.some((k) => k.kind === kind);
/** ADR 0041: add and revoke need this session's own assertion within 10 minutes. */
const needVerify = (s: S) => s.session === 'passkey' && s.ago === 'old';
const KIND_OF: Record<Exclude<Stage, 'choose'>, Kind> = {touch: 'mac', hello: 'desktop', key: 'key', phone: 'phone'};

type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);
/** The simulated window's own layer, so Habitat's modal stays inside it. */
const PortalC = createContext<HTMLElement | null>(null);

// ---------- Transitions ----------

const target = (s: S) => s.keys.find((k) => k.id === s.flow?.target);

function revoke(p: S): Partial<S> {
  const k = target(p)!;
  if (k.id === p.sessionKey) return {keys: p.keys.filter((x) => x.id !== k.id), flow: null, os: null, scene: 'signedout', done: ''};
  return {keys: p.keys.filter((x) => x.id !== k.id), flow: null, os: null, done: `${k.name} poistettu. Sillä kirjautuneet selaimet kirjautuivat ulos.`};
}
/** The ask's primary button: confirm with a passkey when the window has closed. */
function go(p: S): Partial<S> {
  const f = p.flow!;
  if (f.action === 'revoke' && !needVerify(p)) return revoke(p);
  return {os: {purpose: 'verify', stage: where(p) === 'mac' ? 'touch' : 'phone'}, flow: {...f, step: 'ask'}};
}
function startAdd(p: S): Partial<S> {
  if (needVerify(p)) return {flow: {action: 'add', step: 'ask'}, done: ''};
  return {flow: {action: 'add', step: 'create'}, os: {purpose: 'add', stage: where(p) === 'mac' ? 'choose' : 'hello'}, done: ''};
}
/** What a finished passkey ceremony leaves behind, by purpose. */
function complete(p: S, kind: Kind): Partial<S> {
  const os = p.os!;
  const touch = (keys: Passkey[]) => keys.map((k) => (k.kind === kind ? {...k, used: 'juuri nyt'} : k));
  if (os.purpose === 'signin') {
    const id = p.keys.find((k) => k.kind === kind)?.id ?? p.sessionKey;
    return {os: null, keys: touch(p.keys), session: 'passkey', sessionKey: id, ago: 'now', scene: 'settings', offer: p.scn === 'link' && !has(p, 'desktop'), done: ''};
  }
  if (os.purpose === 'verify') {
    const next = {...p, keys: touch(p.keys), ago: 'now' as Ago, os: null};
    if (p.flow!.action === 'revoke') return {...next, ...revoke(next)};
    // The add continues where it was: straight into the browser's create dialog.
    return {keys: next.keys, ago: 'now', flow: {action: 'add', step: 'create', verified: true}, os: {purpose: 'add', stage: where(p) === 'mac' ? 'choose' : 'hello'}};
  }
  const k: Passkey = {id: p.nextId, kind, name: KIND[kind].name, added: 'tänään', used: 'juuri nyt', fresh: true};
  return {os: null, flow: null, offer: false, keys: [...p.keys.map((x) => ({...x, fresh: false})), k], nextId: p.nextId + 1,
    done: kind === 'desktop' ? 'Tällä koneella on nyt oma pääsyavain. Seuraavalla kerralla kirjaudut suoraan tällä koneella.' : `${k.name} lisätty.`};
}
function cancelOs(p: S): Partial<S> {
  const os = p.os!;
  if (os.purpose === 'verify') return {os: null, flow: {...p.flow!, step: 'cancelled'}};
  if (os.purpose === 'add') return {os: null, flow: p.flow?.verified ? {...p.flow, step: 'create-cancelled'} : null};
  return {os: null};
}

// ---------- Simulated surfaces ----------

function Browser({url, children}: {url: string; children: ReactNode}) {
  const {s} = use();
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const on = where(s);
  return (
    <section className={`sd-browser sd-browser-${on}`} data-testid="browser-window" aria-label={`Selain, ${on === 'mac' ? KIND.mac.name : KIND.desktop.name} (simuloitu)`}>
      <header>
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="sd-device"><Icon name={on === 'mac' ? 'laptop' : 'devices'} />{on === 'mac' ? KIND.mac.name : `${KIND.desktop.name} (Windows)`}</span>
        <span className="sd-url"><Icon name="lock" /><span>{url}</span></span>
      </header>
      <div className="sd-viewport">
        <PortalC.Provider value={layer}>{children}</PortalC.Provider>
        <div className="sd-modal-root" ref={setLayer} />
        {s.os ? <OsDialog /> : null}
      </div>
    </section>
  );
}

function OsDialog() {
  const {s, set} = use();
  const os = s.os!;
  const mac = where(s) === 'mac';
  const assert = os.purpose !== 'add';
  const verb = assert ? 'Kirjaudu sivustolle' : 'Luo pääsyavain sivustolle';
  const finish = (kind: Kind) => set((p) => complete(p, kind));
  const pick = (stage: Stage) => set(() => ({os: {...os, stage}}));
  // The browser refuses a second passkey for the same account on the same
  // authenticator (WebAuthn excludeCredentials), so "Tämä Mac" is greyed out.
  const macTaken = has(s, 'mac');
  return (
    <div className="sd-os-scrim" data-react-aria-top-layer="true">
      <div className="sd-os" role="dialog" aria-label={`${verb} ${HOST}`} data-testid="os-dialog" data-purpose={os.purpose} data-os={mac ? 'mac' : 'windows'}>
        <p className="sd-os-src">{mac ? 'Selaimen ja macOS:n ikkuna' : 'Selaimen ja Windowsin ikkuna'} · simuloitu</p>
        <h3>{verb} <b>{HOST}</b></h3>
        <p className="sd-os-acct">{assert ? ACCOUNT : `Tili: ${ACCOUNT}`}</p>
        {os.stage === 'choose' ? (
          <>
            <p>Mihin pääsyavain tallennetaan?</p>
            <div className="sd-os-list">
              <button type="button" data-testid="os-touch" disabled={macTaken} onClick={() => pick('touch')}><Icon name="laptop" /><span><b>Tämä Mac</b><small>{macTaken ? 'Tällä Macilla on jo pääsyavain tälle tilille' : 'Touch ID · iCloud-avainnippu'}</small></span></button>
              <button type="button" data-testid="os-phone" onClick={() => pick('phone')}><Icon name="qr" /><span><b>iPhone, iPad tai Android-laite</b><small>Skannaa QR-koodi puhelimella</small></span></button>
              <button type="button" data-testid="os-key" onClick={() => pick('key')}><Icon name="key" /><span><b>Turva-avain</b><small>USB- tai NFC-avain</small></span></button>
            </div>
          </>
        ) : os.stage === 'touch' ? (
          <div className="sd-os-do">
            <button type="button" className="sd-touch" data-testid="os-confirm" onClick={() => finish('mac')} aria-label="Kosketa Touch ID:tä"><span /></button>
            <p>Kosketa Touch ID:tä {assert ? 'kirjautuaksesi' : 'tallentaaksesi pääsyavaimen'}.</p>
          </div>
        ) : os.stage === 'phone' ? (
          <div className="sd-os-do">
            {assert && !mac ? <p><b>Tällä koneella ei ole pääsyavainta tälle sivustolle.</b></p> : null}
            <span className="sd-keyicon"><Icon name="qr" /></span>
            <p>Skannaa QR-koodi puhelimen kameralla ja vahvista puhelimessa. Bluetoothin pitää olla päällä molemmissa.</p>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('phone')}>Simuloi: puhelin vahvisti</button>
          </div>
        ) : os.stage === 'hello' ? (
          <div className="sd-os-do">
            <p><b>Windows-suojaus</b><br />{assert ? 'Kirjaudu' : 'Tallenna pääsyavain tähän koneeseen'}: anna PIN-koodi.</p>
            <span className="sd-pin" aria-label="PIN-koodi kirjoitettu">● ● ● ● ● ●</span>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('desktop')}>OK</button>
          </div>
        ) : (
          <div className="sd-os-do">
            <span className="sd-keyicon"><Icon name="key" /></span>
            <p>{assert ? 'Aseta turva-avain ja kosketa sitä.' : 'Aseta turva-avain USB-porttiin ja kosketa sitä. Avain kysyy oman PIN-koodinsa.'}</p>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('key')}>Simuloi: kosketa avainta</button>
          </div>
        )}
        {os.purpose === 'verify' ? (
          <button type="button" className="sd-simbtn sd-os-fail" data-testid="os-fail" onClick={() => set((p) => ({os: null, flow: {...p.flow!, step: 'failed'}}))}>Simuloi: Habitat ei hyväksy vahvistusta</button>
        ) : null}
        <div className="sd-os-foot">
          {assert && os.stage !== 'phone' ? (
            <button type="button" className="sd-os-link" data-testid="os-other" onClick={() => pick('phone')}>Käytä toista laitetta</button>
          ) : !assert && os.stage !== 'choose' && mac ? (
            <button type="button" className="sd-os-link" onClick={() => pick('choose')}>Muu tapa</button>
          ) : <span />}
          <button type="button" className="sd-os-cancel" data-testid="os-cancel" onClick={() => set(cancelOs)}>Peruuta</button>
        </div>
      </div>
    </div>
  );
}

// ---------- The confirmation (both directions) ----------

/** What the ask says, whether it sits in a modal (1) or in the card (2). */
function AskBody({heading}: {heading: (text: string) => ReactNode}) {
  const {s, set} = use();
  const f = s.flow!;
  const k = target(s);
  const verify = needVerify(s);
  const close = () => set(() => ({flow: null}));
  if (f.step === 'create-cancelled') {
    return (
      <>
        {heading('Uutta pääsyavainta ei luotu')}
        <p>Vahvistus on voimassa klo {AGO.now.until} asti, joten voit yrittää heti uudelleen ilman uutta vahvistusta.</p>
        <div className="sd-modal-actions">
          <ControlButton size="page" variant="secondary" data-testid="reverify-cancel" onPress={close}>Sulje</ControlButton>
          <ControlButton size="page" variant="primary" data-testid="create-retry" onPress={() => set((p) => ({flow: {...p.flow!, step: 'create'}, os: {purpose: 'add', stage: where(p) === 'mac' ? 'choose' : 'hello'}}))}>Yritä uudelleen</ControlButton>
        </div>
      </>
    );
  }
  const problem = f.step === 'cancelled'
    ? <InlineNotice tone="warning" data-testid="reverify-cancelled" title="Vahvistus keskeytyi" description={`Mitään ei muutettu.${k ? ` ${k.name} on yhä listassa.` : ''}`} />
    : f.step === 'failed'
      ? <InlineNotice tone="danger" data-testid="reverify-failed" title="Vahvistus ei mennyt läpi" description="Habitat ei hyväksynyt pääsyavainta, joten mitään ei muutettu. Yritä uudelleen samalla tai toisella pääsyavaimella." />
      : null;
  if (f.action === 'add') {
    return (
      <>
        {heading('Vahvista ensin pääsyavaimella')}
        <p className="sd-why" data-testid="reverify-why">{WHY}</p>
        <ol className="sd-steps">
          <li>Vahvista pääsyavaimella, jonka sinulla jo on.</li>
          <li>Valitse, mihin uusi pääsyavain tallennetaan.</li>
        </ol>
        {problem}
        <div className="sd-modal-actions">
          <ControlButton size="page" variant="secondary" data-testid="reverify-cancel" onPress={close}>Peruuta</ControlButton>
          <ControlButton size="page" variant="primary" data-testid="reverify-go" onPress={() => set(go)}>{f.step === 'ask' ? 'Vahvista ja jatka' : 'Yritä uudelleen'}</ControlButton>
        </div>
      </>
    );
  }
  const self = k!.id === s.sessionKey;
  return (
    <>
      {heading(`Poistetaanko ${k!.name}?`)}
      <p>Tällä pääsyavaimella ei voi enää kirjautua, ja sillä kirjautuneet selaimet kirjautuvat ulos.{self ? ' Tämä selain kirjautui tällä avaimella, joten kirjaudut ulos myös täältä.' : ''} Laitteeseen jäävän avaimen voit poistaa laitteen omista asetuksista.</p>
      {s.keys.length === 2 ? <p><strong>Tämän jälkeen sinulla on vain yksi laite.</strong></p> : null}
      {verify ? <p className="sd-why" data-testid="reverify-why">{WHY}</p> : null}
      {problem}
      <div className="sd-modal-actions">
        <ControlButton size="page" variant="secondary" data-testid="reverify-cancel" onPress={close}>Peruuta</ControlButton>
        <ControlButton size="page" variant="danger" data-testid="reverify-go" onPress={() => set(go)}>{!verify ? 'Poista' : f.step === 'ask' ? 'Vahvista ja poista' : 'Yritä uudelleen'}</ControlButton>
      </div>
    </>
  );
}

/** Direction 1: Habitat's own modal, kept inside the simulated window. */
function AskModal() {
  const {s, set} = use();
  const layer = useContext(PortalC);
  const f = s.flow;
  const open = Boolean(f && f.step !== 'create' && layer);
  return (
    <ModalOverlay className="ah-overlay" isDismissable={!s.os} isKeyboardDismissDisabled={Boolean(s.os)} isOpen={open}
      UNSTABLE_portalContainer={layer ?? undefined} onOpenChange={(o) => { if (!o) set(() => ({flow: null})); }}>
      <Modal className="ah-modal">
        <AriaDialog className="ah-dialog" role={f?.action === 'revoke' ? 'alertdialog' : 'dialog'} aria-label="Vahvistus" data-testid="reverify-modal">
          <div className="sd-modal-body">{open ? <AskBody heading={(t) => <Heading slot="title">{t}</Heading>} /> : null}</div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Direction 2: the same content as a row inside the card. */
function AskInline() {
  const {s} = use();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { reveal(ref.current); }, []);
  return (
    <div className="s-row sd-inline" ref={ref} data-testid="reverify-inline" data-tone={s.flow!.action === 'revoke' ? 'danger' : 'accent'} role="group" aria-label="Vahvistus">
      <AskBody heading={(t) => <p><strong>{t}</strong></p>} />
    </div>
  );
}

// ---------- Habitat ----------

function Rail() {
  const {set, toast} = use();
  const status = connectionStatus('live' as never, 'confirmed');
  return (
    <WorkspaceRail collapsed={false} serverLabel="habitat" connectionLabel={status.label} connectionTone={status.tone}
      sessionActions={<AccountShelf profile={{name: DISPLAY, email: '', avatar_url: ''}}
        onSettings={noop} onLogout={() => set(() => ({scene: 'signedout', os: null, flow: null}))} />}
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={() => toast('Työtilan luonti ei ole tässä demossa.')} onToggle={noop} onFilter={noop} onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes what the rail draws here.
      {...({} as any)} />
  );
}

/** Scroll the simulated window (not the review page) so `el` is in view. */
function reveal(el: HTMLElement | null) {
  let box = el?.parentElement ?? null;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
  if (!el || !box || box === document.documentElement || box === document.body) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 16;
  box.scrollTop = Math.max(0, top);
}

function SignInCard() {
  const {s, dir, set} = use();
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { reveal(head.current); }, [s.scn]);
  const [rename, setRename] = useState<Passkey | null>(null);
  const [draft, setDraft] = useState('');
  const last = s.keys.length === 1;
  const link = s.session === 'link';
  const inline = dir === 1 && s.flow && s.flow.step !== 'create';
  const busy = Boolean(s.flow || s.os);
  return (
    <>
      <h3 className="s-h3" ref={head}>Kirjautuminen</h3>
      <Surface pad="none" divided className="s-card" data-testid="signin-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Laitteet ja pääsyavaimet</strong>
            <span className="s-desc">Kirjaudut tilille {ACCOUNT} pääsyavaimella; salasanaa ei ole. {SYNC_LINE}</span></div>
          <div className="s-val"><Button data-testid="passkey-add" size="row" variant="secondary" label="Lisää pääsyavain" isDisabled={link || busy} onPress={() => set(startAdd)} /></div>
        </div>
        {link ? (
          <div className="s-row sd-inline" data-tone="accent">
            <InlineNotice tone="info" data-testid="link-notice" title="Tämä selain on kirjautunut laitelinkillä"
              description="Toiselta laitteelta siirretty kirjautuminen ei riitä pääsyavainten lisäämiseen tai poistamiseen. Kirjaudu tällä koneella pääsyavaimella, esimerkiksi puhelimella; sen jälkeen voit myös tallentaa avaimen tähän koneeseen."
              actions={[{label: 'Kirjaudu pääsyavaimella', testId: 'link-signin', onPress: () => set(() => ({os: {purpose: 'signin', stage: 'phone'}}))}]} />
          </div>
        ) : null}
        {s.offer ? (
          <div className="s-row sd-inline" data-tone="accent">
            <InlineNotice tone="info" data-testid="offer-save" title="Tallennetaanko pääsyavain myös tähän koneeseen?"
              description="Kirjauduit puhelimella. Kun tällä koneella on oma pääsyavain, seuraava kirjautuminen on yksi PIN tai kosketus ilman puhelinta."
              actions={[
                {label: 'Tallenna tähän koneeseen', testId: 'offer-yes', onPress: () => set(startAdd)},
                {label: 'Ei nyt', testId: 'offer-no', onPress: () => set(() => ({offer: false}))},
              ]} />
          </div>
        ) : null}
        {s.done ? <div className="s-row"><p className="s-desc sd-done-line" data-testid="done-line" role="status"><Icon name="check" />{s.done}</p></div> : null}
        {inline && s.flow!.action === 'add' ? <AskInline /> : null}
        {s.keys.map((k) => {
          const mine = k.id === s.sessionKey;
          return (
            <Fragment key={k.id}>
              <div className={`s-row s-marked sd-key${k.fresh ? ' sd-fresh' : ''}`} data-testid={`passkey-${k.id}`}>
                <span className="sd-key-name">
                  <span className="sd-key-icon" aria-hidden="true"><Icon name={KIND[k.kind].icon} /></span>
                  <strong>{k.name}{mine ? <span className="sd-badge">{link ? 'tämä istunto · laitelinkin kautta' : 'tämä istunto'}</span> : null}</strong>
                </span>
                <span className="sd-key-kind">{KIND[k.kind].kind}</span>
                <span className="sd-key-date">Lisätty {k.added} · viimeksi käytetty {k.used}</span>
                <span className="sd-key-actions">
                  <ControlButton size="row" variant="quiet" aria-label={`Nimeä ${k.name} uudelleen`} data-testid={`passkey-rename-${k.id}`} isDisabled={busy} onPress={() => { setDraft(k.name); setRename(k); }}><Icon name="pencil" /></ControlButton>
                  <ControlButton size="row" variant="quiet" className="sd-del" aria-label={`Poista ${k.name}`} data-testid={`passkey-remove-${k.id}`} isDisabled={last || link || busy}
                    tooltip={last ? 'Viimeistä pääsyavainta ei voi poistaa' : link ? 'Vaatii pääsyavaimella kirjautumisen' : undefined}
                    onPress={() => set(() => ({flow: {action: 'revoke', target: k.id, step: 'ask'}, done: ''}))}><Icon name="trash" /></ControlButton>
                </span>
              </div>
              {inline && s.flow!.target === k.id ? <AskInline /> : null}
            </Fragment>
          );
        })}
        {last ? <p className="s-desc sd-last" data-testid="last-guard">Viimeistä pääsyavainta ei voi poistaa täältä, koska tilille ei sen jälkeen pääsisi ilman palvelimen pääkäyttäjää. Lisää ensin toinen pääsyavain.</p> : null}
        <div className="s-row">
          <div className="s-lbl"><strong>Jos kaikki laitteet katoavat</strong>
            <span className="s-desc">Viimeinen keino: palvelimen pääkäyttäjä tekee päätteessä kertakäyttölinkin, jolla lisätään uusi pääsyavain: <code>{LINK_CMD}</code></span></div>
        </div>
      </Surface>
      {dir === 0 ? <AskModal /> : null}
      <ModalOverlay className="ah-overlay" isDismissable isOpen={Boolean(rename)} onOpenChange={(o) => { if (!o) setRename(null); }}>
        <Modal className="ah-modal">
          <AriaDialog className="ah-dialog" aria-label="Nimeä laite">
            <Heading slot="title">Nimeä laite</Heading>
            <p>Nimi näkyy vain sinulle tässä listassa. Uudelleennimeäminen ei vaadi vahvistusta.</p>
            <TextField data-testid="rename-field" label="Nimi" value={draft} onChange={setDraft} />
            <div className="ah-dialog-actions">
              <ControlButton size="page" variant="secondary" slot="close">Peruuta</ControlButton>
              <ControlButton size="page" variant="primary" data-testid="rename-save" isDisabled={!draft.trim()}
                onPress={() => { const id = rename!.id; set((p) => ({keys: p.keys.map((k) => (k.id === id ? {...k, name: draft.trim()} : k))})); setRename(null); }}>Tallenna</ControlButton>
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

function SettingsView() {
  const {set, toast} = use();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Production draws Tili's first card; the round's card goes right after it.
    const find = () => {
      const card = host.current?.querySelector('.s-main > .s-card');
      if (!card) return false;
      let el = card.nextElementSibling as HTMLElement | null;
      if (!el?.classList.contains('sd-slot')) { el = document.createElement('div'); el.className = 'sd-slot'; card.after(el); }
      setSlot(el);
      return true;
    };
    if (find()) return;
    const o = new MutationObserver(() => { if (find()) o.disconnect(); });
    if (host.current) o.observe(host.current, {childList: true, subtree: true});
    return () => o.disconnect();
  }, []);
  return (
    <div className="ah-settings-layer" data-testid="settings-layer" ref={host}>
      <div className="ah-state">
        <AccountSettings profile={{name: DISPLAY, email: '', avatar_url: ''}} name={DISPLAY} csrf="prototype"
          routeSection="tili" onNavigate={(p) => { if (!p.includes('/tili')) toast('Muut osiot eivät ole tässä demossa.'); }}
          onClose={() => toast('Etusivu ei ole tässä demossa.')} onLogout={() => set(() => ({scene: 'signedout', os: null, flow: null}))} />
      </div>
      {slot ? createPortal(<SignInCard />, slot) : null}
    </div>
  );
}

function SignedOut() {
  const {s, set} = use();
  return (
    <div className="sd-page" data-testid="signedout-page">
      <div className={`ah-onboarding-frame ${frame.frame}`}>
        <div className={frame.identity}>
          <strong>Open Habitat</strong>
          <span aria-hidden="true" className={frame.divider} />
          <span className={frame.host}>{HOST}</span>
        </div>
        <div className={frame.step}><div className={frame.card}>
          <div className="sd-signedout">
            <header className="sd-head"><p className="eyebrow">Kirjaudu sisään</p><h1>Kirjauduit ulos</h1></header>
            <InlineNotice tone="info" title={`Poistit pääsyavaimen ${KIND.mac.name}`}
              description="Tämä selain oli kirjautunut sillä, joten kirjautuminen päättyi. Kirjaudu toisella pääsyavaimella, esimerkiksi puhelimella." />
            <p>Avain voi olla yhä tallessa Macin iCloud-avainnipussa, mutta Habitat ei enää hyväksy sitä. Sen voi poistaa macOS:n salasana-asetuksista.</p>
            <div className="sd-actions">
              <Button data-testid="signedout-signin" size="page" label="Kirjaudu toisella laitteella" isDisabled={Boolean(s.os)} onPress={() => set(() => ({os: {purpose: 'signin', stage: 'phone'}}))} />
            </div>
          </div>
        </div></div>
      </div>
    </div>
  );
}

function Stage() {
  const {s} = use();
  if (s.scene === 'signedout') return <div className="sd-solo"><Browser url={`${HOST}/sign-in`}><SignedOut /></Browser></div>;
  return (
    <div className="sd-solo">
      <Browser url={`${HOST}/settings/tili`}>
        <div className="sd-shell">
          <StatusBellProvider items={[]}>
            <AppShell mobileTitle="" rail={<Rail />} main={<SettingsView />} />
          </StatusBellProvider>
        </div>
      </Browser>
    </div>
  );
}

// ---------- The guide ----------

function hint(s: S, dir: number): string {
  const where2 = dir === 0 ? 'Habitatin ikkunassa' : 'kortissa rivin alla';
  if (s.os) {
    if (s.os.purpose === 'verify') return 'Selaimen oma ikkuna kysyy pääsyavainta. Se sanoo "Kirjaudu", koska selain ei erottele vahvistusta kirjautumisesta. Vahvista, peruuta tai simuloi hylätty vahvistus.';
    if (s.os.purpose === 'signin') return 'Tällä koneella ei ole omaa pääsyavainta, joten selain tarjoaa puhelinta. Simuloi puhelimen vahvistus.';
    if (s.os.stage === 'choose') return s.flow?.verified ? 'Vahvistus meni läpi, ja lisäys jatkui suoraan selaimen luontikysymykseen. Valitse, mihin uusi avain tallennetaan (esimerkiksi turva-avain).' : 'Selain kysyy suoraan, mihin uusi avain tallennetaan: vahvistusta ei tarvittu. Tämä Mac on harmaana, koska sillä on jo avain.';
    return 'Vahvista selaimen ikkunassa.';
  }
  if (s.scene === 'signedout') return 'Poistit avaimen, jolla tämä selain oli kirjautunut, joten kirjauduit ulos. Kirjaudu takaisin puhelimella.';
  const f = s.flow;
  if (f) {
    if (f.step === 'cancelled') return `Peruit selaimen ikkunan. Mitään ei muutettu, ja vahvistus odottaa ${where2}. Yritä uudelleen tai peruuta.`;
    if (f.step === 'failed') return 'Habitat hylkäsi vahvistuksen (esimerkiksi se vanheni tai avain oli juuri poistettu). Yritä uudelleen.';
    if (f.step === 'create-cancelled') return 'Peruit uuden avaimen luonnin. Vahvistus on yhä voimassa, joten uusi yritys menee suoraan selaimen ikkunaan.';
    if (f.action === 'add') return `Viimeisestä vahvistuksesta on yli 10 minuuttia. Habitat kertoo syyn ${where2}; Vahvista ja jatka avaa selaimen ikkunan.`;
    return needVerify(s) ? `Yli 10 minuuttia: poiston vahvistus kertoo ${where2} myös, miksi pääsyavainta kysytään. Vahvista ja poista avaa selaimen ikkunan.` : `Alle 10 minuuttia: poisto kysyy vain "Poistetaanko?" ${where2}, ei pääsyavainta.`;
  }
  switch (s.scn) {
    case 'add': return s.done ? 'Avain lisätty. Vaihda vasemmalta viimeisin vahvistus ja kokeile uudelleen, tai siirry seuraavaan tilanteeseen.' : needVerify(s) ? 'Viimeisin vahvistus 3 h sitten. Napsauta Lisää pääsyavain.' : 'Viimeisin vahvistus alle 10 min sitten. Napsauta Lisää pääsyavain: selain kysyy suoraan, mihin avain tallennetaan.';
    case 'revoke-other': return s.done ? 'Poistettu. Seuraavat muutokset klo 14.20 asti eivät kysy vahvistusta.' : 'Poista Työpöytäkone roskakorista. Kokeile myös perumista ja hylättyä vahvistusta.';
    case 'revoke-self': return 'Poista MacBook Air, jolla tämä selain on kirjautunut: poisto kirjaa ulos.';
    case 'last': return 'Vain yksi pääsyavain: poisto on estetty jo ennen vahvistusta, koska vahvistus ei muuttaisi lopputulosta. Lisäys toimii kuten ennenkin.';
    default: return s.offer ? 'Kirjauduit puhelimella juuri nyt, joten avaimen tallentaminen tähän koneeseen ei kysy uutta vahvistusta.' : s.session === 'link' ? 'Tämä Windows-kone on kirjautunut MacBookin laitelinkillä (QR). Lisäys ja poisto ovat pois käytöstä; kortti kertoo miksi ja tarjoaa kirjautumista pääsyavaimella.' : 'Valmis: tällä koneella on nyt oma avain.';
  }
}

function Guide({restart}: {restart: () => void}) {
  const {s, dir, set} = use();
  const choose = (scn: Scn) => set((p) => scenario(scn, p.pick, p.seen));
  const setAgo = (pick: 'recent' | 'old') => set((p) => ({...scenario(p.scn, pick, p.seen)}));
  const link = s.scn === 'link';
  const state = link
    ? (s.session === 'link' ? 'Laitelinkillä tullut istunto ei peri vahvistusta toiselta laitteelta, joten valinnalla ei ole tässä merkitystä.' : 'Kirjauduit juuri pääsyavaimella: muutokset etenevät suoraan klo 14.20 asti.')
    : s.ago === 'now' ? `Vahvistit juuri: lisäys ja poisto etenevät suoraan klo ${AGO.now.until} asti.`
      : s.ago === 'recent' ? `Alle 10 minuuttia (klo ${AGO.recent.at}): lisäys ja poisto etenevät suoraan.`
        : `Yli 10 minuuttia (klo ${AGO.old.at}): Habitat pyytää ensin vahvistamaan pääsyavaimella.`;
  return (
    <aside className="sd-guide" data-testid="guide" aria-label="Demon tilanteet">
      <div className="sd-guide-sec">
        <p className="sd-guide-kicker">Viimeisin vahvistus</p>
        <div className="sd-ago" role="group" aria-label="Viimeisin vahvistus">
          <button type="button" data-testid="guide-ago-recent" aria-pressed={s.pick === 'recent'} disabled={link} onClick={() => setAgo('recent')}>{AGO.recent.label}</button>
          <button type="button" data-testid="guide-ago-old" aria-pressed={s.pick === 'old'} disabled={link} onClick={() => setAgo('old')}>{AGO.old.label}</button>
        </div>
        <p className="sd-ago-state" data-testid="guide-ago-state">{state}</p>
      </div>
      <p className="sd-guide-kicker">Tilanne</p>
      <ol>
        {SCNS.map(([scn, label], i) => {
          const st = scn === s.scn ? 'current' : s.seen.includes(scn) ? 'done' : 'next';
          return (
            <li key={scn} data-state={st} aria-current={st === 'current' ? 'step' : undefined}>
              <button type="button" data-testid={`guide-scn-${scn}`} onClick={() => choose(scn)}><span className="sd-gdot">{st === 'done' ? '✓' : i + 1}</span>{label}</button>
            </li>
          );
        })}
      </ol>
      <div className="sd-next" data-testid="guide-hint" role="status">
        <p className="sd-guide-kicker">Seuraava askel</p>
        <p>{hint(s, dir)}</p>
      </div>
      <button type="button" className="sd-restart" data-testid="restart" onClick={restart}><Icon name="refresh" /> Aloita alusta</button>
    </aside>
  );
}

// ---------- Review chrome ----------

const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'habitat', administrator: true, version: '0.9.0'});
  if (path === '/api/v1/account/git-identity') return json({schema_version: 1, name: '', email: '', source: '~/.gitconfig', suggested_name: DISPLAY, suggested_email: 'aino@example.org', emails: []});
  if (path === '/api/v1/account/agent-instructions') return json({schema_version: 1, web_identity_id: 'wid_prototype', exists: false, version: null, content: '', modified: null, claude: 'none'});
  if (path === '/api/v1/pi/models') return json({schema_version: 1, catalog_status: 'native_cached', models: []});
  return new Response('', {status: 404});
};

function App({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [s, setS] = useState<S>(fresh);
  const [note, setNote] = useState('');
  const [gen, setGen] = useState(0);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 4000); return () => clearTimeout(id); }, [note]);
  const set = (fn: (s: S) => Partial<S>) => setS((p) => ({...p, ...fn(p)}));
  const restart = () => { setS(fresh()); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, set, toast: setNote}}>
      <div className={`sd-review variant-${direction}`} data-direction={direction}>
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <span className="rq-state">Simuloitu: ei verkkoa, nimet ja osoitteet keksittyjä. Kello on {DAY} klo 14.10.</span>
          <ol className="rq-lines" data-testid="direction-lines">
            {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
          </ol>
          <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
        </header>
        <div className="sd-body">
          <Guide restart={restart} />
          <main className="sd-stage" key={gen}>
            <PiModelsProvider enabled={false}>
              <MemoryRouter initialEntries={['/settings/tili']}>
                <Stage />
              </MemoryRouter>
            </PiModelsProvider>
          </main>
        </div>
        {note ? <p className="rq-toast" role="status" data-testid="rq-toast">{note}</p> : null}
      </div>
    </C.Provider>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// Keep the shared reference wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
