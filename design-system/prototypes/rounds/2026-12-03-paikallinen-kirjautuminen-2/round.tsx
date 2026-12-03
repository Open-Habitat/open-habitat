import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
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
import {
  ADD_AT, ADD_CODE, ADD_CODE_TRIES, ADD_CODE_UNTIL, ADD_LINK, ADD_LINK_UNTIL, checkName, HOST, INSTALL_AT, INSTALL_CMD,
  INSTALL_LINK, INSTALL_UNTIL, KIND, type Kind, LINK_CMD, type Passkey, PROMPT, RECOVER_AT, RECOVER_DAY, RECOVER_LINK,
  RECOVER_UNTIL, SSH_USER, SUGGEST, SYNC_LINE,
} from './text';
import './round.css';

export const title = 'Paikallinen kirjautuminen 2: laitteiden ja avainten lisääminen';
export const check = {
  ready: '[data-testid="term-window"]',
  clicks: [
    ['[data-testid="term-link"]', '[data-testid="name-suggest-0"]', '[data-testid="create-passkey"]', '[data-testid="os-touch"]', '[data-testid="os-confirm"]', '[data-testid="backup-phone"]', '[data-testid="add-qr"]', '[data-testid="phone-create"]', '[data-testid="phone-sheet-confirm"]', '[data-testid="backup-done"]', '[data-testid="guide-step-6"]', '[data-testid="phone-add-open"]', '[data-testid="add-open-desktop"]', '[data-testid="desktop-create"]', '[data-testid="os-confirm"]'],
    ['[data-testid="guide-step-3"]', '[data-testid="backup-phone"]', '[data-testid="os-qr"]', '[data-testid="phone-sheet-confirm"]', '[data-testid="backup-done"]', '[data-testid="guide-step-6"]', '[data-testid="desktop-signin"]', '[data-testid="os-qr"]', '[data-testid="phone-sheet-confirm"]', '[data-testid="offer-desktop-yes"]', '[data-testid="os-confirm"]', '[data-testid="guide-step-8"]'],
    ['[data-testid="guide-step-5"]', '[data-testid="passkey-add"]', '[data-testid="phone-have-code"]', '[data-testid="phone-code-auto"]', '[data-testid="phone-create"]', '[data-testid="phone-sheet-confirm"]', '[data-testid="guide-step-6"]', '[data-testid="phone-add-open"]', '[data-testid="desktop-have-code"]', '[data-testid="desktop-code-wrong"]', '[data-testid="desktop-code-auto"]', '[data-testid="desktop-create"]', '[data-testid="os-confirm"]'],
  ],
};

// proto-local-sign-in, round 2. Round 1's direction 1 (Linkki) is settled:
// the install prints a one-time link, the owner picks a Linux account name
// (prefilled from the SSH user, collision shown and fixed), gives a display
// name and creates a passkey; root's `open-habitat host sign-in-link`
// recovers. The maintainer then asked whether other devices can be added and
// to riff on adding more keys. This round walks through that: a backup
// device offered right after the first passkey, the home-page nudge, a phone,
// another computer, a security key, synced passkeys, and Settings ›
// Kirjautuminen. The picker's axis is how a new device is added:
//   1 · Kirjautuneelta laitteelta  a signed-in device shows a QR code and a
//                                  10-minute one-use link; the new device
//                                  opens it and creates its passkey.
//   2 · Uudelta laitteelta         the new device signs in with the browser's
//                                  own cross-device sign-in (QR, the phone's
//                                  passkey, Bluetooth proximity) and then
//                                  saves its own passkey. Habitat issues no
//                                  add-device secret of its own.
//   3 · Lisäyskoodi                a signed-in device shows a 6-digit code
//                                  (5 minutes, 5 tries) that is typed into
//                                  the new device's sign-in page.
// Shared: the terminal, the setup pages (production OnboardingFrame classes,
// Button, TextField), the simulated browser/OS passkey dialog, the phone, the
// Habitat shell (AppShell, WorkspaceRail, AccountShelf) and Settings › Tili
// (AccountSettings) with the round's Kirjautuminen card portalled in.
// Nothing is fetched: /api answers are synthetic.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['1 · Lisäyslinkki', '2 · Puhelimella', '3 · Koodi'];
const LINES = [
  '1 · Lisäyslinkki: laite, jolla olet jo sisällä, näyttää QR-koodin ja 10 minuutin kertakäyttölinkin; uusi laite avaa sen ja luo oman pääsyavaimen.',
  '2 · Puhelimella (suositus): uusi laite kirjautuu selaimen omalla "käytä toista laitetta" -toiminnolla puhelimen pääsyavaimella ja tallentaa sitten oman avaimen; Habitat ei tee omaa lisäyslinkkiä tai -koodia.',
  '3 · Koodi: laite, jolla olet jo sisällä, näyttää 6-numeroisen koodin (5 min), joka kirjoitetaan uuden laitteen kirjautumissivulle.',
];
const RECOMMEND = 'Suositus: 2 · Puhelimella. Se ei lisää Habitatiin uutta salaisuutta, jonka voisi kalastella tai joka voisi vuotaa: selain vaatii puhelimen olevan fyysisesti lähellä (Bluetooth), eikä kukaan voi houkutella omistajaa lukemaan koodia ääneen tai lähettämään linkkiä. Synkronoidut pääsyavaimet hoitavat saman tilin laitteet ilman mitään lisäämistä. Hinta: ilman puhelinta tai turva-avainta uusi kone tarvitsee pääkäyttäjän linkin.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Scene = 'install' | 'setup' | 'backup' | 'home' | 'phone' | 'desktop' | 'key' | 'settings' | 'recover-term' | 'recover' | 'signin' | 'expired' | 'used' | 'nopasskey';
type Purpose = 'create' | 'signin' | 'add' | 'recover';
type Stage = 'choose' | 'touch' | 'hello' | 'key' | 'phone';
type Where = 'mac' | 'desktop';
type Os = {purpose: Purpose; stage: Stage; where: Where} | null;
type S = {
  scene: Scene;
  account: string;
  display: string;
  keys: Passkey[];
  nextId: number;
  os: Os;
  ran: boolean;
  recoverStage: 'key' | 'revoke';
  revoke: number[];
  first: boolean;
  seen: number[];
  /** The signed-in device whose Settings shows the add panel (1 and 3). */
  addOpen: 'mac' | 'phone' | null;
  /** What the add panel has seen arrive. */
  addDone: Kind | null;
  phoneStage: 'idle' | 'code' | 'page' | 'sheet' | 'done';
  phoneMode: 'add-self' | 'approve' | 'host';
  desktopStage: 'signin' | 'code' | 'add' | 'home';
  desktopOffer: boolean;
  codeTries: number;
  nudgeOff: boolean;
  backupPhone: boolean;
};
const DAY = '3.12.2026';
const fresh = (): S => ({
  scene: 'install', account: SSH_USER, display: '', keys: [], nextId: 1, os: null, ran: false,
  recoverStage: 'key', revoke: [], first: false, seen: [1], addOpen: null, addDone: null,
  phoneStage: 'idle', phoneMode: 'add-self', desktopStage: 'signin', desktopOffer: false, codeTries: 0,
  nudgeOff: false, backupPhone: false,
});
const key = (id: number, kind: Kind, used = 'tänään'): Passkey => ({id, kind, name: KIND[kind].name, added: DAY, used});
/** The owner as the earlier steps would have left them, for jumping ahead. */
function seeded(kinds: Kind[]): Partial<S> {
  return {account: 'aino-habitat', display: 'Aino Virtanen', keys: kinds.map((k, i) => key(i + 1, k, i === 0 ? 'tänään' : DAY)), nextId: kinds.length + 1};
}
function addKey(p: S, kind: Kind): Partial<S> {
  const k: Passkey = {id: p.nextId, kind, name: KIND[kind].name, added: p.scene === 'recover' ? '9.2.2027' : 'tänään', used: 'juuri nyt', fresh: true};
  return {keys: [...p.keys.map((x) => ({...x, fresh: false})), k], nextId: p.nextId + 1};
}
const has = (s: S, kind: Kind) => s.keys.some((k) => k.kind === kind);
const used = (p: S, kind: Kind) => p.keys.map((k) => (k.kind === kind ? {...k, used: 'juuri nyt'} : k));
const KIND_OF: Record<Exclude<Stage, 'choose'>, Kind> = {touch: 'mac', hello: 'desktop', key: 'key', phone: 'phone'};

type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);
const STEP: Record<Scene, number> = {install: 1, setup: 2, backup: 3, home: 4, phone: 5, desktop: 6, key: 7, settings: 8, 'recover-term': 9, recover: 9, signin: 10, expired: 10, used: 10, nopasskey: 10};
const phoneVisible = (s: S) => s.scene === 'phone' || s.scene === 'desktop' || (s.scene === 'backup' && s.backupPhone);

