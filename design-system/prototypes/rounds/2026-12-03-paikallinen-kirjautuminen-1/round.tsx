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
  checkName, CODE, HOST, INSTALL_AT, INSTALL_CMD, INSTALL_LINK, INSTALL_UNTIL, KIND_ICON, KIND_NAME, type Kind,
  LINK_CMD, type Passkey, PROMPT, RECOVER_AT, RECOVER_CODE, RECOVER_DAY, RECOVER_LINK, RECOVER_UNTIL, SSH_USER, SUGGEST,
} from './text';
import './round.css';

export const title = 'Paikallinen kirjautuminen 1: yksin ylläpitävä omistaja';
export const check = {
  ready: '[data-testid="term-window"]',
  clicks: [
    ['[data-testid="term-link"]', '[data-testid="name-suggest-0"]', '[data-testid="create-passkey"]', '[data-testid="os-touch"]', '[data-testid="os-confirm"]', '[data-testid="guide-step-5"]'],
    ['[data-testid="term-link"]', '[data-testid="code-autotype"]', '[data-testid="confirm-continue"]', '[data-testid="name-suggest-0"]', '[data-testid="create-passkey"]', '[data-testid="os-hello"]', '[data-testid="os-confirm"]'],
    ['[data-testid="term-qr"]', '[data-testid="name-suggest-0"]', '[data-testid="create-passkey"]', '[data-testid="phone-os-confirm"]', '[data-testid="phone-open-desktop"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]'],
  ],
};

// proto-local-sign-in, round 1 (maintainer 3.12.2026: local sign-in for a
// lone administrator sounds good in principle; make a simulated demo to walk
// through). Signing in to a fresh installation without GitHub: the install
// prints a one-time link, the owner picks a Linux account name and creates a
// passkey, signs in again with one prompt, manages passkeys in Settings and
// recovers a lost one with one root command. The picker's axis is how the
// first browser proves it may become the owner:
//   1 · Linkki    the link alone: whoever opens it within 30 minutes, once.
//   2 · Koodi     the link opens a page with a short code that is typed back
//                 into the waiting terminal; a leaked link is useless alone.
//   3 · Puhelin   the terminal shows a QR code; the phone becomes the owner's
//                 first device and confirms the computer's sign-ins.
// Shared: the terminal, the setup page (production OnboardingFrame classes,
// Button, TextField), the simulated browser/OS passkey dialog, the Habitat
// shell (AppShell, WorkspaceRail, AccountShelf) and Settings › Tili
// (AccountSettings) with the round's Kirjautuminen card portalled in.
// Nothing is fetched: /api answers are synthetic.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['1 · Linkki', '2 · Koodi', '3 · Puhelin'];
const LINES = [
  '1 · Linkki: kertakäyttölinkki yksin riittää, kun se avataan 30 minuutissa; selain kysyy tilin nimen ja luo pääsyavaimen.',
  '2 · Koodi: linkki näyttää lyhyen koodin, joka kirjoitetaan takaisin odottavaan päätteeseen; vuotanut linkki ei yksin riitä.',
  '3 · Puhelin: pääte näyttää QR-koodin, puhelin on omistajan ensimmäinen laite, ja se vahvistaa tietokoneen kirjautumiset.',
];
const RECOMMEND = 'Suositus: 1 · Linkki. Linkki on voimassa 30 minuuttia, toimii kerran ja kuluu vasta, kun pääsyavain on luotu, ja asentaja avaa sen yleensä heti itse. Koodi suojaa vuotanutta linkkiä vastaan, mutta vaatii, että asennus odottaa päätteessä. Puhelin antaa vahvimman varmuuskopion (synkronoitu pääsyavain), mutta jokainen kirjautuminen kulkee kahden laitteen kautta, kunnes kone lisätään.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Scene = 'install' | 'confirm' | 'setup' | 'phone' | 'home' | 'signin' | 'settings' | 'recover-term' | 'recover' | 'expired' | 'used' | 'nopasskey';
type Purpose = 'create' | 'signin' | 'add' | 'recover';
type Os = {purpose: Purpose; stage: 'choose' | Kind | 'done'} | null;
type S = {
  scene: Scene;
  account: string;
  display: string;
  keys: Passkey[];
  nextId: number;
  /** The passkey this computer holds itself, if any. */
  device: Kind | null;
  os: Os;
  codeOk: boolean;
  typed: string;
  tries: number;
  ran: boolean;
  phoneStage: 'form' | 'sheet' | 'done';
  offerLaptop: boolean;
  recoverStage: 'key' | 'revoke';
  revoke: number[];
  first: boolean;
  seen: number[];
};
const fresh = (): S => ({
  scene: 'install', account: SSH_USER, display: '', keys: [], nextId: 1, device: null, os: null,
  codeOk: false, typed: '', tries: 0, ran: false, phoneStage: 'form', offerLaptop: false,
  recoverStage: 'key', revoke: [], first: false, seen: [1],
});
/** The owner as the earlier steps would have left them, for jumping ahead. */
function seeded(dir: number, laptop = true): Partial<S> {
  const keys: Passkey[] = dir === 2
    ? [{id: 1, kind: 'phone', name: KIND_NAME.phone, added: '3.12.2026', used: '3.12.2026'}, ...(laptop ? [{id: 2, kind: 'touch' as Kind, name: KIND_NAME.touch, added: '3.12.2026', used: 'tänään'}] : [])]
    : [{id: 1, kind: 'touch', name: KIND_NAME.touch, added: '3.12.2026', used: 'tänään'}];
  return {account: 'aino-habitat', display: 'Aino Virtanen', keys, nextId: 3, device: dir === 2 && !laptop ? null : 'touch', codeOk: true, phoneStage: 'done', os: null};
}
type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);
const STEP: Record<Scene, number> = {install: 1, confirm: 2, setup: 2, phone: 2, home: 3, signin: 4, settings: 5, 'recover-term': 6, recover: 6, expired: 7, used: 7, nopasskey: 7};