// ---------- Simulated surfaces ----------

/** Deterministic QR-like pattern with the three finder squares. */
function Qr({seed, size = 132, testId, onPress, label = 'Skannaa QR-koodi puhelimella'}: {seed: number; size?: number; testId?: string; onPress?: () => void; label?: string}) {
  const n = 25;
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const cells: ReactNode[] = [];
  const finder = (r: number, c: number) => [[0, 0], [0, n - 7], [n - 7, 0]].some(([fr, fc]) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7);
  const finderOn = (r: number, c: number) => {
    for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      const a = r - fr, b = c - fc;
      if (a >= 0 && a < 7 && b >= 0 && b < 7) return a === 0 || a === 6 || b === 0 || b === 6 || (a >= 2 && a <= 4 && b >= 2 && b <= 4);
    }
    return false;
  };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const on = finder(r, c) ? finderOn(r, c) : rnd() > 0.52;
    if (on) cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width={1.02} height={1.02} />);
  }
  const svg = (
    <svg viewBox={`0 0 ${n + 4} ${n + 4}`} width={size} height={size} role="img" aria-label="QR-koodi" className="sd-qr">
      <rect width={n + 4} height={n + 4} fill="#fff" />
      <g fill="#111">{cells}</g>
    </svg>
  );
  return onPress ? <button type="button" className="sd-qr-btn" data-testid={testId} onClick={onPress} aria-label={label} title="Napsauta: simuloi puhelimen kameraa">{svg}</button> : svg;
}

function Terminal({children}: {children: ReactNode}) {
  return (
    <section className="sd-term" data-testid="term-window" aria-label="Pääte (simuloitu SSH-istunto)">
      <header><span className="sd-dots" aria-hidden="true"><i /><i /><i /></span><span>{`${SSH_USER}@habitat: ~ — ssh`}</span></header>
      <div className="sd-term-body">{children}</div>
    </section>
  );
}

function Browser({url, children, where = 'mac', testId = 'browser-window'}: {url: string; children: ReactNode; where?: Where; testId?: string}) {
  const {s} = use();
  return (
    <section className={`sd-browser sd-browser-${where}`} data-testid={testId} aria-label={`Selain, ${where === 'mac' ? KIND.mac.name : KIND.desktop.name} (simuloitu)`}>
      <header>
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="sd-device"><Icon name={where === 'mac' ? 'laptop' : 'devices'} />{where === 'mac' ? KIND.mac.name : `${KIND.desktop.name} (Windows)`}</span>
        <span className="sd-url"><Icon name="lock" /><span>{url}</span></span>
      </header>
      <div className="sd-viewport">
        {children}
        {s.os && s.os.where === where ? <OsDialog /> : null}
      </div>
    </section>
  );
}

function PageFrame({children, route, at}: {children: ReactNode; route?: string[]; at?: number}) {
  return (
    <div className="sd-page">
      <div className={`ah-onboarding-frame ${frame.frame}`}>
        <div className={frame.identity}>
          <strong>Open Habitat</strong>
          <span aria-hidden="true" className={frame.divider} />
          <span className={frame.host}>{HOST}</span>
        </div>
        {route ? (
          <div className={frame.map}>
            <nav className={frame.route} aria-label="Vaiheet">
              <p className={frame.kicker}>Käyttöönotto</p>
              <ol>
                {route.map((label, i) => {
                  const state = i === at ? 'current' : i < (at ?? 0) ? 'done' : 'next';
                  return (
                    <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                      <span className={frame.dot} aria-hidden="true">{state === 'done' ? <Icon name="check" /> : i + 1}</span>
                      <span className={frame.label}><strong>{label}</strong><small>{state === 'current' ? 'Nyt' : state === 'done' ? 'Valmis' : 'Seuraavaksi'}</small></span>
                    </li>
                  );
                })}
              </ol>
            </nav>
            <div className={frame.step}><div className={frame.card}>{children}</div></div>
          </div>
        ) : (
          <div className={frame.step}><div className={frame.card}>{children}</div></div>
        )}
      </div>
    </div>
  );
}

// ---------- The browser/OS passkey dialog ----------

/** What a finished passkey ceremony leaves behind, by purpose. */
function complete(p: S, kind: Kind): Partial<S> {
  const os = p.os!;
  if (os.purpose === 'signin') {
    if (os.where === 'desktop') return {os: null, keys: used(p, kind), desktopStage: 'home', desktopOffer: !has(p, 'desktop')};
    return {os: null, keys: used(p, kind), scene: 'home', first: false};
  }
  const added = addKey(p, kind);
  if (os.purpose === 'recover') return {os: null, ...added, recoverStage: 'revoke', revoke: p.keys.map((k) => k.id)};
  if (os.purpose === 'create') return {os: null, ...added, scene: 'backup'};
  if (os.where === 'desktop') return {os: null, ...added, desktopStage: 'home', desktopOffer: false, addDone: kind};
  return {os: null, ...added, addDone: kind};
}

function OsDialog() {
  const {s, set} = use();
  const os = s.os!;
  const signin = os.purpose === 'signin';
  const verb = signin ? 'Kirjaudu sivustolle' : 'Luo pääsyavain sivustolle';
  const finish = (kind: Kind) => set((p) => complete(p, kind));
  const pick = (stage: Stage) => set(() => ({os: {...os, stage}}));
  const mac = os.where === 'mac';
  const qr = () => set(() => ({phoneStage: 'sheet', phoneMode: signin ? 'approve' : 'add-self'}));
  return (
    <div className="sd-os-scrim">
      <div className="sd-os" role="dialog" aria-label={`${verb} ${HOST}`} data-testid="os-dialog" data-os={mac ? 'mac' : 'windows'}>
        <p className="sd-os-src">{mac ? 'Selaimen ja macOS:n ikkuna' : 'Selaimen ja Windowsin ikkuna'} · simuloitu</p>
        <h3>{verb} <b>{HOST}</b></h3>
        <p className="sd-os-acct">{signin ? s.account : `Tili: ${s.account}`}</p>
        {os.stage === 'choose' ? (
          <>
            <p>Mihin pääsyavain tallennetaan?</p>
            <div className="sd-os-list">
              {mac
                ? <button type="button" data-testid="os-touch" onClick={() => pick('touch')}><Icon name="laptop" /><span><b>Tämä Mac</b><small>Touch ID · iCloud-avainnippu, näkyy myös saman Apple ID:n laitteilla</small></span></button>
                : <button type="button" data-testid="os-hello" onClick={() => pick('hello')}><Icon name="shield" /><span><b>Windows Hello</b><small>Kasvot, sormenjälki tai PIN · vain tämä kone</small></span></button>}
              <button type="button" data-testid="os-phone" onClick={() => pick('phone')}><Icon name="qr" /><span><b>iPhone, iPad tai Android-laite</b><small>Skannaa QR-koodi puhelimella</small></span></button>
              <button type="button" data-testid="os-key" onClick={() => pick('key')}><Icon name="key" /><span><b>Turva-avain</b><small>USB- tai NFC-avain</small></span></button>
            </div>
          </>
        ) : os.stage === 'touch' ? (
          <div className="sd-os-do">
            <button type="button" className="sd-touch" data-testid="os-confirm" onClick={() => finish('mac')} aria-label="Kosketa Touch ID:tä"><span /></button>
            <p>Kosketa Touch ID:tä {signin ? 'kirjautuaksesi' : 'tallentaaksesi pääsyavaimen'}.</p>
          </div>
        ) : os.stage === 'phone' ? (
          <div className="sd-os-do">
            {signin && !mac ? <p><b>Tällä koneella ei ole pääsyavainta tälle sivustolle.</b></p> : null}
            <Qr seed={signin ? 77 : 41} testId="os-qr" onPress={phoneVisible(s) ? qr : undefined} />
            <p>Skannaa puhelimen kameralla ja vahvista puhelimessa. Bluetoothin pitää olla päällä molemmissa: se todistaa, että puhelin on lähellä.</p>
            {phoneVisible(s)
              ? <p className="sd-os-wait">{s.phoneStage === 'sheet' ? 'Vahvista puhelimessa…' : 'Napsauta QR-koodia: puhelimen kamera skannaa sen.'}</p>
              : <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('phone')}>Simuloi: puhelin vahvisti</button>}
          </div>
        ) : os.stage === 'hello' ? (
          <div className="sd-os-do">
            <p><b>Windows-suojaus</b><br />{signin ? 'Kirjaudu' : 'Tallenna pääsyavain tähän koneeseen'}: anna PIN-koodi.</p>
            <span className="sd-pin" aria-label="PIN-koodi kirjoitettu">● ● ● ● ● ●</span>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('desktop')}>OK</button>
          </div>
        ) : (
          <div className="sd-os-do">
            <span className="sd-keyicon"><Icon name="key" /></span>
            <p>{signin ? 'Aseta turva-avain ja kosketa sitä.' : 'Aseta turva-avain USB-porttiin ja kosketa sitä. Avain kysyy oman PIN-koodinsa.'}</p>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('key')}>Simuloi: kosketa avainta</button>
          </div>
        )}
        <div className="sd-os-foot">
          {signin && os.stage !== 'phone' ? (
            <button type="button" className="sd-os-link" data-testid="os-other" onClick={() => pick('phone')}>Käytä toista laitetta</button>
          ) : signin && os.stage === 'phone' && has(s, 'key') ? (
            <button type="button" className="sd-os-link" data-testid="os-use-key" onClick={() => pick('key')}>Käytä turva-avainta</button>
          ) : os.stage !== 'choose' && !signin ? (
            <button type="button" className="sd-os-link" onClick={() => pick('choose')}>Muu tapa</button>
          ) : <span />}
          <button type="button" className="sd-os-cancel" data-testid="os-cancel" onClick={() => set(() => ({os: null, phoneStage: 'idle'}))}>Peruuta</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Terminal ----------