// ---------- Simulated surfaces ----------

/** Deterministic QR-like pattern with the three finder squares. */
function Qr({seed, size = 132, testId, onPress}: {seed: number; size?: number; testId?: string; onPress?: () => void}) {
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
  return onPress ? <button type="button" className="sd-qr-btn" data-testid={testId} onClick={onPress} aria-label="Skannaa QR-koodi puhelimella">{svg}</button> : svg;
}

function Terminal({title: t, children, testId = 'term-window'}: {title?: string; children: ReactNode; testId?: string}) {
  return (
    <section className="sd-term" data-testid={testId} aria-label="Pääte (simuloitu SSH-istunto)">
      <header><span className="sd-dots" aria-hidden="true"><i /><i /><i /></span><span>{t ?? `${SSH_USER}@habitat: ~ — ssh`}</span></header>
      <div className="sd-term-body">{children}</div>
    </section>
  );
}

function Browser({url, children, wide = true}: {url: string; children: ReactNode; wide?: boolean}) {
  const {s} = use();
  return (
    <section className={`sd-browser${wide ? '' : ' sd-browser-narrow'}`} data-testid="browser-window" aria-label="Selain (simuloitu)">
      <header>
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="sd-url"><Icon name="lock" /><span>{url}</span></span>
      </header>
      <div className="sd-viewport">
        {children}
        {s.os ? <OsDialog /> : null}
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

function OsDialog() {
  const {s, dir, set} = use();
  const os = s.os!;
  const verb = os.purpose === 'signin' ? 'Kirjaudu sivustolle' : 'Luo pääsyavain sivustolle';
  const finish = (kind: Kind) => set((p) => complete(p, dir, kind));
  const pick = (stage: Kind) => set(() => ({os: {...os, stage}}));
  const known = os.purpose === 'signin' && s.device && os.stage === s.device;
  return (
    <div className="sd-os-scrim">
      <div className="sd-os" role="dialog" aria-label={`${verb} ${HOST}`} data-testid="os-dialog">
        <p className="sd-os-src">Selaimen ja käyttöjärjestelmän ikkuna · simuloitu</p>
        <h3>{verb} <b>{HOST}</b></h3>
        <p className="sd-os-acct">{os.purpose === 'signin' ? `${s.account}${known ? ` · ${KIND_NAME[s.device!]}` : ''}` : `Tili: ${s.account}`}</p>
        {os.stage === 'choose' ? (
          <>
            <p>Mihin pääsyavain tallennetaan?</p>
            <div className="sd-os-list">
              <button type="button" data-testid="os-touch" onClick={() => pick('touch')}><Icon name="laptop" /><span><b>Tämä Mac</b><small>Touch ID, iCloud-avainnippu</small></span></button>
              <button type="button" data-testid="os-phone" onClick={() => pick('phone')}><Icon name="qr" /><span><b>iPhone, iPad tai Android-laite</b><small>Skannaa QR-koodi puhelimella</small></span></button>
              <button type="button" data-testid="os-hello" onClick={() => pick('hello')}><Icon name="shield" /><span><b>Windows Hello</b><small>Kasvot, sormenjälki tai PIN</small></span></button>
              <button type="button" data-testid="os-key" onClick={() => pick('key')}><Icon name="key" /><span><b>Turva-avain</b><small>USB- tai NFC-avain</small></span></button>
            </div>
          </>
        ) : os.stage === 'touch' ? (
          <div className="sd-os-do">
            <button type="button" className="sd-touch" data-testid="os-confirm" onClick={() => finish('touch')} aria-label="Kosketa Touch ID:tä"><span /></button>
            <p>Kosketa Touch ID:tä {os.purpose === 'signin' ? 'kirjautuaksesi' : 'tallentaaksesi pääsyavaimen'}.</p>
          </div>
        ) : os.stage === 'phone' ? (
          <div className="sd-os-do">
            <Qr seed={os.purpose === 'signin' ? 77 : 41} />
            <p>Skannaa puhelimen kameralla ja vahvista puhelimessa. Puhelimen Bluetoothin pitää olla päällä, koska se todistaa puhelimen olevan lähellä.</p>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('phone')}>Simuloi: puhelin vahvisti</button>
          </div>
        ) : os.stage === 'hello' ? (
          <div className="sd-os-do">
            <p><b>Windows-suojaus</b><br />Vahvista henkilöllisyytesi antamalla PIN-koodi.</p>
            <span className="sd-pin" aria-label="PIN-koodi kirjoitettu">● ● ● ● ● ●</span>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('hello')}>OK</button>
          </div>
        ) : os.stage === 'key' ? (
          <div className="sd-os-do">
            <span className="sd-keyicon"><Icon name="key" /></span>
            <p>Aseta turva-avain ja kosketa sitä.</p>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => finish('key')}>Simuloi: kosketa avainta</button>
          </div>
        ) : null}
        <div className="sd-os-foot">
          {os.purpose === 'signin' && os.stage !== 'phone' ? (
            <button type="button" className="sd-os-link" data-testid="os-other" onClick={() => pick('phone')}>Käytä toista laitetta</button>
          ) : os.stage !== 'choose' && os.purpose !== 'signin' ? (
            <button type="button" className="sd-os-link" onClick={() => pick('choose' as never)}>Muu tapa</button>
          ) : <span />}
          <button type="button" className="sd-os-cancel" data-testid="os-cancel" onClick={() => set(() => ({os: null}))}>Peruuta</button>
        </div>
      </div>
    </div>
  );
}