function InstallTerm({recover = false}: {recover?: boolean}) {
  const {s, set} = use();
  const link = recover ? RECOVER_LINK : INSTALL_LINK;
  const until = recover ? RECOVER_UNTIL : INSTALL_UNTIL;
  const open = () => set(() => (recover ? {scene: 'recover', recoverStage: 'key'} : {scene: 'setup'}));
  const shown = !recover || s.ran;
  return (
    <>
      {recover ? (
        <>
          <p className="sd-dim">Last login: {RECOVER_DAY} {RECOVER_AT.replace('.', ':')} from 192.0.2.24</p>
          <p><span className="sd-prompt">{PROMPT}</span> {s.ran ? LINK_CMD : (
            <button type="button" className="sd-run" data-testid="term-run" onClick={() => set(() => ({ran: true}))}>{LINK_CMD} <kbd>↵</kbd></button>
          )}</p>
          {s.ran ? <p className="sd-dim">[sudo] salasana käyttäjälle {SSH_USER}: </p> : null}
        </>
      ) : (
        <>
          <p><span className="sd-prompt">{PROMPT}</span> {INSTALL_CMD}</p>
          <p className="sd-dim">…</p>
          <p><span className="sd-ok">✓</span> Varmenne voimassa: {HOST}</p>
          <p><span className="sd-ok">✓</span> Palvelu käynnissä: open-habitat.service</p>
          <p><span className="sd-ok">✓</span> Asennus valmis ({INSTALL_AT}).</p>
          <p>&nbsp;</p>
        </>
      )}
      {shown ? (
        <>
          {recover ? (
            <>
              <p>Kirjautumislinkki omistajalle {s.account}{s.display ? ` (${s.display})` : ''}.</p>
              <p>Sillä lisätään uusi pääsyavain. Vanhat pääsyavaimet toimivat, kunnes poistat ne.</p>
            </>
          ) : <p>Ota palvelin käyttöön omistajana.</p>}
          <p>Avaa tämä linkki selaimessa:</p>
          <p className="sd-indent"><button type="button" className="sd-link" data-testid="term-link" onClick={open}>{link}</button></p>
          <p>&nbsp;</p>
          <p>Linkki toimii kerran ja vanhenee 30 minuutissa (klo {until}).</p>
          {recover ? null : <p>Uusi linkki tarvittaessa: <span className="sd-cmd">{LINK_CMD}</span></p>}
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
        </>
      ) : null}
    </>
  );
}

// ---------- Setup ----------

const ROUTE = ['Omistajan tili', 'Pääsyavain', 'Varalaite'];