/** What a finished passkey ceremony leaves behind, by purpose. */
function complete(p: S, dir: number, kind: Kind): Partial<S> {
  const purpose = p.os!.purpose;
  if (purpose === 'signin') {
    const keys = p.keys.map((k) => (k.kind === kind ? {...k, used: 'juuri nyt'} : k));
    return {os: null, keys, scene: 'home', first: false, offerLaptop: dir === 2 && !p.device};
  }
  const key: Passkey = {id: p.nextId, kind, name: KIND_NAME[kind], added: purpose === 'recover' ? '9.2.2027' : 'tänään', used: 'juuri nyt', fresh: true};
  const keys = [...p.keys.map((k) => ({...k, fresh: false})), key];
  const device = kind === 'phone' ? p.device : kind;
  if (purpose === 'recover') return {os: null, keys, nextId: p.nextId + 1, device, recoverStage: 'revoke', revoke: p.keys.map((k) => k.id)};
  if (purpose === 'add') return {os: null, keys, nextId: p.nextId + 1, device, offerLaptop: false};
  return {os: null, keys, nextId: p.nextId + 1, device, scene: 'home', first: true};
}

// ---------- Scenes ----------

function InstallTerm({recover = false}: {recover?: boolean}) {
  const {s, dir, set} = use();
  const link = recover ? RECOVER_LINK : INSTALL_LINK;
  const until = recover ? RECOVER_UNTIL : INSTALL_UNTIL;
  const open = () => set(() => (dir === 1 ? {scene: 'confirm', typed: '', tries: 0, codeOk: false} : recover ? {scene: 'recover', recoverStage: 'key'} : {scene: 'setup'}));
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
          <p>{recover ? `Omistajan palautuslinkki tilille ${s.account}:` : 'Ota palvelin käyttöön omistajana.'}</p>
          {dir === 2 ? (
            <>
              <p>Skannaa QR-koodi puhelimen kameralla:</p>
              <div className="sd-term-qr"><Qr seed={recover ? 19 : 7} size={150} testId="term-qr" onPress={() => set(() => (recover ? {scene: 'recover', recoverStage: 'key'} : {scene: 'phone', phoneStage: 'form'}))} /></div>
              <p>Ei puhelinta käsillä? Avaa linkki selaimessa:</p>
            </>
          ) : <p>Avaa tämä linkki selaimessa:</p>}
          <p className="sd-indent"><button type="button" className="sd-link" data-testid="term-link" onClick={open}>{link}</button></p>
          <p>&nbsp;</p>
          <p>Linkki toimii kerran ja vanhenee 30 minuutissa (klo {until}).</p>
          {recover ? <p>Sillä voi lisätä uuden pääsyavaimen. Vanhat pääsyavaimet toimivat, kunnes poistat ne.</p> : <p>Uusi linkki tarvittaessa: <span className="sd-cmd">{LINK_CMD}</span></p>}
          {dir === 1 ? (
            <>
              <p>&nbsp;</p>
              <p>Selain näyttää koodin. Kirjoita se tähän, niin selain saa jatkaa.</p>
              <CodePrompt recover={recover} />
            </>
          ) : <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>}
        </>
      ) : null}
    </>
  );
}