function NameFields() {
  const {s, set} = use();
  const c = checkName(s.account);
  return (
    <div className="sd-fields">
      <TextField data-testid="display" label="Nimesi" value={s.display} onChange={(v) => set(() => ({display: v}))} hint="Näkyy Habitatissa ja muille, jotka kutsut. Voi jättää tyhjäksi." />
      <TextField data-testid="account" label="Linux-tilin nimi" mono value={s.account}
        onChange={(v) => set(() => ({account: v.trim()}))}
        hint={c.state === 'ok' ? c.text : undefined}
        error={c.state === 'ok' ? undefined : c.text} />
      {c.state === 'taken' ? (
        <div className="sd-taken" data-testid="name-taken">
          {s.account === SSH_USER ? (
            <p>Ehdotus tuli SSH-tilistä, jolla asensit palvelimen. Omistaja saa silti oman tilinsä: SSH-tilillä on sudo-oikeudet, ja selaimessa ajettavat agentit saisivat ne.</p>
          ) : null}
          <div className="sd-chips">
            <span>Vapaita:</span>
            {SUGGEST.map((n, i) => (
              <ControlButton key={n} size="row" variant="secondary" data-testid={`name-suggest-${i}`} onPress={() => set(() => ({account: n}))}>{n}</ControlButton>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SetupPage() {
  const {s, set} = use();
  const c = checkName(s.account);
  return (
    <PageFrame route={ROUTE} at={0}>
      <header className="sd-head">
        <p className="eyebrow">Ensimmäinen käyttöönotto</p>
        <h1>Ota palvelin käyttöön omistajana</h1>
      </header>
      <p>Tämä linkki tekee sinusta palvelimen <code>{HOST}</code> omistajan. Omistaja hallitsee palvelinta selaimessa ja kutsuu muut. Salasanaa ei tule: kirjaudut pääsyavaimella, joka pysyy laitteessasi.</p>
      <NameFields />
      <Button data-testid="create-passkey" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({os: {purpose: 'create', stage: 'choose', where: 'mac'}}))} />
      <p className="sd-muted">Linkki toimii klo {INSTALL_UNTIL} asti ja kuluu vasta, kun pääsyavain on luotu, joten keskeytetyn yrityksen voi aloittaa alusta.</p>
    </PageFrame>
  );
}

/** Setup's third step: offer a second device right after the first passkey. */
function BackupPage() {
  const {s, dir, set, toast} = use();
  const first = s.keys[0];
  const second = s.keys.length > 1 ? s.keys[s.keys.length - 1] : null;
  const phone = () => set(() => (dir === 1
    ? {backupPhone: true, phoneStage: 'idle', phoneMode: 'add-self', os: {purpose: 'add', stage: 'phone', where: 'mac'}}
    : {backupPhone: true, phoneStage: 'idle', phoneMode: 'add-self', addOpen: 'mac', addDone: null}));
  return (
    <PageFrame route={ROUTE} at={2}>
      <header className="sd-head">
        <p className="eyebrow">Ensimmäinen käyttöönotto</p>
        <h1>{second ? 'Varalaite lisätty' : 'Lisää varalle toinen laite'}</h1>
      </header>
      {first ? <InlineNotice tone="success" title={`Pääsyavain tallennettu: ${first.name}`}
        description={`Se on iCloud-avainnipussa, joten sama pääsyavain on jo myös saman Apple ID:n iPhonessa, iPadissa ja muissa Maceissa.`} /> : null}
      {second ? (
        <>
          <InlineNotice tone="success" data-testid="backup-added" title={`Toinen laite: ${second.name}`}
            description={second.kind === 'key' ? 'Säilytä avain eri paikassa kuin tämä kone. Se toimii myös puhelimessa NFC:llä.' : 'Voit kirjautua myös puhelimella, ja puhelin auttaa uuden koneen sisään.'} />
          <Button data-testid="backup-done" size="page" label="Valmis, siirry Habitatiin" onPress={() => set(() => ({scene: 'home', first: true, os: null, addOpen: null, backupPhone: false}))} />
        </>
      ) : (
        <>
          <p>Jos tämä on ainoa laitteesi ja se katoaa, takaisin pääsee vain palvelimen pääkäyttäjänä SSH:n kautta. Toinen laite on varmistus, joka ei tarvitse päätettä.</p>
          <div className="sd-backup-opts">
            <button type="button" className="sd-opt" data-testid="backup-phone" aria-pressed={s.backupPhone} onClick={phone}>
              <Icon name="phone" /><span><b>Puhelin</b><small>{dir === 0 ? 'Skannaa QR-koodi puhelimella' : dir === 1 ? 'Selain näyttää QR-koodin, puhelin tallentaa avaimen' : 'Kirjoita koodi puhelimen selaimeen'}</small></span>
            </button>
            <button type="button" className="sd-opt" data-testid="backup-key" onClick={() => set(() => ({backupPhone: false, addOpen: null, os: {purpose: 'add', stage: 'key', where: 'mac'}}))}>
              <Icon name="key" /><span><b>Turva-avain</b><small>USB- tai NFC-avain, esimerkiksi YubiKey</small></span>
            </button>
          </div>
          {s.addOpen === 'mac' ? <AddPanel host="mac" /> : null}
          <div className="sd-actions">
            <Button data-testid="backup-later" size="page" variant="secondary" label="Myöhemmin" onPress={() => { set(() => ({scene: 'home', first: true, os: null, addOpen: null, backupPhone: false})); toast('Etusivu muistuttaa varalaitteesta.'); }} />
          </div>
          <p className="sd-muted">Laitteita voi lisätä milloin tahansa: Asetukset › Tili › Kirjautuminen.</p>
        </>
      )}
    </PageFrame>
  );
}

// ---------- The add-device panel (directions 1 and 3) ----------

function AddPanel({host}: {host: 'mac' | 'phone'}) {
  const {s, dir, set, toast} = use();
  const done = s.addDone;
  const scanned = () => set((p) => (phoneVisible(p) ? {phoneStage: 'page', phoneMode: 'add-self'} : {...addKey(p, 'phone'), addDone: 'phone'}));
  return (
    <div className={`sd-add sd-add-${host}`} data-testid="add-panel">
      {dir === 0 ? (
        <>
          <div className="sd-add-grid">
            {host === 'mac' ? (
              <div className="sd-add-qr">
                <Qr seed={23} size={120} testId="add-qr" onPress={scanned} />
                <small>Puhelin: skannaa kameralla</small>
              </div>
            ) : null}
            <div className="sd-add-link">
              <p><b>{host === 'mac' ? 'Toinen tietokone:' : 'Avaa tämä linkki uudella laitteella:'}</b>{host === 'mac' ? ' avaa tämä linkki siinä.' : ''}</p>
              <p className="sd-linkbox" data-testid="add-link">{ADD_LINK}</p>
              <div className="sd-actions">
                <Button data-testid="add-copy" size="row" variant="secondary" label={host === 'phone' ? 'Jaa linkki' : 'Kopioi linkki'} onPress={() => toast(host === 'phone' ? 'Puhelimen jakoikkuna: lähetä linkki itsellesi (simuloitu).' : 'Linkki kopioitu leikepöydälle (simuloitu).')} />
                {s.scene === 'desktop' ? <Button data-testid="add-open-desktop" size="row" label="Simuloi: avaa linkki työpöytäkoneella" onPress={() => set(() => ({desktopStage: 'add'}))} /> : null}
              </div>
            </div>
          </div>
          <p className="sd-muted">Linkki toimii kerran klo {ADD_LINK_UNTIL} asti. Kuka tahansa, jolla linkki on, voi lisätä laitteen tilillesi, joten älä lähetä sitä muille.</p>
        </>
      ) : (
        <>
          <p>Avaa uudella laitteella <code>{HOST}</code> ja valitse <b>Minulla on lisäyskoodi</b>. Kirjoita sitten tämä koodi:</p>
          <p className="sd-code" data-testid="add-code" aria-label={`Koodi ${ADD_CODE.split('').join(' ')}`}>{ADD_CODE}</p>
          <p className="sd-muted">Koodi toimii klo {ADD_CODE_UNTIL} asti, ja väärää koodia voi yrittää enintään {ADD_CODE_TRIES} kertaa. Älä kerro koodia kenellekään: Habitat ei koskaan kysy sitä puhelimessa tai viestillä.</p>
        </>
      )}
      <p className="sd-add-status" role="status" data-testid="add-status">
        {done ? <><Icon name="check" /> {KIND[done].name} lisätty.</> : <><span className="sd-spin" aria-hidden="true" /> Odotetaan uutta laitetta…</>}
      </p>
      {host === 'mac' && s.scene !== 'backup' ? (
        <div className="sd-add-key">
          <Button data-testid="add-key" size="row" variant="secondary" label="Turva-avain tähän koneeseen" onPress={() => set(() => ({os: {purpose: 'add', stage: 'key', where: 'mac'}}))} />
          <span className="sd-muted">Turva-avain ei tarvitse linkkiä{dir === 2 ? ' eikä koodia' : ''}: se lisätään suoraan tällä koneella.</span>
        </div>
      ) : null}
    </div>
  );
}

/** The new device's page after opening the add link or typing the code. */
function AddDevicePage({on}: {on: 'phone' | 'desktop'}) {
  const {s, dir, set} = use();
  const from = on === 'phone' ? KIND.mac.name : KIND.phone.name;
  const create = () => set(() => (on === 'phone' ? {phoneStage: 'sheet', phoneMode: 'add-self'} : {os: {purpose: 'add', stage: 'hello', where: 'desktop'}}));
  return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Uusi laite</p><h1>Lisää tämä {on === 'phone' ? 'puhelin' : 'kone'} tilillesi</h1></header>
      <p>Tili <code>{s.account}</code>{s.display ? ` · ${s.display}` : ''}. {dir === 0 ? `Linkki tehtiin laitteella ${from} klo ${ADD_AT}.` : `Koodi tuli laitteelta ${from}.`}</p>
      <p>Luo tälle laitteelle oma pääsyavain, niin kirjaudut jatkossa sillä ilman toista laitetta.</p>
      <Button data-testid={`${on}-create`} size="page" label="Luo pääsyavain" onPress={create} />
      <p className="sd-muted">{dir === 0 ? `Linkki toimii kerran klo ${ADD_LINK_UNTIL} asti.` : `Koodi on nyt käytetty.`}</p>
    </PageFrame>
  );
}

/** The new device's sign-in page; direction 3 adds the code entry. */
function NewDeviceSignIn({on}: {on: 'phone' | 'desktop'}) {
  const {dir, set, toast} = use();
  return (
    <PageFrame>
      <section className="ah-login-card" aria-labelledby={`${on}-login-title`}>
        <header><p className="eyebrow">Open Habitat</p><h1 id={`${on}-login-title`}>Kirjaudu</h1></header>
        <p>Kirjaudu palvelimelle {HOST} pääsyavaimella.</p>
        <Button data-testid={`${on}-signin`} size="page" label="Kirjaudu pääsyavaimella"
          onPress={() => (on === 'desktop'
            ? set((p) => ({os: {purpose: 'signin', stage: has(p, 'desktop') ? 'hello' : 'phone', where: 'desktop'}}))
            : toast('Tällä puhelimella ei ole vielä pääsyavainta. Valitse Minulla on lisäyskoodi.'))} />
        {dir === 2 ? (
          <Button data-testid={`${on}-have-code`} size="page" variant="secondary" label="Minulla on lisäyskoodi"
            onPress={() => set(() => (on === 'phone' ? {phoneStage: 'code'} : {desktopStage: 'code'}))} />
        ) : null}
        {on === 'desktop' ? (
          <p className="sd-muted" data-testid="newdevice-help">{dir === 0
            ? 'Uusi kone? Avaa Habitat laitteella, jolla olet jo kirjautuneena, ja valitse Asetukset › Kirjautuminen › Lisää laite. Avaa sen antama linkki tällä koneella.'
            : dir === 1
              ? 'Uusi kone? Valitse Kirjaudu pääsyavaimella ja sitten puhelin: skannaa QR-koodi puhelimella, jolla on pääsyavain. Turva-avain käy samoin.'
              : 'Uusi kone? Hae lisäyskoodi laitteelta, jolla olet jo kirjautuneena: Asetukset › Kirjautuminen › Lisää laite.'}
            {' '}Jos mitään laitetta ei ole jäljellä, palvelimen pääkäyttäjä tekee kertakäyttölinkin.</p>
        ) : null}
      </section>
    </PageFrame>
  );
}

function CodeEntry({on}: {on: 'phone' | 'desktop'}) {
  const {s, set} = use();
  const [typed, setTyped] = useState('');
  const norm = (v: string) => v.replace(/\D/g, '');
  const submit = (v: string) => set((p) => (norm(v) === norm(ADD_CODE)
    ? (on === 'phone' ? {phoneStage: 'page', codeTries: 0} : {desktopStage: 'add', codeTries: 0})
    : {codeTries: p.codeTries + 1}));
  const left = ADD_CODE_TRIES - s.codeTries;
  return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Uusi laite</p><h1>Kirjoita lisäyskoodi</h1></header>
      <p>Koodi näkyy laitteella, jolla olet jo kirjautuneena: Asetukset › Kirjautuminen › Lisää laite.</p>
      {left <= 0 ? (
        <InlineNotice tone="danger" title="Liian monta väärää koodia" description="Koodi mitätöitiin. Tee uusi koodi kirjautuneella laitteella." />
      ) : (
        <form className="sd-fields" onSubmit={(e) => { e.preventDefault(); submit(typed); }}>
          <TextField data-testid={`${on}-code`} label="Lisäyskoodi" mono value={typed} onChange={setTyped}
            error={s.codeTries ? `Koodi ei kelpaa. Yrityksiä jäljellä ${left}.` : undefined} />
          <Button data-testid={`${on}-code-submit`} size="page" label="Jatka" onPress={() => submit(typed)} />
        </form>
      )}
      <p className="sd-sim-row">
        <button type="button" className="sd-simbtn" data-testid={`${on}-code-auto`} onClick={() => { setTyped(ADD_CODE); submit(ADD_CODE); }}>Simuloi: kirjoita oikea koodi</button>
        <button type="button" className="sd-simbtn" data-testid={`${on}-code-wrong`} onClick={() => { setTyped('481 913'); submit('481913'); }}>Simuloi: väärä koodi</button>
      </p>
    </PageFrame>
  );
}

// ---------- Recovery and other pages ----------

function RecoverPage() {
  const {s, set} = use();
  const old = s.keys.filter((k) => !k.fresh);
  const fresh = s.keys.find((k) => k.fresh);
  return (
    <PageFrame route={['Uusi pääsyavain', 'Vanhat avaimet', 'Habitat']} at={s.recoverStage === 'key' ? 0 : 1}>
      <header className="sd-head">
        <p className="eyebrow">Pääsyn palautus</p>
        <h1>{s.recoverStage === 'key' ? 'Lisää omistajalle uusi pääsyavain' : 'Poistetaanko vanhat pääsyavaimet?'}</h1>
      </header>
      {s.recoverStage === 'key' ? (
        <>
          <p>Tili <code>{s.account}</code>{s.display ? ` · ${s.display}` : ''}. Linkki tehtiin palvelimella komennolla <code>{LINK_CMD}</code> {RECOVER_DAY} klo {RECOVER_AT}, joten sen avaaja on palvelimen pääkäyttäjä.</p>
          <Button data-testid="recover-create" size="page" label="Luo uusi pääsyavain" onPress={() => set(() => ({os: {purpose: 'recover', stage: 'choose', where: 'mac'}}))} />
          <p className="sd-muted">Vanhat pääsyavaimet toimivat edelleen. Seuraavassa vaiheessa voit poistaa kadonneet.</p>
        </>
      ) : (
        <>
          {fresh ? <InlineNotice tone="success" title="Uusi pääsyavain tallennettu" description={`${fresh.name}. Kirjaudut sillä tästä eteenpäin.`} /> : null}
          <p>Jos pääsyavain katosi tai laite varastettiin, poista se: sillä ei voi enää kirjautua. Laite, jonka löydät myöhemmin, lisätään uudelleen asetuksista.</p>
          <ul className="sd-revoke" data-testid="recover-old">
            {old.map((k) => (
              <li key={k.id}>
                <label>
                  <input type="checkbox" data-testid={`revoke-${k.id}`} checked={s.revoke.includes(k.id)}
                    onChange={(e) => { const on = e.target.checked; set((p) => ({revoke: on ? [...p.revoke, k.id] : p.revoke.filter((i) => i !== k.id)})); }} />
                  <Icon name={KIND[k.kind].icon} /><span><b>{k.name}</b><small>Lisätty {k.added} · viimeksi käytetty {k.used}</small></span>
                </label>
              </li>
            ))}
          </ul>
          <div className="sd-actions">
            <Button data-testid="recover-revoke" size="page" label={s.revoke.length ? `Poista valitut (${s.revoke.length}) ja jatka` : 'Jatka'}
              onPress={() => set((p) => ({keys: p.keys.filter((k) => !p.revoke.includes(k.id)), scene: 'home', first: false, revoke: []}))} />
            <Button data-testid="recover-keep" size="page" variant="secondary" label="Säilytä kaikki" onPress={() => set(() => ({scene: 'home', first: false, revoke: []}))} />
          </div>
        </>
      )}
    </PageFrame>
  );
}

function SignInPage() {
  const {set} = use();
  return (
    <PageFrame>
      <section className="ah-login-card" aria-labelledby="login-title">
        <header><p className="eyebrow">Open Habitat</p><h1 id="login-title">Tervetuloa takaisin</h1></header>
        <p>Kirjaudu palvelimelle {HOST} pääsyavaimella.</p>
        <Button data-testid="signin-passkey" size="page" label="Kirjaudu pääsyavaimella" onPress={() => set((p) => ({os: {purpose: 'signin', stage: has(p, 'mac') ? 'touch' : 'phone', where: 'mac'}}))} />
        <p className="sd-muted">Kadonnut laite? Kirjaudu toisella laitteellasi ja poista kadonnut asetuksista. Jos mitään laitetta ei ole jäljellä, palvelimen pääkäyttäjä tekee kertakäyttölinkin komennolla <code>{LINK_CMD}</code>.</p>
      </section>
    </PageFrame>
  );
}

function ErrorPage({kind}: {kind: 'expired' | 'used' | 'nopasskey'}) {
  const {set, toast} = use();
  if (kind === 'nopasskey') return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen käyttöönotto</p><h1>Tämä selain ei osaa pääsyavaimia</h1></header>
      <p>Omistajan tili tarvitsee pääsyavaimen, eikä tämä selain pysty luomaan sellaista. Salasanaa ei voi käyttää tilalla.</p>
      <p>Linkkiä ei ole käytetty, joten se toimii toisessa selaimessa klo {INSTALL_UNTIL} asti. Ajantasainen Chrome, Edge, Firefox tai Safari käy, samoin puhelimen selain.</p>
      <div className="sd-split-help">
        <div><p><b>Avaa puhelimella</b></p><Qr seed={7} size={120} /></div>
        <div className="sd-actions"><Button data-testid="nopasskey-copy" size="page" variant="secondary" label="Kopioi linkki" onPress={() => toast('Linkki kopioitu leikepöydälle (simuloitu).')} /></div>
      </div>
    </PageFrame>
  );
  if (kind === 'expired') return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Kertakäyttölinkki</p><h1>Linkki on vanhentunut</h1></header>
      <p>Linkki oli voimassa klo {INSTALL_UNTIL} asti. Tee uusi palvelimen päätteessä:</p>
      <pre className="sd-pre">{LINK_CMD}</pre>
      <p className="sd-muted">Sivu ei kerro, mille tilille linkki oli tehty, koska vanhentunutta linkkiä voi kokeilla kuka tahansa.</p>
    </PageFrame>
  );
  return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Kertakäyttölinkki</p><h1>Linkki on jo käytetty</h1></header>
      <p>Tällä linkillä luotiin jo omistajan pääsyavain {DAY} klo 14.04. Jos se olit sinä, kirjaudu sisään.</p>
      <p>Jos et ollut, joku muu avasi linkin ennen sinua. Tee uusi linkki päätteessä ja poista tuntematon pääsyavain palautuksen yhteydessä:</p>
      <pre className="sd-pre">{LINK_CMD}</pre>
      <Button data-testid="used-signin" size="page" label="Kirjaudu sisään" onPress={() => set(() => ({scene: 'signin'}))} />
    </PageFrame>
  );
}