function CodePrompt({recover}: {recover: boolean}) {
  const {s, set} = use();
  const code = recover ? RECOVER_CODE : CODE;
  const norm = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const submit = (v: string) => set((p) => (norm(v) === norm(code) ? {codeOk: true, typed: v} : {tries: p.tries + 1, typed: ''}));
  if (s.codeOk) return (<><p>Vahvistuskoodi: {code}</p><p><span className="sd-ok">✓</span> Selain vahvistettu. Jatka selaimessa.</p><p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p></>);
  if (s.tries >= 3) return <p className="sd-err">Liian monta väärää koodia. Linkki mitätöitiin; aja {LINK_CMD} uudelleen.</p>;
  return (
    <>
      {s.tries > 0 ? <p className="sd-err">Koodi ei täsmää ({s.tries}/3). Katso koodi selaimesta.</p> : null}
      <form className="sd-codeline" onSubmit={(e) => { e.preventDefault(); submit(s.typed); }}>
        <label htmlFor="term-code">Vahvistuskoodi:</label>
        <input id="term-code" data-testid="term-code" value={s.typed} autoComplete="off" spellCheck={false}
          onChange={(e) => { const v = e.target.value; set(() => ({typed: v})); }} />
      </form>
      <p className="sd-sim"><button type="button" data-testid="code-autotype" onClick={() => submit(code)}>Simuloi: kirjoita oikea koodi</button>
        <button type="button" data-testid="code-wrong" onClick={() => submit('AAA-000')}>Simuloi: väärä koodi</button></p>
    </>
  );
}

function ConfirmPage({recover = false}: {recover?: boolean}) {
  const {s, set} = use();
  const code = recover ? RECOVER_CODE : CODE;
  return (
    <PageFrame route={recover ? ['Vahvistus', 'Uusi pääsyavain', 'Vanhat avaimet'] : ['Vahvistus', 'Omistajan tili', 'Pääsyavain']} at={0}>
      <header className="sd-head">
        <p className="eyebrow">{recover ? 'Pääsyn palautus' : 'Ensimmäinen käyttöönotto'}</p>
        <h1>Vahvista, että olet palvelimen ääressä</h1>
      </header>
      {s.codeOk ? (
        <>
          <InlineNotice tone="success" title="Vahvistettu päätteestä" description="Pääte hyväksyi koodin, joten tämä selain saa jatkaa. Koodi on käytetty." />
          <Button data-testid="confirm-continue" size="page" label="Jatka" onPress={() => set(() => (recover ? {scene: 'recover', recoverStage: 'key'} : {scene: 'setup'}))} />
        </>
      ) : (
        <>
          <p>Kirjoita tämä koodi päätteeseen, jossa {recover ? 'ajoit komennon' : 'asennus odottaa'}. Näin palvelin tietää, että linkin avannut selain on samalla ihmisellä kuin SSH-yhteys.</p>
          <p className="sd-code" data-testid="confirm-code" aria-label={`Koodi ${code.split('').join(' ')}`}>{code}</p>
          <p className="sd-muted">Odotetaan päätettä… Koodi vaihtuu, jos sivu ladataan uudelleen. Linkki on voimassa klo {recover ? RECOVER_UNTIL : INSTALL_UNTIL} asti.</p>
        </>
      )}
    </PageFrame>
  );
}

function NameFields({prefix = ''}: {prefix?: string}) {
  const {s, set} = use();
  const c = checkName(s.account);
  return (
    <div className="sd-fields">
      <TextField data-testid={`${prefix}display`} label="Nimesi" value={s.display} onChange={(v) => set(() => ({display: v}))} hint="Näkyy Habitatissa ja muille, jotka kutsut. Voi jättää tyhjäksi." />
      <TextField data-testid={`${prefix}account`} label="Linux-tilin nimi" mono value={s.account}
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
              <ControlButton key={n} size="row" variant="secondary" data-testid={`${prefix}name-suggest-${i}`} onPress={() => set(() => ({account: n}))}>{n}</ControlButton>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SetupPage({compact = false}: {compact?: boolean}) {
  const {s, dir, set} = use();
  const c = checkName(s.account);
  const route = dir === 1 ? ['Vahvistus', 'Omistajan tili', 'Pääsyavain'] : ['Omistajan tili', 'Pääsyavain', 'Habitat'];
  const at = dir === 1 ? 1 : 0;
  const create = () => (compact ? set(() => ({phoneStage: 'sheet'})) : set(() => ({os: {purpose: 'create', stage: 'choose'}})));
  return (
    <PageFrame route={compact ? undefined : route} at={at}>
      <header className="sd-head">
        <p className="eyebrow">Ensimmäinen käyttöönotto</p>
        <h1>Ota palvelin käyttöön omistajana</h1>
      </header>
      <p>Tämä linkki tekee sinusta palvelimen <code>{HOST}</code> omistajan. Omistaja hallitsee palvelinta selaimessa ja kutsuu muut. Salasanaa ei tule: kirjaudut pääsyavaimella, joka pysyy {compact ? 'puhelimessasi' : 'laitteessasi'}.</p>
      <NameFields />
      <Button data-testid="create-passkey" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={create} />
      <p className="sd-muted">Linkki toimii klo {INSTALL_UNTIL} asti ja kuluu vasta, kun pääsyavain on luotu, joten keskeytetyn yrityksen voi aloittaa alusta.</p>
    </PageFrame>
  );
}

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
          <Button data-testid="recover-create" size="page" label="Luo uusi pääsyavain" onPress={() => set(() => ({os: {purpose: 'recover', stage: 'choose'}}))} />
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
                  <Icon name={KIND_ICON[k.kind]} /><span><b>{k.name}</b><small>Lisätty {k.added} · viimeksi käytetty {k.used}</small></span>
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
  const {s, dir, set} = use();
  return (
    <PageFrame>
      <section className="ah-login-card" aria-labelledby="login-title">
        <header>
          <p className="eyebrow">Open Habitat</p>
          <h1 id="login-title">Tervetuloa takaisin</h1>
        </header>
        <p>Kirjaudu palvelimelle {HOST} pääsyavaimella.{dir === 2 && !s.device ? ' Pääsyavain on puhelimessasi: selain näyttää QR-koodin, ja puhelin vahvistaa.' : ''}</p>
        <Button data-testid="signin-passkey" size="page" label="Kirjaudu pääsyavaimella" onPress={() => set((p) => ({os: {purpose: 'signin', stage: p.device ?? 'phone'}}))} />
        <p className="sd-muted">Kadonnut pääsyavain? Palvelimen pääkäyttäjä tekee uuden kertakäyttölinkin komennolla <code>{LINK_CMD}</code>.</p>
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
        <div>
          <p><b>Avaa puhelimella</b></p>
          <Qr seed={7} size={120} />
        </div>
        <div className="sd-actions">
          <Button data-testid="nopasskey-copy" size="page" variant="secondary" label="Kopioi linkki" onPress={() => toast('Linkki kopioitu leikepöydälle (simuloitu).')} />
        </div>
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
      <p>Tällä linkillä luotiin jo omistajan pääsyavain {'3.12.2026'} klo 14.04. Jos se olit sinä, kirjaudu sisään.</p>
      <p>Jos et ollut, joku muu avasi linkin ennen sinua. Tee uusi linkki päätteessä ja poista tuntematon pääsyavain palautuksen yhteydessä:</p>
      <pre className="sd-pre">{LINK_CMD}</pre>
      <Button data-testid="used-signin" size="page" label="Kirjaudu sisään" onPress={() => set(() => ({scene: 'signin'}))} />
    </PageFrame>
  );
}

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

function Home() {
  const {s, dir, set, toast} = use();
  const name = s.display ? s.display.split(' ')[0] : s.account;
  return (
    <div className="sd-home" data-testid="habitat-home">
      {s.offerLaptop ? (
        <InlineNotice tone="info" data-testid="offer-laptop" title="Tallennetaanko pääsyavain myös tähän koneeseen?"
          description="Kirjauduit puhelimella. Kun tällä koneella on oma pääsyavain, seuraava kirjautuminen on yksi kosketus ilman puhelinta."
          actions={[
            {label: 'Tallenna tähän koneeseen', testId: 'offer-laptop-yes', onPress: () => set(() => ({os: {purpose: 'add', stage: 'choose'}}))},
            {label: 'Ei nyt', testId: 'offer-laptop-no', onPress: () => set(() => ({offerLaptop: false}))},
          ]} />
      ) : null}
      <h2>{s.first ? `Tervetuloa, ${name}` : `Hei, ${name}`}</h2>
      <p>{s.first
        ? <>Palvelin <code>{HOST}</code> on valmis, ja olet sen omistaja. Linux-tilisi on <code>{s.account}</code>, ja agentit ajetaan sen oikeuksin.</>
        : <>Kirjauduit omistajana tilille <code>{s.account}</code>.</>}</p>
      <div className="sd-empty">
        <p>Sinulla ei ole vielä työtiloja. Työtila on kansio, jossa agentti tekee työtä: tyhjä kansio tai kloonattu repositorio.</p>
        <div className="sd-actions">
          <Button data-testid="home-new" size="row" label="Uusi työtila" onPress={() => toast('Työtilan luonti ei ole tässä demossa.')} />
          <Button data-testid="home-settings" size="row" variant="secondary" label="Kirjautumisen asetukset" onPress={() => set(() => ({scene: 'settings'}))} />
        </div>
      </div>
      {s.keys.length === 1 && !s.offerLaptop ? (
        <p className="sd-muted" data-testid="spare-hint">Sinulla on yksi pääsyavain{dir === 2 ? ' puhelimessa' : ''}. Lisää varalle toinen laite asetuksista, niin kadonnut laite ei vaadi palvelimen päätettä.</p>
      ) : null}
    </div>
  );
}

function SignInCard() {
  const {s, set} = use();
  const [rename, setRename] = useState<Passkey | null>(null);
  const [draft, setDraft] = useState('');
  const [remove, setRemove] = useState<Passkey | null>(null);
  const last = s.keys.length === 1;
  return (
    <>
      <h3 className="s-h3">Kirjautuminen</h3>
      <Surface pad="none" divided className="s-card" data-testid="signin-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Pääsyavaimet</strong><span className="s-desc">Kirjaudut tilille {s.account} pääsyavaimella. Salasanaa ei ole. Kaksi laitetta on hyvä varmistus.</span></div>
          <div className="s-val"><Button data-testid="passkey-add" size="row" variant="secondary" label="Lisää pääsyavain" onPress={() => set(() => ({os: {purpose: 'add', stage: 'choose'}}))} /></div>
        </div>
        {s.keys.map((k) => (
          <div className={`s-row s-marked sd-key${k.fresh ? ' sd-fresh' : ''}`} key={k.id} data-testid={`passkey-${k.id}`}>
            <span className="sd-key-icon" aria-hidden="true"><Icon name={KIND_ICON[k.kind]} /></span>
            <div className="s-lbl">
              <strong>{k.name}{s.device === k.kind && k.kind !== 'phone' ? <span className="sd-badge">tämä laite</span> : null}</strong>
              <span className="s-desc">Lisätty {k.added} · viimeksi käytetty {k.used}</span>
            </div>
            <div className="s-val sd-key-actions">
              <ControlButton size="row" variant="quiet" aria-label={`Nimeä ${k.name} uudelleen`} data-testid={`passkey-rename-${k.id}`} onPress={() => { setDraft(k.name); setRename(k); }}><Icon name="pencil" /></ControlButton>
              <ControlButton size="row" variant="quiet" className="sd-del" aria-label={`Poista ${k.name}`} data-testid={`passkey-remove-${k.id}`} isDisabled={last}
                tooltip={last ? 'Viimeistä pääsyavainta ei voi poistaa' : undefined} onPress={() => setRemove(k)}><Icon name="trash" /></ControlButton>
            </div>
          </div>
        ))}
        {last ? <p className="s-desc sd-last">Viimeistä pääsyavainta ei voi poistaa täältä, koska tilille ei sen jälkeen pääsisi. Lisää ensin toinen.</p> : null}
        <div className="s-row">
          <div className="s-lbl"><strong>Jos kaikki pääsyavaimet katoavat</strong>
            <span className="s-desc">Palvelimen pääkäyttäjä tekee päätteessä uuden kertakäyttölinkin, jolla lisätään uusi pääsyavain: <code>{LINK_CMD}</code></span></div>
        </div>
      </Surface>
      <ModalOverlay className="ah-overlay" isDismissable isOpen={Boolean(rename)} onOpenChange={(o) => { if (!o) setRename(null); }}>
        <Modal className="ah-modal">
          <AriaDialog className="ah-dialog" aria-label="Nimeä pääsyavain">
            <Heading slot="title">Nimeä pääsyavain</Heading>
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
          <AriaDialog className="ah-dialog" role="alertdialog" aria-label="Poista pääsyavain">
            <Heading slot="title">Poistetaanko {remove?.name}?</Heading>
            <p>Tällä pääsyavaimella ei voi enää kirjautua. Selaimet, joissa olet jo kirjautuneena sillä, kirjautuvat ulos. Laitteeseen jäävän avaimen voit poistaa laitteen omista asetuksista.</p>
            <div className="ah-dialog-actions">
              <ControlButton size="page" variant="secondary" slot="close">Peruuta</ControlButton>
              <ControlButton size="page" variant="danger" data-testid="remove-confirm"
                onPress={() => { const id = remove!.id; set((p) => ({keys: p.keys.filter((k) => k.id !== id), device: p.keys.find((k) => k.id === id)?.kind === p.device ? null : p.device})); setRemove(null); }}>Poista</ControlButton>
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

function HabitatShell({settings = false}: {settings?: boolean}) {
  return (
    <div className="sd-shell">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle="" rail={<Rail />} main={settings ? <SettingsView /> : <Home />} />
      </StatusBellProvider>
    </div>
  );
}

/** Direction 3's phone: the setup page, the phone's own passkey sheet, done. */
function Phone() {
  const {s, set} = use();
  return (
    <section className="sd-phone" data-testid="phone" aria-label="Puhelin (simuloitu)">
      <div className="sd-phone-bar"><span>9.41</span><span className="sd-phone-url"><Icon name="lock" />{HOST}</span></div>
      <div className="sd-phone-screen">
        {s.phoneStage === 'done' ? (
          <PageFrame>
            <header className="sd-head"><p className="eyebrow">Valmis</p><h1>Olet palvelimen omistaja</h1></header>
            <p>Pääsyavain on tallennettu tähän puhelimeen ja iCloud-avainnippuun. Tili <code>{s.account}</code> on luotu.</p>
            <p>Jatka tietokoneella: avaa <code>{HOST}</code> ja valitse Kirjaudu pääsyavaimella. Tämä puhelin vahvistaa.</p>
            <Button data-testid="phone-open-desktop" size="page" label="Simuloi: avaa tietokoneella" onPress={() => set(() => ({scene: 'signin'}))} />
          </PageFrame>
        ) : <SetupPage compact />}
        {s.phoneStage === 'sheet' ? (
          <div className="sd-sheet-scrim">
            <div className="sd-sheet" role="dialog" aria-label="Tallennetaanko pääsyavain">
              <p className="sd-os-src">Puhelimen ikkuna · simuloitu</p>
              <span className="sd-faceid" aria-hidden="true"><Icon name="user" /></span>
              <h3>Tallennetaanko pääsyavain sivustolle {HOST}?</h3>
              <p>Tili {s.account}. Pääsyavain tallennetaan iCloud-avainnippuun ja on käytössä laitteillasi.</p>
              <button type="button" className="sd-os-primary" data-testid="phone-os-confirm"
                onClick={() => set((p) => ({phoneStage: 'done', keys: [{id: p.nextId, kind: 'phone', name: KIND_NAME.phone, added: 'tänään', used: 'juuri nyt'}], nextId: p.nextId + 1}))}>Jatka (Face ID)</button>
              <button type="button" className="sd-os-cancel" onClick={() => set(() => ({phoneStage: 'form'}))}>Peruuta</button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Stage() {
  const {s, dir} = use();
  const url = s.scene === 'signin' || s.scene === 'home' || s.scene === 'settings' ? `${HOST}${s.scene === 'settings' ? '/settings/tili' : s.scene === 'signin' ? '/sign-in' : '/workspaces'}` : `${HOST}/setup`;
  switch (s.scene) {
    case 'install': return <div className="sd-solo"><Terminal><InstallTerm /></Terminal></div>;
    case 'recover-term': return <div className="sd-solo"><Terminal><InstallTerm recover /></Terminal></div>;
    case 'confirm': {
      const recover = s.keys.length > 0;
      return <div className="sd-split"><Browser url={url} wide={false}><ConfirmPage recover={recover} /></Browser><Terminal><InstallTerm recover={recover} /></Terminal></div>;
    }
    case 'phone': return <div className="sd-split sd-split-phone"><Terminal><InstallTerm /></Terminal><Phone /></div>;
    case 'setup': return <div className="sd-solo"><Browser url={url}><SetupPage /></Browser></div>;
    case 'recover': return <div className="sd-solo"><Browser url={url}><RecoverPage /></Browser></div>;
    case 'signin': return <div className="sd-solo"><Browser url={url}><SignInPage /></Browser></div>;
    case 'home': return <div className="sd-solo"><Browser url={url}><HabitatShell /></Browser></div>;
    case 'settings': return <div className="sd-solo"><Browser url={url}><HabitatShell settings /></Browser></div>;
    default: return <div className="sd-solo"><Browser url={url}><ErrorPage kind={s.scene as 'expired'} /></Browser></div>;
  }
  void dir;
}

// ---------- The guide ----------

const STEPS = [
  'Asennus päättyy',
  'Ensimmäinen käynti',
  'Habitatissa omistajana',
  'Seuraava kirjautuminen',
  'Asetukset › Kirjautuminen',
  'Kadonnut pääsyavain',
  'Virhetilanteet',
];
function hint(s: S, dir: number): string {
  if (s.os) {
    if (s.os.stage === 'choose') return 'Valitse selaimen ikkunasta, mihin pääsyavain tallennetaan: Touch ID, puhelin (QR), Windows Hello tai turva-avain.';
    return 'Vahvista selaimen ikkunassa: kosketus, puhelin, PIN tai avain.';
  }
  switch (s.scene) {
    case 'install': return dir === 2 ? 'Asennus on valmis. Napsauta QR-koodia, joka simuloi puhelimen kameraa (tai linkkiä, jos puhelinta ei ole).' : 'Asennus on valmis. Napsauta päätteen kertakäyttölinkkiä, niin se aukeaa selaimeen.';
    case 'confirm': return s.codeOk ? 'Pääte hyväksyi koodin. Jatka selaimessa.' : 'Selain näyttää koodin. Kirjoita se päätteeseen (tai napsauta Simuloi: kirjoita oikea koodi).';
    case 'setup': return checkName(s.account).state === 'ok' ? 'Nimi on vapaa. Napsauta Luo pääsyavain.' : 'Ehdotettu nimi on SSH-tilisi ja siksi varattu. Valitse vapaa nimi tai kirjoita oma.';
    case 'phone': return s.phoneStage === 'form' ? (checkName(s.account).state === 'ok' ? 'Napsauta puhelimessa Luo pääsyavain.' : 'Puhelin avasi sivun. Valitse vapaa tilin nimi.') : s.phoneStage === 'sheet' ? 'Vahvista puhelimen ikkunassa (Face ID).' : 'Puhelin on omistaja. Avaa Habitat tietokoneella.';
    case 'home': return s.offerLaptop ? 'Tallenna pääsyavain myös tähän koneeseen tai jätä myöhemmäksi. Sitten kirjaudu ulos tilivalikosta ja takaisin (vaihe 4).' : s.first ? 'Olet sisällä. Kirjaudu ulos tilivalikosta (vasen alakulma) ja takaisin, tai siirry vaiheeseen 4.' : 'Avaa Kirjautumisen asetukset tai tilivalikosta Asetukset.';
    case 'signin': return 'Napsauta Kirjaudu pääsyavaimella: samalla laitteella se on yksi kosketus.';
    case 'settings': return 'Lisää toinen laite (puhelin QR-koodilla), nimeä pääsyavain uudelleen tai poista se.';
    case 'recover-term': return s.ran ? (dir === 2 ? 'Komento tulosti uuden QR-koodin ja linkin. Napsauta jompaakumpaa.' : 'Komento tulosti uuden kertakäyttölinkin. Napsauta sitä.') : 'Pääsyavain on kadonnut, ja olet uudella koneella. Aja komento päätteessä (napsauta sitä).';
    case 'recover': return s.recoverStage === 'key' ? 'Luo uusi pääsyavain tälle koneelle.' : 'Valitse, mitkä vanhat pääsyavaimet poistetaan.';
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
    if (n === 2) return {...base, scene: dir === 1 ? 'confirm' : dir === 2 ? 'phone' : 'setup'};
    if (n === 3) return {...base, ...seeded(dir, false), scene: 'home', first: dir !== 2, offerLaptop: dir === 2};
    if (n === 4) return {...base, ...seeded(dir), scene: 'signin'};
    if (n === 5) return {...base, ...seeded(dir), scene: 'settings'};
    if (n === 6) return {...base, ...seeded(dir), device: null, scene: 'recover-term'};
    return {...base, scene: 'expired'};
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
              {n === 7 && at === 7 ? (
                <span className="sd-gsub">
                  {([['expired', 'Vanhentunut linkki'], ['used', 'Käytetty linkki'], ['nopasskey', 'Ei pääsyavaimia']] as const).map(([sc, l]) => (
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
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