// ---------- Habitat ----------

function Rail() {
  const {s, set, toast} = use();
  const status = connectionStatus('live' as never, 'confirmed');
  return (
    <WorkspaceRail collapsed={false} serverLabel="habitat" connectionLabel={status.label} connectionTone={status.tone}
      sessionActions={<AccountShelf profile={{name: s.display || s.account, email: '', avatar_url: ''}}
        onSettings={() => set(() => ({scene: 'settings'}))}
        onLogout={() => set(() => ({scene: 'signin', os: null}))} />}
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={() => toast('Työtilan luonti ei ole tässä demossa.')} onToggle={noop} onFilter={noop} onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes what the rail draws here.
      {...({} as any)} />
  );
}

function Home({on = 'mac'}: {on?: Where}) {
  const {s, set, toast} = use();
  const name = s.display ? s.display.split(' ')[0] : s.account;
  const nudge = on === 'mac' && s.keys.length === 1 && !s.nudgeOff;
  return (
    <div className="sd-home" data-testid={`${on}-home`}>
      {on === 'desktop' && s.desktopOffer ? (
        <InlineNotice tone="info" data-testid="offer-desktop" title="Tallennetaanko pääsyavain myös tähän koneeseen?"
          description="Kirjauduit puhelimella. Kun tällä koneella on oma pääsyavain, seuraava kirjautuminen on yksi PIN tai kosketus ilman puhelinta."
          actions={[
            {label: 'Tallenna tähän koneeseen', testId: 'offer-desktop-yes', onPress: () => set(() => ({os: {purpose: 'add', stage: 'hello', where: 'desktop'}}))},
            {label: 'Ei nyt', testId: 'offer-desktop-no', onPress: () => set(() => ({desktopOffer: false}))},
          ]} />
      ) : null}
      {on === 'desktop' && has(s, 'desktop') && !s.desktopOffer ? (
        <InlineNotice tone="success" data-testid="desktop-added" title="Tällä koneella on nyt oma pääsyavain" description={`${KIND.desktop.kind}. Seuraavalla kerralla kirjaudut tällä koneella suoraan.`} />
      ) : null}
      {nudge ? (
        <InlineNotice tone="warning" data-testid="spare-nudge" title="Vain yksi laite pääsee sisään"
          description={`Jos ${s.keys[0].name} katoaa eikä sinulla ole muita saman Apple ID:n laitteita, takaisin pääsee vain palvelimen pääkäyttäjänä SSH:n kautta. Lisää varalle puhelin tai turva-avain.`}
          actions={[
            {label: 'Lisää varalaite', testId: 'nudge-add', onPress: () => set((p) => ({scene: 'phone', phoneStage: 'idle', phoneMode: 'add-self', addOpen: null, addDone: null, seen: p.seen}))},
            {label: 'Muistuta myöhemmin', testId: 'nudge-later', onPress: () => { set(() => ({nudgeOff: true})); toast('Muistutetaan uudelleen 14 päivän kuluttua.'); }},
          ]} />
      ) : null}
      <h2>{s.first && on === 'mac' ? `Tervetuloa, ${name}` : `Hei, ${name}`}</h2>
      <p>{s.first && on === 'mac'
        ? <>Palvelin <code>{HOST}</code> on valmis, ja olet sen omistaja. Linux-tilisi on <code>{s.account}</code>, ja agentit ajetaan sen oikeuksin.</>
        : <>Kirjauduit omistajana tilille <code>{s.account}</code>{on === 'desktop' ? ' työpöytäkoneella' : ''}.</>}</p>
      <div className="sd-empty">
        <p>Sinulla ei ole vielä työtiloja. Työtila on kansio, jossa agentti tekee työtä: tyhjä kansio tai kloonattu repositorio.</p>
        <div className="sd-actions">
          <Button data-testid={`${on}-home-new`} size="row" label="Uusi työtila" onPress={() => toast('Työtilan luonti ei ole tässä demossa.')} />
          {on === 'mac' ? <Button data-testid="home-settings" size="row" variant="secondary" label="Kirjautumisen asetukset" onPress={() => set(() => ({scene: 'settings'}))} /> : null}
        </div>
      </div>
    </div>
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
  const freshId = s.keys.find((k) => k.fresh)?.id;
  // The card is what every Settings step is about; production would land
  // here from the backup nudge or a deep link to the section.
  useLayoutEffect(() => { reveal(head.current); }, []);
  useLayoutEffect(() => { if (freshId) reveal(document.querySelector<HTMLElement>(`[data-testid="passkey-${freshId}"]`)); }, [freshId]);
  const [rename, setRename] = useState<Passkey | null>(null);
  const [draft, setDraft] = useState('');
  const [remove, setRemove] = useState<Passkey | null>(null);
  const last = s.keys.length === 1;
  const add = () => set((p) => (dir === 1
    ? {os: {purpose: 'add', stage: 'choose', where: 'mac'}, phoneStage: 'idle', phoneMode: 'add-self'}
    : {addOpen: p.addOpen === 'mac' ? null : 'mac', addDone: null, phoneStage: 'idle', phoneMode: 'add-self'}));
  return (
    <>
      <h3 className="s-h3" ref={head}>Kirjautuminen</h3>
      <Surface pad="none" divided className="s-card" data-testid="signin-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Laitteet ja pääsyavaimet</strong>
            <span className="s-desc">Kirjaudut tilille {s.account} pääsyavaimella; salasanaa ei ole. {SYNC_LINE}</span></div>
          <div className="s-val"><Button data-testid="passkey-add" size="row" variant="secondary" label={dir === 1 ? 'Lisää pääsyavain' : s.addOpen === 'mac' ? 'Sulje' : 'Lisää laite'} onPress={add} /></div>
        </div>
        {s.addOpen === 'mac' ? <div className="s-row sd-add-row"><AddPanel host="mac" /></div> : null}
        {dir === 1 ? (
          <div className="s-row"><span className="s-desc sd-howto" data-testid="howto-b">Uusi kone, jolla ei ole pääsyavainta: valitse siinä <b>Kirjaudu pääsyavaimella</b> ja sitten puhelin. Kun olet sisällä, Habitat tarjoaa tallentaa avaimen myös koneeseen.</span></div>
        ) : null}
        {s.keys.map((k) => (
          <div className={`s-row s-marked sd-key${k.fresh ? ' sd-fresh' : ''}`} key={k.id} data-testid={`passkey-${k.id}`}>
            <span className="sd-key-name">
              <span className="sd-key-icon" aria-hidden="true"><Icon name={KIND[k.kind].icon} /></span>
              <strong>{k.name}{k.kind === 'mac' ? <span className="sd-badge">tämä laite</span> : null}</strong>
            </span>
            <span className="sd-key-kind">{KIND[k.kind].kind}</span>
            <span className="sd-key-date">Lisätty {k.added} · viimeksi käytetty {k.used}</span>
            <span className="sd-key-actions">
              <ControlButton size="row" variant="quiet" aria-label={`Nimeä ${k.name} uudelleen`} data-testid={`passkey-rename-${k.id}`} onPress={() => { setDraft(k.name); setRename(k); }}><Icon name="pencil" /></ControlButton>
              <ControlButton size="row" variant="quiet" className="sd-del" aria-label={`Poista ${k.name}`} data-testid={`passkey-remove-${k.id}`} isDisabled={last}
                tooltip={last ? 'Viimeistä pääsyavainta ei voi poistaa' : undefined} onPress={() => setRemove(k)}><Icon name="trash" /></ControlButton>
            </span>
          </div>
        ))}
        {last ? <p className="s-desc sd-last" data-testid="last-guard">Viimeistä pääsyavainta ei voi poistaa täältä, koska tilille ei sen jälkeen pääsisi ilman palvelimen pääkäyttäjää. Lisää ensin toinen laite.</p> : null}
        <div className="s-row">
          <div className="s-lbl"><strong>Jos kaikki laitteet katoavat</strong>
            <span className="s-desc">Viimeinen keino: palvelimen pääkäyttäjä tekee päätteessä kertakäyttölinkin, jolla lisätään uusi pääsyavain: <code>{LINK_CMD}</code></span></div>
        </div>
      </Surface>
      <ModalOverlay className="ah-overlay" isDismissable isOpen={Boolean(rename)} onOpenChange={(o) => { if (!o) setRename(null); }}>
        <Modal className="ah-modal">
          <AriaDialog className="ah-dialog" aria-label="Nimeä laite">
            <Heading slot="title">Nimeä laite</Heading>
            <p>Nimi näkyy vain sinulle tässä listassa.</p>
            <TextField data-testid="rename-field" label="Nimi" value={draft} onChange={setDraft} />
            <div className="ah-dialog-actions">
              <ControlButton size="page" variant="secondary" slot="close">Peruuta</ControlButton>
              <ControlButton size="page" variant="primary" data-testid="rename-save" isDisabled={!draft.trim()}
                onPress={() => { const id = rename!.id; set((p) => ({keys: p.keys.map((k) => (k.id === id ? {...k, name: draft.trim()} : k))})); setRename(null); }}>Tallenna</ControlButton>
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
      <ModalOverlay className="ah-overlay" isDismissable isOpen={Boolean(remove)} onOpenChange={(o) => { if (!o) setRemove(null); }}>
        <Modal className="ah-modal">
          <AriaDialog className="ah-dialog" role="alertdialog" aria-label="Poista laite">
            <Heading slot="title">Poistetaanko {remove?.name}?</Heading>
            <p>Tällä pääsyavaimella ei voi enää kirjautua, ja sillä kirjautuneet selaimet kirjautuvat ulos.{remove?.kind === 'mac' ? ' Tämä on laite, jolla olet nyt: kirjaudut ulos myös täältä.' : ''} Laitteeseen jäävän avaimen voit poistaa laitteen omista asetuksista.</p>
            {s.keys.length === 2 ? <p><b>Tämän jälkeen sinulla on vain yksi laite.</b></p> : null}
            <div className="ah-dialog-actions">
              <ControlButton size="page" variant="secondary" slot="close">Peruuta</ControlButton>
              <ControlButton size="page" variant="danger" data-testid="remove-confirm"
                onPress={() => { const id = remove!.id; const self = remove!.kind === 'mac'; set((p) => ({keys: p.keys.filter((k) => k.id !== id), ...(self ? {scene: 'signin' as Scene} : {})})); setRemove(null); }}>Poista</ControlButton>
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

function SettingsView() {
  const {s, set, toast} = use();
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
        <AccountSettings profile={{name: s.display || s.account, email: '', avatar_url: ''}} name={s.display || s.account} csrf="prototype"
          routeSection="tili" onNavigate={(p) => { if (!p.includes('/tili')) toast('Muut osiot eivät ole tässä demossa.'); }}
          onClose={() => set(() => ({scene: 'home'}))} onLogout={() => set(() => ({scene: 'signin', os: null}))} />
      </div>
      {slot ? createPortal(<SignInCard />, slot) : null}
    </div>
  );
}

function HabitatShell({settings = false, on = 'mac'}: {settings?: boolean; on?: Where}) {
  return (
    <div className="sd-shell">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle="" rail={<Rail />} main={settings ? <SettingsView /> : <Home on={on} />} />
      </StatusBellProvider>
    </div>
  );
}

// ---------- The phone ----------

/** The phone as a signed-in device (directions 1 and 3, another computer). */
function PhoneHost() {
  const {s, set} = use();
  return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Asetukset › Kirjautuminen</p><h1>Laitteet</h1></header>
      <ul className="sd-mini-keys">
        {s.keys.map((k) => <li key={k.id}><Icon name={KIND[k.kind].icon} /><span><b>{k.name}</b><small>{KIND[k.kind].kind}</small></span></li>)}
      </ul>
      {s.addOpen === 'phone' ? <AddPanel host="phone" /> : (
        <Button data-testid="phone-add-open" size="page" label="Lisää laite" onPress={() => set(() => ({addOpen: 'phone', addDone: null}))} />
      )}
    </PageFrame>
  );
}

function Phone() {
  const {s, dir, set} = use();
  const approve = s.phoneMode === 'approve';
  // What sits under the phone's own sheet: the camera that scanned a QR code
  // (direction 2, and every cross-device sign-in), or the Habitat page that
  // asked for the passkey (directions 1 and 3).
  const viaCamera = approve || dir === 1;
  const stage = s.phoneStage === 'sheet' ? (viaCamera ? 'idle' : 'page') : s.phoneStage;
  const camera = s.phoneMode !== 'host' && stage === 'idle' && (viaCamera || dir === 0);
  let screen: ReactNode;
  if (s.phoneMode === 'host' && s.phoneStage !== 'sheet' && s.phoneStage !== 'done') screen = <PhoneHost />;
  else if (stage === 'done') screen = viaCamera ? (
    <div className="sd-phone-sys" data-testid="phone-done">
      <span className="sd-faceid" aria-hidden="true"><Icon name="check" /></span>
      <p><b>{approve ? 'Kirjautuminen vahvistettu' : 'Pääsyavain tallennettu'}</b></p>
      <p>{approve ? `${KIND.desktop.name} on nyt kirjautunut. Puhelimeen ei jäänyt mitään uutta.` : `Google-salasanojen hallinta · ${HOST}. Sama avain on myös saman Google-tilin muilla Android-laitteilla.`}</p>
    </div>
  ) : (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Valmis</p><h1>Puhelin lisätty</h1></header>
      <p>Kirjaudut tällä puhelimella pääsyavaimella. Avain on Google-salasanojen hallinnassa, joten se on myös saman Google-tilin muilla Android-laitteilla.</p>
    </PageFrame>
  );
  else if (stage === 'page') screen = <AddDevicePage on="phone" />;
  else if (stage === 'code') screen = <CodeEntry on="phone" />;
  else if (camera) screen = (
    <div className="sd-camera" data-testid="phone-camera">
      <div className="sd-camera-frame" aria-hidden="true" />
      <p>Kamera · osoita QR-koodiin</p>
      <small>{s.scene === 'desktop' ? 'Kun koneen selain näyttää QR-koodin, napsauta sitä.' : 'Napsauta koneen näytön QR-koodia.'}</small>
    </div>
  );
  else screen = <NewDeviceSignIn on="phone" />;
  const url = stage === 'page' || stage === 'code' ? `${HOST}/add` : HOST;
  const showUrl = !camera && !(stage === 'done' && viaCamera);
  return (
    <section className="sd-phone" data-testid="phone" aria-label="Puhelin (simuloitu)">
      <div className="sd-phone-bar"><span>14.11</span>{showUrl ? <span className="sd-phone-url"><Icon name="lock" />{url}</span> : <span className="sd-phone-url">{KIND.phone.name}</span>}</div>
      <div className="sd-phone-screen">
        {screen}
        {s.phoneStage === 'sheet' ? (
          <div className="sd-sheet-scrim">
            <div className="sd-sheet" role="dialog" aria-label={approve ? 'Kirjaudutaanko' : 'Luodaanko pääsyavain'}>
              <p className="sd-os-src">Puhelimen ikkuna · simuloitu</p>
              <span className="sd-faceid" aria-hidden="true"><Icon name="key" /></span>
              <h3>{approve ? `Kirjaudu sivustolle ${HOST}?` : `Luodaanko pääsyavain sivustolle ${HOST}?`}</h3>
              <p>{approve ? `Tili ${s.account} · pääsyavain Google-salasanojen hallinnassa. Kirjautuminen tapahtuu läheisellä koneella.` : `Tili ${s.account}. Tallennetaan Google-salasanojen hallintaan.`}</p>
              <button type="button" className="sd-os-primary" data-testid="phone-sheet-confirm"
                onClick={() => set((p) => (approve
                  ? {phoneStage: 'done', os: null, keys: used(p, 'phone'), desktopStage: 'home', desktopOffer: !has(p, 'desktop')}
                  : {...addKey(p, 'phone'), phoneStage: 'done', os: null, addDone: 'phone'}))}>Jatka (sormenjälki)</button>
              <button type="button" className="sd-os-cancel" onClick={() => set(() => ({phoneStage: 'idle'}))}>Peruuta</button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function DesktopPage() {
  const {s} = use();
  if (s.desktopStage === 'home') return <HabitatShell on="desktop" />;
  if (s.desktopStage === 'add') return <AddDevicePage on="desktop" />;
  if (s.desktopStage === 'code') return <CodeEntry on="desktop" />;
  return <NewDeviceSignIn on="desktop" />;
}

function Stage() {
  const {s} = use();
  const url = s.scene === 'signin' || s.scene === 'home' ? `${HOST}${s.scene === 'signin' ? '/sign-in' : '/workspaces'}`
    : s.scene === 'settings' || s.scene === 'key' || s.scene === 'phone' ? `${HOST}/settings/tili` : `${HOST}/setup`;
  switch (s.scene) {
    case 'install': return <div className="sd-solo"><Terminal><InstallTerm /></Terminal></div>;
    case 'recover-term': return <div className="sd-solo"><Terminal><InstallTerm recover /></Terminal></div>;
    case 'setup': return <div className="sd-solo"><Browser url={url}><SetupPage /></Browser></div>;
    case 'backup': return s.backupPhone
      ? <div className="sd-split-phone"><Browser url={url}><BackupPage /></Browser><Phone /></div>
      : <div className="sd-solo"><Browser url={url}><BackupPage /></Browser></div>;
    case 'phone': return <div className="sd-split-phone"><Browser url={url}><HabitatShell settings /></Browser><Phone /></div>;
    case 'desktop': {
      const du = s.desktopStage === 'home' ? `${HOST}/workspaces` : s.desktopStage === 'signin' ? `${HOST}/sign-in` : `${HOST}/add`;
      return <div className="sd-split-phone"><Browser url={du} where="desktop" testId="desktop-window"><DesktopPage /></Browser><Phone /></div>;
    }
    case 'recover': return <div className="sd-solo"><Browser url={url}><RecoverPage /></Browser></div>;
    case 'signin': return <div className="sd-solo"><Browser url={url}><SignInPage /></Browser></div>;
    case 'home': return <div className="sd-solo"><Browser url={url}><HabitatShell /></Browser></div>;
    case 'settings': case 'key': return <div className="sd-solo"><Browser url={url}><HabitatShell settings /></Browser></div>;
    default: return <div className="sd-solo"><Browser url={url}><ErrorPage kind={s.scene as 'expired'} /></Browser></div>;
  }
}

// ---------- The guide ----------

const STEPS = [
  'Asennus päättyy',
  'Ensimmäinen käynti',
  'Varalaite heti',
  'Etusivun muistutus',
  'Puhelin',
  'Toinen tietokone',
  'Turva-avain',
  'Asetukset › Kirjautuminen',
  'Kaikki laitteet kadonneet',
  'Muut tilanteet',
];
function hint(s: S, dir: number): string {
  if (s.os) {
    if (s.os.stage === 'choose') return 'Valitse selaimen ikkunasta, mihin pääsyavain tallennetaan.';
    if (s.os.stage === 'phone') return phoneVisible(s) ? 'Napsauta selaimen ikkunan QR-koodia: se simuloi puhelimen kameraa. Vahvista sitten puhelimessa.' : 'Vahvista puhelimessa (simuloitu).';
    return 'Vahvista selaimen ikkunassa: kosketus, PIN tai avain.';
  }
  if (s.phoneStage === 'sheet') return 'Vahvista puhelimen ikkunassa (sormenjälki).';
  switch (s.scene) {
    case 'install': return 'Asennus on valmis. Napsauta päätteen kertakäyttölinkkiä, niin se aukeaa selaimeen.';
    case 'setup': return checkName(s.account).state === 'ok' ? 'Nimi on vapaa. Napsauta Luo pääsyavain ja valitse Tämä Mac.' : 'Ehdotettu nimi on SSH-tilisi ja siksi varattu. Valitse vapaa nimi tai kirjoita oma, ja anna halutessasi nimesi.';
    case 'backup':
      if (s.keys.length > 1) return 'Varalaite on lisätty. Siirry Habitatiin.';
      if (s.backupPhone) return dir === 0 ? 'Napsauta sivun QR-koodia: puhelimen kamera avaa lisäyslinkin. Luo sitten puhelimessa pääsyavain.' : dir === 2 ? 'Puhelimen selaimessa: valitse Minulla on lisäyskoodi ja kirjoita sivulla näkyvä koodi.' : 'Napsauta selaimen QR-koodia.';
      return 'Setup tarjoaa heti toista laitetta: puhelin tai turva-avain. Myöhemmin vie etusivulle, jossa muistutus odottaa.';
    case 'home': return s.keys.length === 1 && !s.nudgeOff ? 'Etusivun muistutus: Lisää varalaite vie puhelimen lisäämiseen, Muistuta myöhemmin piilottaa sen 14 päiväksi.' : 'Seuraavaksi: puhelin (vaihe 5).';
    case 'phone':
      if (s.phoneStage === 'done') return 'Puhelin on lisätty, ja se näkyy listassa. Seuraavaksi toinen tietokone (vaihe 6).';
      if (dir === 1) return 'Kirjautunut MacBook. Napsauta Lisää pääsyavain ja valitse puhelin: selain näyttää QR-koodin, ja puhelin tallentaa avaimen itselleen.';
      if (!s.addOpen) return 'Kirjautunut MacBook. Napsauta Kirjautuminen-kortin Lisää laite.';
      if (dir === 0) return s.phoneStage === 'page' ? 'Puhelin avasi linkin. Napsauta puhelimessa Luo pääsyavain.' : 'Napsauta QR-koodia: puhelimen kamera avaa lisäyslinkin.';
      return s.phoneStage === 'idle' ? 'Puhelimen selaimessa: Minulla on lisäyskoodi.' : s.phoneStage === 'code' ? 'Kirjoita koneen näyttämä koodi (tai Simuloi).' : 'Napsauta puhelimessa Luo pääsyavain.';
    case 'desktop':
      if (s.desktopStage === 'home') return s.desktopOffer ? 'Kirjauduit puhelimen avulla. Tallenna avain tähän koneeseen, niin puhelinta ei tarvita ensi kerralla.' : 'Työpöytäkone on sisällä ja sillä on oma avain. Seuraavaksi turva-avain (vaihe 7).';
      if (s.desktopStage === 'add') return 'Napsauta työpöytäkoneella Luo pääsyavain (Windows Hello).';
      if (s.desktopStage === 'code') return 'Kirjoita puhelimen näyttämä koodi (tai Simuloi). Kokeile myös väärää koodia.';
      if (dir === 1) return 'Uusi Windows-kone ilman pääsyavainta. Napsauta Kirjaudu pääsyavaimella: Windows tarjoaa puhelinta QR-koodilla.';
      if (dir === 0) return s.addOpen === 'phone' ? 'Puhelin näyttää linkin. Oikeasti se lähetetään itselle; tässä Simuloi: avaa linkki työpöytäkoneella.' : 'Uusi kone ei pääse sisään itse. Avaa puhelimessa (jolla olet kirjautuneena) Lisää laite.';
      return s.addOpen === 'phone' ? 'Puhelin näyttää koodin. Valitse työpöytäkoneella Minulla on lisäyskoodi.' : 'Avaa puhelimessa (jolla olet kirjautuneena) Lisää laite.';
    case 'key': return has(s, 'key') ? 'Turva-avain on listassa. Seuraavaksi koko lista (vaihe 8).' : dir === 1 ? 'Napsauta Lisää pääsyavain ja valitse Turva-avain.' : s.addOpen ? 'Napsauta Turva-avain tähän koneeseen.' : 'Napsauta Lisää laite.';
    case 'settings': return s.keys.length === 1 ? 'Viimeisen laitteen poisto on estetty. Kokeile poistopainiketta.' : 'Nimeä laite uudelleen (kynä) tai poista se (roskakori). Vasemmalta voit näyttää tilanteen, jossa vain yksi laite on jäljellä.';
    case 'recover-term': return s.ran ? 'Komento tulosti linkin ja kertoo, minkä tilin se palauttaa. Napsauta linkkiä.' : 'Ainoa laite katosi, eikä varalaitetta ole. Pääkäyttäjä ajaa komennon (napsauta sitä).';
    case 'recover': return s.recoverStage === 'key' ? 'Luo uusi pääsyavain tälle koneelle.' : 'Valitse, mitkä vanhat pääsyavaimet poistetaan.';
    case 'signin': return 'Seuraava kirjautuminen samalla laitteella: yksi kosketus.';
    case 'expired': return 'Vanhentunut linkki: sivu kertoo, miten uusi tehdään, eikä paljasta tiliä.';
    case 'used': return 'Käytetty linkki: sivu kertoo milloin, ja mitä tehdä, jos et se ollut sinä.';
    default: return 'Selain ilman pääsyavaimia: linkki säästyy toiseen selaimeen tai puhelimeen.';
  }
}

function Guide({restart}: {restart: () => void}) {
  const {s, dir, set} = use();
  const at = STEP[s.scene];
  const jump = (n: number) => set((p) => {
    const base = {...fresh(), seen: p.seen};
    if (n === 1) return base;
    if (n === 2) return {...base, scene: 'setup'};
    if (n === 3) return {...base, ...seeded(['mac']), scene: 'backup'};
    if (n === 4) return {...base, ...seeded(['mac']), scene: 'home', first: true};
    if (n === 5) return {...base, ...seeded(['mac']), scene: 'phone'};
    if (n === 6) return {...base, ...seeded(['mac', 'phone']), scene: 'desktop', phoneMode: dir === 1 ? 'add-self' : 'host'};
    if (n === 7) return {...base, ...seeded(['mac', 'phone', 'desktop']), scene: 'key'};
    if (n === 8) return {...base, ...seeded(['mac', 'phone', 'desktop', 'key']), scene: 'settings'};
    if (n === 9) return {...base, ...seeded(['mac']), scene: 'recover-term'};
    return {...base, ...seeded(['mac', 'phone']), scene: 'signin'};
  });
  return (
    <aside className="sd-guide" data-testid="guide" aria-label="Demon kulku">
      <p className="sd-guide-kicker">Kulku</p>
      <ol>
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n === at ? 'current' : s.seen.includes(n) ? 'done' : 'next';
          return (
            <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <button type="button" data-testid={`guide-step-${n}`} onClick={() => jump(n)}><span className="sd-gdot">{state === 'done' ? '✓' : n}</span>{label}</button>
              {n === 8 && at === 8 ? (
                <span className="sd-gsub">
                  <button type="button" data-testid="guide-one-left" aria-pressed={s.keys.length === 1} onClick={() => set(() => ({...seeded(['mac']), os: null}))}>Vain yksi laite jäljellä</button>
                  <button type="button" data-testid="guide-all" aria-pressed={s.keys.length === 4} onClick={() => set(() => ({...seeded(['mac', 'phone', 'desktop', 'key']), os: null}))}>Neljä laitetta</button>
                </span>
              ) : null}
              {n === 10 && at === 10 ? (
                <span className="sd-gsub">
                  {([['signin', 'Seuraava kirjautuminen'], ['expired', 'Vanhentunut linkki'], ['used', 'Käytetty linkki'], ['nopasskey', 'Ei pääsyavaimia']] as const).map(([sc, l]) => (
                    <button type="button" key={sc} data-testid={`guide-err-${sc}`} aria-pressed={s.scene === sc} onClick={() => set(() => ({scene: sc, os: null}))}>{l}</button>
                  ))}
                </span>
              ) : null}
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
  if (path === '/api/v1/account/git-identity') return json({schema_version: 1, name: '', email: '', source: '~/.gitconfig', suggested_name: 'Aino Virtanen', suggested_email: 'aino@example.org', emails: []});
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
  const set = (fn: (s: S) => Partial<S>) => setS((p) => {
    const next = {...p, ...fn(p)};
    const n = STEP[next.scene];
    return next.seen.includes(n) ? next : {...next, seen: [...next.seen, n]};
  });
  const restart = () => { setS(fresh()); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, set, toast: setNote}}>
      <div className={`sd-review variant-${direction}`} data-direction={direction}>
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <span className="rq-state">Simuloitu: ei verkkoa, nimet ja osoitteet keksittyjä</span>
          <ol className="rq-lines" data-testid="direction-lines">
            {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
          </ol>
          <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
        </header>
        <div className="sd-body">
          <Guide restart={restart} />
          <main className="sd-stage" key={gen}>
            <PiModelsProvider enabled={false}>
              <MemoryRouter initialEntries={['/workspaces']}>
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
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
