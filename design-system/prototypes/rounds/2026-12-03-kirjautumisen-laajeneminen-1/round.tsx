import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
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
import {PeopleList, PeopleRow, SectionCard, SectionLead, SectionRow, SectionSubhead, ServerSection} from '../../../../web/src/components/ServerSection';
import {InlineNotice} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {Surface} from '../../../../web/src/components/Surface';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import {connectionStatus} from '../../../../web/src/app/WorkspaceRailView';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {
  APPLY_CMD, checkName, COMPANY, DOMAIN, EERO, FIX_DAY, HOST, INVITE_CMD, INVITE_LINK, INVITE_UNTIL, MIKKO, OUTSIDER, OWNER,
  PROMPT, PROV, type Prov, PROVS, RULE, type Rule, ruleEntry, SANNA, SITE, siteSource, SSH_USER,
} from './text';
import './round.css';

export const title = 'Kirjautumisen laajeneminen 1: kutsut, yrityksen kirjautuminen ja liittäminen';
export const check = {
  ready: '[data-testid="guide"]',
  clicks: [
    ['[data-testid="term-run"]', '[data-testid="term-invite-link"]', '[data-testid="join-create"]', '[data-testid="os-confirm"]', '[data-testid="to-owner-list"]', '[data-testid="guide-step-2"]', '[data-testid="term-apply"]', '[data-testid="term-to-settings"]', '[data-testid="state-try"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="first-create"]', '[data-testid="guide-step-3"]', '[data-testid="rule-chip-listed"]', '[data-testid="guide-step-4"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="os-confirm"]', '[data-testid="guide-step-5"]', '[data-testid="guide-owner"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]', '[data-testid="guide-step-6"]'],
    ['[data-testid="invite-open"]', '[data-testid="invite-create"]', '[data-testid="invite-open-eero"]', '[data-testid="join-create"]', '[data-testid="os-confirm"]', '[data-testid="to-owner-list"]', '[data-testid="guide-step-2"]', '[data-testid="source-add"]', '[data-testid="prov-google"]', '[data-testid="form-check"]', '[data-testid="form-enable"]', '[data-testid="state-try"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="first-create"]', '[data-testid="guide-step-3"]', '[data-testid="rule-listed"]', '[data-testid="listed-add"]', '[data-testid="guide-refused"]', '[data-testid="guide-step-4"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="os-confirm"]', '[data-testid="guide-reverse"]', '[data-testid="reverse-add"]', '[data-testid="os-confirm"]', '[data-testid="guide-step-5"]', '[data-testid="guide-owner"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="fix-secret"]', '[data-testid="guide-step-6"]'],
    ['[data-testid="invite-open"]', '[data-testid="invite-create"]', '[data-testid="invite-open-eero"]', '[data-testid="join-create"]', '[data-testid="os-confirm"]', '[data-testid="to-owner-list"]', '[data-testid="guide-step-2"]', '[data-testid="prov-chip-oidc"]', '[data-testid="term-apply"]', '[data-testid="term-to-settings"]', '[data-testid="guide-step-3"]', '[data-testid="listed-add"]', '[data-testid="guide-step-5"]', '[data-testid="guide-others"]', '[data-testid="guide-owner"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]'],
  ],
};

// proto-sign-in-growth, round 1. Starts where proto-local-sign-in settled:
// the owner signs in with a passkey made from a one-time link that root's
// `open-habitat host sign-in-link` prints; devices come through synced
// passkeys and the browser's own cross-device sign-in. This round walks how
// that grows: an invited colleague with their own passkey, a company sign-in
// source (GitHub or an OpenID Connect provider such as Entra ID, Google
// Workspace or Keycloak), who the provider admits, linking a provider to an
// existing account, the local passkey as the fallback when the provider is
// down, and what existing GitHub installations see. The picker's axis is
// where the administrator configures sign-in:
//   A · Päätteessä   everything in the site file over SSH as root; the
//                    browser only shows the state.
//   B · Selaimessa   the owner invites, adds the sign-in source and sets who
//                    it admits in Settings; the gateway keeps that state.
//   C · Jaettu       invites and individually allowed people in Settings
//                    (like today's runtime admission); the sign-in source and
//                    its company-wide rule in the site file. Recommended.
// Shared: the simulated terminal, browser windows and OS passkey dialog, the
// provider's own sign-in page, production OnboardingFrame classes, Button,
// TextField, InlineNotice, the ServerSection parts (SectionCard, PeopleList),
// AppShell, WorkspaceRail, AccountShelf and AccountSettings (Käyttäjät ja
// pääsy, Tili) with the round's cards portalled in. Nothing is fetched.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['A · Päätteessä', 'B · Selaimessa', 'C · Jaettu'];
const LINES = [
  'A · Päätteessä: kutsut, yrityksen kirjautuminen ja pääsysäännöt kirjoitetaan palvelimen asetustiedostoon pääkäyttäjänä (SSH); selain vain näyttää tilan.',
  'B · Selaimessa: omistaja kutsuu, lisää yrityksen kirjautumisen ja päättää, ketkä pääsevät sisään, Asetuksissa; palvelin tallentaa ne itse.',
  'C · Jaettu (suositus): kutsut ja yksittäiset henkilöt Asetuksissa, kuten pääsyn salliminen nyt; yrityksen kirjautuminen ja koko yritystä koskeva sääntö palvelimen asetustiedostossa.',
];
const RECOMMEND = 'Suositus: C · Jaettu. Kirjautumistapa päättää, kenen sanaan palvelin luottaa, kun joku sanoo olevansa joku: se asetetaan kerran, ja sen salasana pysyy pääkäyttäjän tiedostossa. Kutsut ja yksittäiset ihmiset ovat arkea, ja ylläpitäjä sallii ihmisiä selaimessa jo nyt. Hinta: rikkinäisen yrityskirjautumisen korjaus vaatii SSH:n.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Scene = 'invite' | 'source' | 'admission' | 'link' | 'fallback' | 'github';
type Dev = 'mac' | 'eero' | 'sanna' | 'other';
type Os = {dev: Dev; title: string; line: string; then: Partial<S>} | null;
type S = {
  scene: Scene;
  sub: string;
  prov: Prov;
  rule: Rule;
  ran: boolean;
  invited: boolean;
  inviteOpen: boolean;
  inviteAdmin: boolean;
  eeroJoined: boolean;
  eeroAccount: string;
  form: 'closed' | 'open' | 'checked';
  sourceOn: boolean;
  sannaIn: boolean;
  listed: string[];
  linked: boolean;
  sannaPasskey: boolean;
  fixed: boolean;
  fixRan: boolean;
  os: Os;
  seen: number[];
};
const fresh = (): S => ({
  scene: 'invite', sub: 'owner', prov: 'entra', rule: 'group', ran: false, invited: false, inviteOpen: false, inviteAdmin: false,
  eeroJoined: false, eeroAccount: 'eero', form: 'closed', sourceOn: false, sannaIn: false, listed: [], linked: false,
  sannaPasskey: false, fixed: false, fixRan: false, os: null, seen: [1],
});
const STEP: Record<Scene, number> = {invite: 1, source: 2, admission: 3, link: 4, fallback: 5, github: 6};
/** Google's sign-in carries no groups, so its group rule falls back to the domain. */
const effRule = (s: S): Rule => (s.rule === 'group' && !PROV[s.prov].group ? 'all' : s.rule);
const broken = (s: S) => s.scene === 'fallback' && !s.fixed;

type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);

const DEV: Record<Dev, {label: string; icon: 'laptop' | 'devices'; os: 'mac' | 'win'}> = {
  mac: {label: 'Ainon MacBook Air', icon: 'laptop', os: 'mac'},
  eero: {label: 'Eeron kannettava (Windows)', icon: 'laptop', os: 'win'},
  sanna: {label: 'Sannan työkone (Windows)', icon: 'devices', os: 'win'},
  other: {label: 'Tuomaksen kone', icon: 'devices', os: 'win'},
};

// ---------- Simulated surfaces ----------

function Terminal({children}: {children: ReactNode}) {
  return (
    <section className="sd-term" data-testid="term-window" aria-label="Pääte (simuloitu SSH-istunto)">
      <header><span className="sd-dots" aria-hidden="true"><i /><i /><i /></span><span>{`${SSH_USER}@habitat: ~ — ssh`}</span></header>
      <div className="sd-term-body">{children}</div>
    </section>
  );
}

function Browser({url, children, dev = 'mac'}: {url: string; children: ReactNode; dev?: Dev}) {
  const {s} = use();
  return (
    <section className={`sd-browser sd-browser-${DEV[dev].os}`} data-testid={`browser-${dev}`} aria-label={`Selain, ${DEV[dev].label} (simuloitu)`}>
      <header>
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="sd-device"><Icon name={DEV[dev].icon} />{DEV[dev].label}</span>
        <span className="sd-url"><Icon name="lock" /><span>{url}</span></span>
      </header>
      <div className="sd-viewport">
        {children}
        {s.os && s.os.dev === dev ? <OsDialog /> : null}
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

/** The browser's and the OS's own passkey dialog: Touch ID or Windows Hello. */
function OsDialog() {
  const {s, set} = use();
  const os = s.os!;
  const mac = DEV[os.dev].os === 'mac';
  return (
    <div className="sd-os-scrim">
      <div className="sd-os" role="dialog" aria-label={os.title} data-testid="os-dialog">
        <p className="sd-os-src">{mac ? 'Selaimen ja macOS:n ikkuna' : 'Selaimen ja Windowsin ikkuna'} · simuloitu</p>
        <h3>{os.title} <b>{HOST}</b></h3>
        <p className="sd-os-acct">{os.line}</p>
        {mac ? (
          <div className="sd-os-do">
            <button type="button" className="sd-touch" data-testid="os-confirm" onClick={() => set(() => ({...os.then, os: null}))} aria-label="Kosketa Touch ID:tä"><span /></button>
            <p>Kosketa Touch ID:tä.</p>
          </div>
        ) : (
          <div className="sd-os-do">
            <p><b>Windows-suojaus</b><br />Anna PIN-koodi.</p>
            <span className="sd-pin" aria-label="PIN-koodi kirjoitettu">● ● ● ● ● ●</span>
            <button type="button" className="sd-os-primary" data-testid="os-confirm" onClick={() => set(() => ({...os.then, os: null}))}>OK</button>
          </div>
        )}
        <div className="sd-os-foot"><span /><button type="button" className="sd-os-cancel" data-testid="os-cancel" onClick={() => set(() => ({os: null}))}>Peruuta</button></div>
      </div>
    </div>
  );
}

/** A command the reader runs by clicking it; the output follows. */
function Run({cmd, ran, testId, onRun}: {cmd: string; ran: boolean; testId: string; onRun: () => void}) {
  return (
    <p><span className="sd-prompt">{PROMPT}</span> {ran ? cmd : (
      <button type="button" className="sd-run" data-testid={testId} onClick={onRun}>{cmd} <kbd>↵</kbd></button>
    )}</p>
  );
}

function SitePre({lines, mark}: {lines: string[]; mark?: (l: string) => boolean}) {
  return (
    <pre className="sd-site" aria-label={`Ote tiedostosta ${SITE}`}>
      {lines.map((l, i) => <span key={i} className={mark?.(l) ? 'sd-site-new' : undefined}>{l}{'\n'}</span>)}
    </pre>
  );
}

// ---------- Step 1: the invitation ----------

function InviteTerm() {
  const {s, set} = use();
  return (
    <>
      <p className="sd-dim"># Kutsu tehdään pääkäyttäjänä, kuten omistajan oma linkki.</p>
      <Run cmd={INVITE_CMD} ran={s.ran} testId="term-run" onRun={() => set(() => ({ran: true, invited: true}))} />
      {s.ran ? (
        <>
          <p className="sd-dim">[sudo] salasana käyttäjälle {SSH_USER}: </p>
          <p>Kutsulinkki henkilölle Eero Laine (käyttäjä):</p>
          <p className="sd-indent"><button type="button" className="sd-link" data-testid="term-invite-link" onClick={() => set(() => ({sub: 'join'}))}>{INVITE_LINK}</button></p>
          <p>Linkki toimii kerran, {INVITE_UNTIL} asti. Eero valitsee tilin nimen ja luo pääsyavaimen.</p>
          <p>Kun pääsyavain on luotu, Eero lisätään asetustiedoston pääsylistaan (identities.admission).</p>
          <p>Peru kutsu: <span className="sd-cmd">sudo open-habitat host invite --cancel eero-laine</span></p>
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
        </>
      ) : null}
    </>
  );
}

function JoinPage() {
  const {s, set} = use();
  const [display, setDisplay] = useState(EERO.display);
  const c = checkName(s.eeroAccount);
  return (
    <PageFrame route={['Tili', 'Pääsyavain']} at={0}>
      <header className="sd-head">
        <p className="eyebrow">Kutsu</p>
        <h1>{OWNER.display} kutsui sinut palvelimelle</h1>
      </header>
      <p>Saat oman tilin palvelimelle <code>{HOST}</code>. Agentit ajetaan sinun omana Linux-käyttäjänäsi, eikä muilla ole pääsyä tiedostoihisi. Salasanaa ei tule: kirjaudut pääsyavaimella, joka pysyy laitteessasi.</p>
      <div className="sd-fields">
        <TextField data-testid="join-display" label="Nimesi" value={display} onChange={setDisplay} hint={`${OWNER.display} kirjoitti nimen kutsuun. Voit muuttaa sen.`} />
        <TextField data-testid="join-account" label="Linux-tilin nimi" mono value={s.eeroAccount}
          onChange={(v) => set(() => ({eeroAccount: v.trim()}))}
          hint={c.state === 'ok' ? c.text : undefined} error={c.state === 'ok' ? undefined : c.text} />
      </div>
      <Button data-testid="join-create" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({os: {dev: 'eero', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.eeroAccount}`, then: {sub: 'joined', eeroJoined: true, invited: true}}}))} />
      <p className="sd-muted">Kutsu toimii kerran, {INVITE_UNTIL} asti, ja kuluu vasta, kun pääsyavain on luotu. Se on avain tähän tiliin, joten sitä ei jaeta eteenpäin.</p>
    </PageFrame>
  );
}

// ---------- Habitat ----------

function Rail({name}: {name: string}) {
  const {toast} = use();
  const status = connectionStatus('live' as never, 'confirmed');
  return (
    <WorkspaceRail collapsed={false} serverLabel="habitat" connectionLabel={status.label} connectionTone={status.tone}
      sessionActions={<AccountShelf profile={{name, email: '', avatar_url: ''}} onSettings={() => toast('Demo vie Asetuksiin vaiheiden kautta.')} onLogout={() => toast('Uloskirjautuminen ei ole tässä demossa.')} />}
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={() => toast('Työtilan luonti ei ole tässä demossa.')} onToggle={noop} onFilter={noop} onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes what the rail draws here.
      {...({} as any)} />
  );
}

function Shell({name, main}: {name: string; main: ReactNode}) {
  return (
    <div className="sd-shell">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle="" rail={<Rail name={name} />} main={main} />
      </StatusBellProvider>
    </div>
  );
}

function Home({who}: {who: 'eero' | 'sanna'}) {
  const {s, set} = use();
  const p = who === 'eero' ? {...EERO, account: s.eeroAccount} : SANNA;
  return (
    <div className="sd-home" data-testid={`${who}-home`}>
      <h2>Tervetuloa, {p.display.split(' ')[0]}</h2>
      <p>{who === 'eero'
        ? <>Olet palvelimella <code>{HOST}</code>. Linux-tilisi on <code>{p.account}</code>, ja agentit ajetaan sen oikeuksin. Kirjaudut tällä koneella pääsyavaimella.</>
        : <>Kirjauduit {COMPANY}n tilillä {SANNA.email}. Linux-tilisi on <code>{SANNA.account}</code>. Kirjaudut jatkossa samalla yritystilillä; muuta ei tarvita.</>}</p>
      <div className="sd-empty">
        <p>Sinulla ei ole vielä työtiloja. Työtila on kansio, jossa agentti tekee työtä.</p>
        <div className="sd-actions">
          {who === 'eero' ? <Button data-testid="to-owner-list" size="row" label="Simuloi: Aino katsoo Asetuksista" onPress={() => set(() => ({sub: 'list'}))} />
            : <Button data-testid="to-admission" size="row" label="Seuraavaksi: ketkä pääsevät sisään" onPress={() => set(() => ({scene: 'admission', sub: 'rule'}))} />}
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

/** Production Settings with the round's content portalled in: after the
 * heading of Palvelimen ylläpito › Käyttäjät ja pääsy (the production body
 * is hidden), or after Tili's first card. */
function SettingsFrame({section, name, children}: {section: 'kayttajat' | 'tili'; name: string; children: ReactNode}) {
  const {toast} = use();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const find = () => {
      const anchor = host.current?.querySelector(section === 'tili' ? '.s-main > .s-card' : '.s-main > h2');
      if (!anchor) return false;
      let el = anchor.nextElementSibling as HTMLElement | null;
      if (!el?.classList.contains('sd-slot')) { el = document.createElement('div'); el.className = 'sd-slot'; anchor.after(el); }
      setSlot(el);
      return true;
    };
    if (find()) return;
    const o = new MutationObserver(() => { if (find()) o.disconnect(); });
    if (host.current) o.observe(host.current, {childList: true, subtree: true});
    return () => o.disconnect();
  }, [section]);
  return (
    <div className={`ah-settings-layer sd-settings-${section}`} data-testid={`settings-${section}`} ref={host}>
      <div className="ah-state">
        <AccountSettings profile={{name, email: '', avatar_url: ''}} name={name} csrf="prototype" administration={section === 'kayttajat'}
          routeSection={section} onNavigate={(p) => { if (!p.includes(`/${section}`)) toast('Muut osiot eivät ole tässä demossa.'); }}
          onClose={() => toast('Asetukset pysyvät auki tässä vaiheessa.')} onLogout={() => toast('Uloskirjautuminen ei ole tässä demossa.')} />
      </div>
      {slot ? createPortal(children, slot) : null}
    </div>
  );
}

// ---------- Settings › Käyttäjät ja pääsy (the owner) ----------


function SourceForm() {
  const {s, set} = use();
  const p = PROV[s.prov];
  return (
    <div className="sd-form" data-testid="source-form">
      <p className="sd-form-q">Mikä palvelu?</p>
      <div className="sd-provs">
        {PROVS.map((k) => (
          <button key={k} type="button" className="sd-opt" data-testid={`prov-${k}`} aria-pressed={s.prov === k}
            onClick={() => set(() => ({prov: k, rule: PROV[k].group ? 'group' : 'all', form: 'open'}))}>
            <Icon name={k === 'github' ? 'github' : 'shield'} /><span><b>{PROV[k].name}</b></span>
          </button>
        ))}
      </div>
      <div className="sd-fields">
        <TextField data-testid="form-issuer" label={s.prov === 'github' ? 'Palvelu' : 'Palvelun osoite (issuer)'} mono value={p.issuer} onChange={noop}
          hint={s.prov === 'github' ? 'GitHub on aina sama palvelu.' : 'Yrityksen kirjautumispalvelun osoite. Habitat hakee siitä loput asetukset itse.'} />
        <TextField data-testid="form-client" label="Sovelluksen tunnus (client ID)" mono value={s.prov === 'github' ? 'Iv1.8a61f9b3a7aba766' : '6b1d4e2a-93c7-4f0e-b5a8-1d2c3e4f5a6b'} onChange={noop}
          hint="Kun Habitat rekisteröidään yrityksen palveluun, palvelu antaa tunnuksen ja salaisuuden. Ne ovat Habitatin oma käyttäjätunnus ja salasana siellä." />
        <TextField data-testid="form-secret" label="Sovelluksen salaisuus (client secret)" mono value="••••••••••••••••••••" onChange={noop}
          hint="Palvelin tallentaa salaisuuden eikä näytä sitä enää." />
      </div>
      <div className="sd-callback">
        <p><b>Paluuosoite</b>: kopioi tämä yrityksen palvelun asetuksiin. Sinne palvelu palauttaa kirjautuneen henkilön.</p>
        <p className="sd-linkbox">{p.callback}</p>
      </div>
      {s.form === 'checked' ? (
        <ul className="sd-checks" data-testid="form-checks">
          <li><Icon name="check" /> Palvelu vastaa: {p.idp}</li>
          <li><Icon name="check" /> {s.prov === 'github' ? 'Tunnus ja salaisuus kelpaavat' : 'Palvelun asetukset löytyivät, ja osoite täsmää'}</li>
          <li><Icon name="check" /> Kirjautumissivulle tulee painike: {p.button}</li>
        </ul>
      ) : null}
      <div className="sd-actions">
        {s.form === 'checked'
          ? <Button data-testid="form-enable" size="row" label="Ota käyttöön" onPress={() => set(() => ({sourceOn: true, form: 'closed', sub: 'state'}))} />
          : <Button data-testid="form-check" size="row" label="Tarkista" onPress={() => set(() => ({form: 'checked'}))} />}
        <Button data-testid="form-cancel" size="row" variant="secondary" label="Peruuta" onPress={() => set(() => ({form: 'closed'}))} />
      </div>
    </div>
  );
}

function SourceRow() {
  const {s, dir, set, toast} = use();
  const p = PROV[s.prov];
  const inBrowser = dir === 1;
  if (s.scene === 'github') {
    return (
      <SectionRow label="GitHub" testId="source-github" description="Kirjautuminen GitHub-tunnuksella, kuten ennen. Asetettu palvelimen asetustiedostossa (gateway.oauth_client_id).">
        <span className="sd-state sd-ok-state"><Icon name="check" /> Toimii</span>
      </SectionRow>
    );
  }
  if (!s.sourceOn) {
    return (
      <SectionRow label="Yrityksen kirjautuminen" testId="source-off"
        description={inBrowser
          ? 'Ei käytössä. Esimerkiksi Microsoft Entra ID, Google Workspace, Keycloak tai GitHub: ihmiset kirjautuvat yrityksen tunnuksilla eivätkä tarvitse kutsua.'
          : <>Ei käytössä. Lisätään palvelimen asetustiedostoon (<code>{SITE}</code>), minkä jälkeen pääkäyttäjä ajaa <code>host apply</code>.</>}>
        {inBrowser && s.form === 'closed' ? <Button data-testid="source-add" size="row" variant="secondary" label="Lisää…" onPress={() => set(() => ({form: 'open'}))} /> : null}
      </SectionRow>
    );
  }
  const bad = broken(s);
  return (
    <div className="s-row sd-source" data-testid="source-on">
      <div className="s-lbl">
        <strong>{p.name}</strong>
        <span className="s-desc">Painike kirjautumissivulla: “{p.button}”. {inBrowser ? 'Asetettu Asetuksissa.' : 'Asetettu palvelimen asetustiedostossa.'}</span>
        <span className="s-desc"><code>{p.issuer}</code></span>
        {bad ? (
          <span className="sd-state sd-bad-state" data-testid="source-broken"><Icon name="warning" /> Ei toimi: {p.name} hylkää sovelluksen salaisuuden, joka vanheni 1.3.2027. Kukaan ei pääse sisään yritystilillä. Pääsyavaimet toimivat.</span>
        ) : (
          <span className="sd-state sd-ok-state" data-testid="source-ok"><Icon name="check" /> Toimii · tarkistettu {s.scene === 'fallback' ? `${FIX_DAY} 9.32` : '3.12.2026 14.52'}</span>
        )}
        {!inBrowser ? <span className="s-desc">Muuttaminen: muokkaa <code>{SITE}</code> ja aja <code>sudo open-habitat host apply</code>. Salaisuus on tiedostossa <code>/etc/open-habitat/secrets/oidc-yritys</code>.</span> : null}
      </div>
      {inBrowser ? (
        <div className="s-val sd-col">
          {bad ? <Button data-testid="fix-secret" size="row" label="Vaihda salaisuus…" onPress={() => { set(() => ({fixed: true})); toast('Uusi salaisuus liitetty yrityksen palvelusta ja tarkistettu (simuloitu).'); }} /> : null}
          <Button data-testid="source-change" size="row" variant="secondary" label="Vaihda palvelu…" onPress={() => toast('Ensimmäisessä vaiheessa yksi yrityksen kirjautuminen kerrallaan: uusi korvaa vanhan.')} />
        </div>
      ) : null}
    </div>
  );
}

function AdmissionCard() {
  const {s, dir, set} = use();
  const p = PROV[s.prov];
  const rule = effRule(s);
  const browserRule = dir === 1;
  const browserList = dir !== 0;
  return (
    <SectionCard testId="admission-card">
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sääntö</strong>
          <span className="s-desc">{browserRule ? 'Kuka saa tilin, kun hän kirjautuu yritystilillä ensimmäistä kertaa.' : 'Asetettu palvelimen asetustiedostossa yhdessä kirjautumistavan kanssa.'}</span>
        </div>
        {browserRule ? (
          <div className="sd-rules" role="radiogroup" aria-label="Ketkä pääsevät sisään">
            {(['all', 'group', 'listed'] as Rule[]).map((r) => {
              const off = r === 'group' && !p.group;
              return (
                <button key={r} type="button" role="radio" aria-checked={rule === r} className="sd-opt" data-testid={`rule-${r}`} disabled={off}
                  onClick={() => set(() => ({rule: r}))}>
                  <span><b>{RULE[r].name}{r === 'group' && p.group ? `: ${p.group}` : ''}</b><small>{off ? p.groupWhy : r === 'group' ? p.groupWhy : RULE[r].text}</small></span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="s-val"><span className="sd-state" data-testid="rule-readonly"><b>{RULE[rule].name}{rule === 'group' ? `: ${p.group}` : ''}</b></span></div>
        )}
      </div>
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sallitut henkilöt</strong>
          <span className="s-desc">{rule === 'listed' ? 'Vain nämä pääsevät sisään yritystilillä.' : 'Lisäksi nämä, vaikka sääntö ei koskisi heitä.'} Sähköposti sidotaan henkilön pysyvään tunnisteeseen ensimmäisellä kirjautumisella, minkä jälkeen osoitteen muutos ei vaikuta.</span>
          {s.listed.map((e) => <span key={e} className="sd-listed" data-testid="listed-row"><code>{e}</code> · odottaa ensimmäistä kirjautumista</span>)}
          {!browserList ? <span className="s-desc">Lisätään palvelimen asetustiedostoon.</span> : null}
        </div>
        {browserList ? (
          <div className="s-val">
            <Button data-testid="listed-add" size="row" variant="secondary" label={s.listed.includes(MIKKO.email) ? 'Lisätty' : `Salli ${MIKKO.email}`}
              onPress={() => set((q) => ({listed: q.listed.includes(MIKKO.email) ? q.listed : [...q.listed, MIKKO.email]}))} />
          </div>
        ) : null}
      </div>
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Ylläpitäjät</strong>
          <span className="s-desc">Ylläpitäjät nimetään erikseen, ei yrityksen ryhmästä. Sääntö antaa vain käyttäjän oikeudet.</span>
        </div>
      </div>
    </SectionCard>
  );
}

function InviteCard() {
  const {s, dir, set, toast} = use();
  if (dir === 0) {
    return (
      <SectionCard testId="invite-card">
        <SectionRow label="Kutsu henkilö" description={<>Kutsut tehdään päätteessä pääkäyttäjänä: <code>{INVITE_CMD}</code>. Komento tulostaa kertakäyttölinkin, jonka lähetät henkilölle.</>} />
      </SectionCard>
    );
  }
  return (
    <SectionCard testId="invite-card">
      <SectionRow label="Kutsu henkilö" description={s.sourceOn ? `Henkilölle, jolla ei ole ${COMPANY}n tiliä. Yrityksen ihmiset eivät tarvitse kutsua: he kirjautuvat yritystilillä.` : 'Saat kertakäyttölinkin, jonka lähetät henkilölle. Hän valitsee tilin nimen ja luo pääsyavaimen omalla laitteellaan.'}>
        {!s.inviteOpen && !s.invited ? <Button data-testid="invite-open" size="row" variant="secondary" label="Kutsu…" onPress={() => set(() => ({inviteOpen: true}))} /> : null}
      </SectionRow>
      {s.inviteOpen && !s.invited ? (
        <div className="s-row sd-block">
          <div className="sd-form">
            <TextField data-testid="invite-name" label="Nimi" value={EERO.display} onChange={noop} hint="Näkyy kutsusivulla. Henkilö voi muuttaa sen." />
            <label className="sd-check"><input type="checkbox" checked={s.inviteAdmin} onChange={(e) => set(() => ({inviteAdmin: e.target.checked}))} /> Ylläpitäjä</label>
            <div className="sd-actions"><Button data-testid="invite-create" size="row" label="Luo kutsulinkki" onPress={() => set(() => ({invited: true, inviteOpen: false}))} /></div>
          </div>
        </div>
      ) : null}
      {s.invited && !s.eeroJoined ? (
        <div className="s-row sd-block" data-testid="invite-link">
          <div className="sd-form">
            <p>Kutsulinkki henkilölle <b>{EERO.display}</b>{s.inviteAdmin ? ' (ylläpitäjä)' : ''}:</p>
            <p className="sd-linkbox">{INVITE_LINK}</p>
            <div className="sd-actions">
              <Button data-testid="invite-copy" size="row" variant="secondary" label="Kopioi linkki" onPress={() => toast('Linkki kopioitu (simuloitu). Lähetä se Eerolle esimerkiksi sähköpostilla.')} />
              <Button data-testid="invite-open-eero" size="row" label="Simuloi: Eero avaa linkin omalla koneellaan" onPress={() => set(() => ({sub: 'join'}))} />
            </div>
            <p className="sd-muted">Linkki toimii kerran, {INVITE_UNTIL} asti. Se on avain uuteen tiliin: lähetä se vain Eerolle. Voit perua sen henkilölistasta.</p>
          </div>
        </div>
      ) : null}
    </SectionCard>
  );
}

type Person = {key: string; name: string; you?: boolean; account: string; id: string; how: string; role: string; seen: string; pending?: boolean};
function people(s: S): Person[] {
  if (s.scene === 'github') return [
    {key: 'a', name: OWNER.display, you: true, account: 'ainov', id: 'github:583214', how: 'GitHub', role: 'Ylläpitäjä', seen: 'tänään'},
    {key: 'v', name: 'Ville Rantanen', account: 'villerantanen', id: 'github:9120447', how: 'GitHub', role: 'Käyttäjä', seen: 'eilen'},
    {key: 'l', name: 'Laura Niemi', account: 'lniemi', id: 'github:40718823', how: 'GitHub + pääsyavain', role: 'Käyttäjä', seen: '1.12.'},
  ];
  const prov = PROV[s.prov].short;
  const out: Person[] = [{key: 'a', name: OWNER.display, you: true, account: OWNER.account, id: OWNER.id, how: 'Pääsyavain', role: 'Omistaja', seen: 'tänään'}];
  if (s.eeroJoined) out.push({key: 'e', name: EERO.display, account: s.eeroAccount, id: EERO.id, how: s.linked ? `Pääsyavain + yritystili (${prov})` : 'Pääsyavain', role: s.inviteAdmin ? 'Ylläpitäjä' : 'Käyttäjä', seen: s.sub === 'list' ? 'juuri nyt' : 'tänään'});
  else if (s.invited) out.push({key: 'e', name: EERO.display, account: '–', id: 'kutsu', how: 'Kutsulinkki', role: s.inviteAdmin ? 'Ylläpitäjä' : 'Käyttäjä', seen: 'Kutsuttu · odottaa', pending: true});
  if (s.sannaIn) out.push({key: 's', name: SANNA.display, account: SANNA.account, id: SANNA.id, how: s.sannaPasskey ? `Yritystili (${prov}) + pääsyavain` : `Yritystili (${prov})`, role: 'Käyttäjä', seen: 'tänään'});
  for (const e of s.listed) out.push({key: e, name: MIKKO.display, account: '–', id: `oidc:yritys:email:${e}`, how: `Yritystili (${prov})`, role: 'Käyttäjä', seen: 'Sallittu · ei vielä kirjautunut', pending: true});
  return out;
}

function PeopleCard() {
  const {s, toast} = use();
  return (
    <PeopleList testId="people" actions columns={['Nimi', 'Kirjautuu']}>
      {people(s).map((p) => (
        <PeopleRow key={p.key} testId={`person-${p.key}`} name={<>{p.name}{p.you ? <span className="sd-badge">Sinä</span> : null}</>}
          detail={<small className="sd-who">{p.role} · {p.seen}<br /><code>{p.account}</code>{' · '}<code>{p.id}</code></small>}
          cells={[<b key="h" className="sd-how">{p.how}</b>]}
          end={p.you ? null : <ControlButton size="row" variant="quiet" aria-label={`Henkilön ${p.name} toiminnot`} onPress={() => toast(p.pending ? 'Peru kutsu tai sallinta (ei tässä demossa).' : 'Poista pääsy, tee ylläpitäjäksi (kuten nyt).')}><Icon name="more" /></ControlButton>} />
      ))}
    </PeopleList>
  );
}

/** How the admission list reads after this round's choices. */
function MappingBox() {
  const {s, dir} = use();
  const entry = ruleEntry(s.prov, effRule(s));
  const ruleFrom = dir === 1 ? 'Asetuksista' : 'Asetustiedostosta';
  const personFrom = dir === 0 ? 'Asetustiedostosta' : 'Asetuksista';
  const rows: [string, string, string][] = [
    [OWNER.id, `${OWNER.display}, omistaja (asennuksen kertakäyttölinkki)`, 'Asetustiedostosta'],
    [EERO.id, `${EERO.display} (kutsulinkki)`, personFrom],
  ];
  if (entry) rows.push([entry, `Sääntö: ${RULE[effRule(s)].name}${effRule(s) === 'group' ? ` ${PROV[s.prov].group}` : ''}`, ruleFrom]);
  for (const e of s.listed) rows.push([`oidc:yritys:email:${e}`, `${MIKKO.display}, odottaa; sidotaan ensimmäisellä kirjautumisella muotoon oidc:<tunniste>`, personFrom]);
  return (
    <Surface pad="none" divided className="s-card sd-map" data-testid="mapping">
      <div className="s-row"><div className="s-lbl"><strong>Pääsylista</strong>
        <span className="s-desc">Sama lista kuin nyt (palvelimen pääsylista, identities.admission). Yrityksen sääntö on siinä yksi rivi, kutsuttu tai sallittu henkilö yksi rivi. {SANNA.display} ei ole listalla nimeltä: hän pääsi sisään säännön kautta.</span></div></div>
      {rows.map(([id, what, from]) => (
        <div className="s-row sd-map-row" key={id}><code>{id}</code><span>{what}</span><span className="sd-muted">{from}</span></div>
      ))}
    </Surface>
  );
}

function OwnerAccess({focus}: {focus: string}) {
  const {s, dir, set} = use();
  useLayoutEffect(() => { reveal(document.querySelector<HTMLElement>(`[data-testid="${focus}"]`)); }, [focus, s.form, s.sourceOn]);
  const gh = s.scene === 'github';
  return (
    <ServerSection testId="owner-access">
      <SectionLead>Ketkä pääsevät palvelimelle ja miten he kirjautuvat. Jokainen saa oman Linux-tilin.</SectionLead>
      {gh ? <InlineNotice tone="info" data-testid="github-same" title="Päivitys ei muuttanut mitään"
        description="GitHub on yksi kirjautumistavoista. Ihmiset, heidän tunnisteensa (github:…), jaetut keskustelut, moninpelin jäsenyydet ja GitHub-tiimien pääsy pysyvät ennallaan. Uutta on vain, että jokainen voi halutessaan lisätä itselleen pääsyavaimen." /> : null}
      <SectionSubhead>Kirjautumistavat</SectionSubhead>
      <SectionCard testId="sources-card">
        <SectionRow label="Pääsyavaimet" testId="source-passkeys" description={gh
          ? 'Uusi: kuka tahansa voi lisätä pääsyavaimen Asetukset › Tili › Kirjautuminen. Ylläpitäjä pääsee sillä sisään, vaikka GitHub ei vastaisi.'
          : 'Aina käytössä. Kutsutut kirjautuvat niillä, ja ylläpitäjät pääsevät niillä sisään, vaikka yrityksen kirjautuminen ei toimisi.'}>
          <span className="sd-state sd-ok-state"><Icon name="check" /> Käytössä</span>
        </SectionRow>
        <SourceRow />
        {s.form !== 'closed' && !s.sourceOn ? <div className="s-row sd-block"><SourceForm /></div> : null}
        {s.sourceOn && !gh ? <p className="s-desc sd-note">Ensimmäisessä vaiheessa palvelimella on yksi yrityksen kirjautuminen kerrallaan. Pääsyavaimet ovat sen lisäksi.</p> : null}
        {s.scene === 'source' && s.sub === 'state' ? (
          <div className="s-row sd-block"><div className="sd-actions">
            <Button data-testid="state-try" size="row" label={`Kokeile: ${SANNA.display} kirjautuu ensimmäistä kertaa`} onPress={() => set(() => ({sub: 'signin'}))} />
          </div></div>
        ) : null}
      </SectionCard>
      {s.sourceOn && !gh ? (<><SectionSubhead>Ketkä pääsevät sisään yritystilillä</SectionSubhead><AdmissionCard /></>) : null}
      {!gh ? (<><SectionSubhead>Kutsut</SectionSubhead><InviteCard /></>) : null}
      <SectionSubhead>Henkilöt</SectionSubhead>
      <PeopleCard />
      {s.scene === 'admission' ? <MappingBox /> : null}
      {dir === 0 && !gh ? <p className="s-desc sd-note" data-testid="readonly-note">Tämä sivu näyttää tilan. Muutokset tehdään palvelimen asetustiedostoon pääkäyttäjänä.</p> : null}
    </ServerSection>
  );
}

// ---------- Step 2: the sign-in source in the terminal (A, C) ----------

function SourceTerm() {
  const {s, dir, set} = use();
  const p = PROV[s.prov];
  const entry = ruleEntry(s.prov, effRule(s));
  const ids = ['"identities": {', `  "administrators": ["${OWNER.id}"],`, `  "admission": ["${OWNER.id}",${dir === 0 ? ` "${EERO.id}",` : ''}`, `                ${entry ? `"${entry}"` : ''}]`, '}'];
  return (
    <>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      <p className="sd-dim"># lisätty (korostettu):</p>
      <SitePre lines={[...siteSource(s.prov), ...ids]} mark={(l) => !l.includes('administrators') && !l.startsWith('"identities"') && !(l.startsWith('  "admission"')) && l !== '}'} />
      <Run cmd={APPLY_CMD} ran={s.ran} testId="term-apply" onRun={() => set(() => ({ran: true, sourceOn: true}))} />
      {s.ran ? (
        <>
          <p><span className="sd-ok">✓</span> {p.name} vastaa: {p.idp}</p>
          <p><span className="sd-ok">✓</span> {s.prov === 'github' ? 'Tunnus ja salaisuus kelpaavat' : 'Palvelun asetukset löytyivät, ja osoite täsmää'}</p>
          <p><span className="sd-ok">✓</span> Salaisuus luettu tiedostosta</p>
          <p><span className="sd-ok">✓</span> Kirjautumissivulla painike: {p.button}</p>
          <p>&nbsp;</p>
          <p>Lisää yrityksen palveluun paluuosoite:</p>
          <p className="sd-indent sd-cmd">{p.callback}</p>
          <p className="sd-sim"><button type="button" data-testid="term-to-settings" onClick={() => set(() => ({sub: 'state'}))}>Avaa Asetukset selaimessa</button></p>
        </>
      ) : null}
    </>
  );
}

function AdmissionTerm() {
  const {s, dir} = use();
  const entry = ruleEntry(s.prov, effRule(s));
  const lines = ['"identities": {', `  "administrators": ["${OWNER.id}"],`, '  "admission": [', `    "${OWNER.id}",`];
  if (dir === 0) lines.push(`    "${EERO.id}",`);
  if (entry) lines.push(`    "${entry}",`);
  if (dir === 0) for (const e of s.listed) lines.push(`    "oidc:yritys:email:${e}",`);
  lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '');
  lines.push('  ]', '}');
  return (
    <>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      <SitePre lines={lines} mark={(l) => l.includes('oidc:yritys') || l.includes('github-')} />
      <p className="sd-dim"># {dir === 0 ? 'Kaikki pääsyrivit ovat tässä tiedostossa.' : 'Tässä vain sääntö. Yksittäiset henkilöt lisätään Asetuksissa.'}</p>
      <p className="sd-dim"># Vaihtoehdot: oidc:yritys:domain:{DOMAIN} · oidc:yritys:group:… · oidc:yritys:email:…</p>
      <p><span className="sd-prompt">{PROMPT}</span> {APPLY_CMD}</p>
      <p><span className="sd-ok">✓</span> Pääsylista päivitetty</p>
      <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
    </>
  );
}

function FixTerm() {
  const {s, set} = use();
  return (
    <>
      <p className="sd-dim"># Uusi salaisuus haettu yrityksen palvelun hallinnasta.</p>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano /etc/open-habitat/secrets/oidc-yritys</p>
      <Run cmd={APPLY_CMD} ran={s.fixRan} testId="term-fix" onRun={() => set(() => ({fixRan: true, fixed: true}))} />
      {s.fixRan ? (
        <>
          <p><span className="sd-ok">✓</span> {PROV[s.prov].name} vastaa: {PROV[s.prov].idp}</p>
          <p><span className="sd-ok">✓</span> Salaisuus kelpaa</p>
          <p>Yrityksen kirjautuminen toimii taas.</p>
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
        </>
      ) : null}
    </>
  );
}

// ---------- Sign-in, the provider's page, first sign-in, linking ----------

function SignInPage({who}: {who: 'sanna' | 'eero' | 'aino'}) {
  const {s, set, toast} = use();
  const p = PROV[s.prov];
  const down = broken(s);
  const passkey = () => {
    if (who === 'aino') return set(() => ({os: {dev: 'mac', title: 'Kirjaudu sivustolle', line: OWNER.account, then: {sub: 'broken'}}}));
    if (who === 'eero') return toast('Tässä vaiheessa Eero kokeilee yritystiliä ensimmäistä kertaa.');
    toast(down ? 'Sannalla ei ole pääsyavainta. Hän odottaa, että ylläpitäjä korjaa kirjautumisen.' : 'Sannalla ei ole vielä pääsyavainta.');
  };
  return (
    <PageFrame>
      <section className="ah-login-card sd-login" aria-labelledby="login-title">
        <header><p className="eyebrow">Open Habitat</p><h1 id="login-title">Kirjaudu</h1></header>
        <p>Kirjaudu palvelimelle {HOST}.</p>
        {down ? <InlineNotice tone="warning" data-testid="outage" title={`${COMPANY}n kirjautuminen ei toimi juuri nyt`}
          description="Palvelun ylläpitäjät näkevät saman ilmoituksen ja korjaavat asian. Jos olet lisännyt itsellesi pääsyavaimen, kirjaudu sillä." /> : null}
        {s.sourceOn ? (
          <Button data-testid="signin-company" size="page" label={p.button}
            availability={down ? {state: 'unsupported', reason: 'Yrityksen kirjautuminen ei vastaa.'} : undefined}
            onPress={() => set(() => ({sub: 'idp'}))} />
        ) : null}
        <Button data-testid="signin-passkey" size="page" variant={s.sourceOn && !down ? 'secondary' : 'primary'} label="Kirjaudu pääsyavaimella" onPress={passkey} />
        <p className="sd-muted">Uusi täällä ilman yritystiliä? Pyydä ylläpitäjältä kutsu.</p>
      </section>
    </PageFrame>
  );
}

/** The provider's own sign-in page, simulated in a neutral look. */
function IdpPage({who}: {who: 'sanna' | 'eero'}) {
  const {s, set} = use();
  const p = PROV[s.prov];
  const email = who === 'sanna' ? SANNA.email : EERO.email;
  return (
    <div className="sd-idp" data-testid="idp-page">
      <div className="sd-idp-card">
        <p className="sd-os-src">{p.name}n oma sivu · simuloitu</p>
        <p className="sd-idp-org">{s.prov === 'github' ? 'GitHub' : COMPANY}</p>
        <h2>{s.prov === 'github' ? 'Kirjaudu GitHubiin' : 'Kirjaudu sisään'}</h2>
        <p className="sd-idp-field">{s.prov === 'github' ? (who === 'sanna' ? 'sannakoski' : 'eerolaine') : email}</p>
        <p className="sd-idp-field">••••••••••</p>
        <p className="sd-idp-note">{s.prov === 'github' ? 'habitat (Esimerkki Oy) pyytää lukemaan profiilisi.' : `Sovellus “Open Habitat” saa nimesi ja sähköpostiosoitteesi.`}</p>
        <button type="button" className="sd-os-primary" data-testid="idp-continue" onClick={() => set(() => ({sub: s.scene === 'link' ? 'ask' : 'first'}))}>Kirjaudu</button>
      </div>
    </div>
  );
}

function FirstPage() {
  const {s, set} = use();
  const [account, setAccount] = useState(SANNA.account);
  const c = checkName(account);
  return (
    <PageFrame route={['Tili', 'Valmis']} at={0}>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen</p><h1>Tervetuloa, {SANNA.display}</h1></header>
      <p>Kirjauduit {COMPANY}n tilillä {SANNA.email} ({PROV[s.prov].short}). Pääset sisään, koska {effRule(s) === 'group' ? `kuulut ryhmään ${PROV[s.prov].group}` : effRule(s) === 'all' ? `tilisi on ${DOMAIN}-verkkotunnuksessa` : 'ylläpitäjä on sallinut sinut'}. Habitat luo sinulle oman tilin.</p>
      <div className="sd-fields">
        <TextField data-testid="first-account" label="Linux-tilin nimi" mono value={account} onChange={(v) => setAccount(v.trim())}
          hint={c.state === 'ok' ? `${c.text} Ehdotus tuli sähköpostiosoitteestasi.` : undefined} error={c.state === 'ok' ? undefined : c.text} />
      </div>
      <Button data-testid="first-create" size="page" label="Luo tili" availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse vapaa nimi.'}}
        onPress={() => set(() => ({sub: 'home', sannaIn: true}))} />
      <p className="sd-muted">Kirjaudut jatkossa samalla yritystilillä. Palvelin tunnistaa sinut yrityksen palvelun pysyvästä tunnisteesta (<code>{SANNA.id}</code>), ei sähköpostista, joten osoitteen muutos ei vie tiliäsi.</p>
    </PageFrame>
  );
}

function LinkAsk() {
  const {s, set, toast} = use();
  return (
    <PageFrame>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen yritystilillä</p><h1>Onko sinulla jo tili tällä palvelimella?</h1></header>
      <p>Kirjauduit {COMPANY}n tilillä {EERO.email}. Tällä yritystilillä ei ole vielä tiliä palvelimella {HOST}.</p>
      <div className="sd-backup-opts">
        <button type="button" className="sd-opt" data-testid="link-existing"
          onClick={() => set(() => ({os: {dev: 'eero', title: 'Vahvista olemassa oleva tili sivustolla', line: s.eeroAccount, then: {sub: 'done', linked: true}}}))}>
          <Icon name="link" /><span><b>Minulla on jo tili: liitä tämä siihen</b><small>Vahvistat vanhan tilisi sen pääsyavaimella. Näin kukaan ei voi liittää yritystiliä toisen ihmisen tiliin.</small></span>
        </button>
        <button type="button" className="sd-opt" data-testid="link-new" onClick={() => toast('Uusi, erillinen tili: samalla ihmisellä olisi kaksi tiliä ja kaksi kotihakemistoa. Demo ei jatka tätä.')}>
          <Icon name="user" /><span><b>Olen uusi täällä</b><small>Luo uusi tili tälle yritystilille.</small></span>
        </button>
      </div>
      <p className="sd-muted">Habitat ei koskaan yhdistä tilejä sähköpostiosoitteen perusteella itse: sen voi väärentää joissakin palveluissa. Liitos tehdään vain, kun todistat omistavasi molemmat.</p>
    </PageFrame>
  );
}

function RefusedPage() {
  const {s} = use();
  const r = effRule(s);
  const email = r === 'all' ? 'tuomas@example.net' : OUTSIDER.email;
  const why = r === 'group' ? `tilisi ei kuulu ryhmään ${PROV[s.prov].group}` : r === 'all' ? `tilisi ei ole ${COMPANY}n verkkotunnuksessa (${DOMAIN})` : 'ylläpitäjä ei ole sallinut tiliäsi';
  return (
    <PageFrame>
      <section className="ah-login-card sd-login" data-testid="refused">
        <header><p className="eyebrow">Open Habitat</p><h1>Ei pääsyä tälle palvelimelle</h1></header>
        <p>Kirjauduit tilillä {email}, mutta {why}. Palvelin ei luonut sinulle tiliä.</p>
        <p>Pyydä palvelimen ylläpitäjää ({OWNER.display}) lisäämään sinut.</p>
      </section>
    </PageFrame>
  );
}

function MethodsCard({who}: {who: 'eero' | 'sanna'}) {
  const {s, set, toast} = use();
  const p = PROV[s.prov];
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { reveal(head.current); }, []);
  const rows: {icon: 'key' | 'shield'; name: string; kind: string; fresh?: boolean}[] = [];
  if (who === 'eero') {
    rows.push({icon: 'key', name: 'Eeron kannettava', kind: 'Pääsyavain · Windows Hello · lisätty 3.12.2026'});
    if (s.linked) rows.push({icon: 'shield', name: `Yritystili · ${EERO.email}`, kind: `${p.name} · liitetty juuri nyt`, fresh: true});
  } else {
    rows.push({icon: 'shield', name: `Yritystili · ${SANNA.email}`, kind: `${p.name} · tilin luonut kirjautuminen`});
    if (s.sannaPasskey) rows.push({icon: 'key', name: 'Sannan työkone', kind: 'Pääsyavain · Windows Hello · lisätty juuri nyt', fresh: true});
  }
  return (
    <>
      <h3 className="s-h3" ref={head}>Kirjautuminen</h3>
      {who === 'eero' && s.linked ? <InlineNotice tone="success" data-testid="linked" title="Yritystili liitetty"
        description={`Voit nyt kirjautua kummalla tahansa: pääsyavaimella tai ${COMPANY}n tilillä. Tili, kotihakemisto ja työtilat ovat samat.`} /> : null}
      <Surface pad="none" divided className="s-card" data-testid="methods-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Tavat kirjautua tilille {who === 'eero' ? s.eeroAccount : SANNA.account}</strong>
            <span className="s-desc">Kaikki tavat johtavat samaan tiliin.</span></div>
          {who === 'sanna' ? <div className="s-val"><Button data-testid="reverse-add" size="row" variant="secondary" label="Lisää pääsyavain"
            onPress={() => set(() => ({os: {dev: 'sanna', title: 'Luo pääsyavain sivustolle', line: `Tili: ${SANNA.account}`, then: {sannaPasskey: true}}}))} /></div> : null}
        </div>
        {rows.map((r) => (
          <div key={r.name} className={`s-row sd-key${r.fresh ? ' sd-fresh' : ''}`} data-testid="method-row">
            <span className="sd-key-name"><span className="sd-key-icon" aria-hidden="true"><Icon name={r.icon} /></span><strong>{r.name}</strong></span>
            <span className="sd-key-kind">{r.kind}</span>
            <span className="sd-key-actions"><ControlButton size="row" variant="quiet" aria-label={`Irrota ${r.name}`} isDisabled={rows.length === 1}
              tooltip={rows.length === 1 ? 'Viimeistä tapaa ei voi irrottaa' : undefined} onPress={() => toast('Irrotus vahvistetaan ennen kuin se tehdään (ei tässä demossa).')}><Icon name="trash" /></ControlButton></span>
          </div>
        ))}
        {who === 'sanna' && !s.sannaPasskey ? <p className="s-desc sd-last">Pääsyavaimella kirjaudut tällä koneella ilman yrityksen kirjautumissivua.</p> : null}
      </Surface>
    </>
  );
}

// ---------- The stage ----------

function Stage() {
  const {s, dir} = use();
  const solo = (n: ReactNode) => <div className="sd-solo">{n}</div>;
  const split = (a: ReactNode, b: ReactNode) => <div className="sd-split">{a}{b}</div>;
  const admin = (focus: string) => <Browser url={`${HOST}/settings/kayttajat`}><SettingsFrame section="kayttajat" name={OWNER.display}><OwnerAccess focus={focus} /></SettingsFrame></Browser>;
  const eero = (url: string, n: ReactNode) => <Browser dev="eero" url={url}>{n}</Browser>;
  const sanna = (url: string, n: ReactNode) => <Browser dev="sanna" url={url}>{n}</Browser>;
  switch (s.scene) {
    case 'invite':
      if (s.sub === 'owner') return solo(dir === 0 ? <Terminal><InviteTerm /></Terminal> : admin('invite-card'));
      if (s.sub === 'join') return solo(eero(`${HOST}/join`, <JoinPage />));
      if (s.sub === 'joined') return solo(eero(`${HOST}/workspaces`, <Shell name={EERO.display} main={<Home who="eero" />} />));
      return solo(admin('people'));
    case 'source':
      if (s.sub === 'config') return solo(dir === 1 ? admin('sources-card') : <Terminal><SourceTerm /></Terminal>);
      if (s.sub === 'state') return solo(admin('sources-card'));
      if (s.sub === 'signin') return solo(sanna(`${HOST}/sign-in`, <SignInPage who="sanna" />));
      if (s.sub === 'idp') return solo(sanna(`${PROV[s.prov].idp}/…`, <IdpPage who="sanna" />));
      if (s.sub === 'first') return solo(sanna(`${HOST}/welcome`, <FirstPage />));
      return solo(sanna(`${HOST}/workspaces`, <Shell name={SANNA.display} main={<Home who="sanna" />} />));
    case 'admission':
      if (s.sub === 'refused') return solo(<Browser dev="other" url={`${HOST}/sign-in`}><RefusedPage /></Browser>);
      return dir === 1 ? solo(admin('admission-card')) : split(<Terminal><AdmissionTerm /></Terminal>, admin('admission-card'));
    case 'link':
      if (s.sub === 'signin') return solo(eero(`${HOST}/sign-in`, <SignInPage who="eero" />));
      if (s.sub === 'idp') return solo(eero(`${PROV[s.prov].idp}/…`, <IdpPage who="eero" />));
      if (s.sub === 'ask') return solo(eero(`${HOST}/welcome`, <LinkAsk />));
      if (s.sub === 'reverse') return solo(sanna(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={SANNA.display}><MethodsCard who="sanna" /></SettingsFrame>));
      return solo(eero(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={EERO.display}><MethodsCard who="eero" /></SettingsFrame>));
    case 'fallback':
      if (s.sub === 'others') return solo(sanna(`${HOST}/sign-in`, <SignInPage who="sanna" />));
      if (s.sub === 'owner') return solo(<Browser url={`${HOST}/sign-in`}><SignInPage who="aino" /></Browser>);
      return dir === 1 ? solo(admin('sources-card')) : split(admin('sources-card'), <Terminal><FixTerm /></Terminal>);
    default:
      return solo(admin('github-same'));
  }
}

// ---------- The guide ----------

const STEPS = [
  'Omistaja kutsuu kollegan',
  'Yrityksen kirjautuminen',
  'Ketkä pääsevät sisään',
  'Liittäminen',
  'Kun yrityksen palvelu ei vastaa',
  'Nykyiset GitHub-asennukset',
];
function hint(s: S, dir: number): string {
  if (s.os) return 'Vahvista käyttöjärjestelmän ikkunassa: kosketus tai PIN.';
  switch (s.scene) {
    case 'invite':
      if (s.sub === 'owner') return dir === 0 ? 'Omistaja kutsuu Eeron päätteessä. Napsauta komentoa, sitten sen tulostamaa linkkiä.' : s.invited ? 'Linkki on valmis. Simuloi, että Eero avaa sen omalla koneellaan.' : s.inviteOpen ? 'Napsauta Luo kutsulinkki.' : 'Asetukset › Käyttäjät ja pääsy. Napsauta Kutsu.';
      if (s.sub === 'join') return 'Eeron kone. Nimi on valmiina; tilin nimi eero on vapaa. Napsauta Luo pääsyavain.';
      if (s.sub === 'joined') return 'Eero on omassa Habitatissaan. Katso seuraavaksi, mitä Aino näkee.';
      return 'Henkilölista: kuka on kukin, miten hän kirjautuu ja millä tunnisteella. Seuraavaksi vaihe 2.';
    case 'source':
      if (s.sub === 'config') return dir === 1
        ? (s.form === 'closed' ? 'Napsauta yrityksen kirjautumisen Lisää. Palvelun voi vaihtaa myös vasemmalta.' : s.form === 'open' ? 'Valitse palvelu ja napsauta Tarkista.' : 'Tarkistukset menivät läpi. Napsauta Ota käyttöön.')
        : (s.ran ? 'Tarkistukset menivät läpi. Avaa Asetukset.' : 'Pääkäyttäjä on lisännyt asetustiedostoon kirjautumistavan (korostettu). Napsauta host apply -komentoa. Palvelun voi vaihtaa vasemmalta.');
      if (s.sub === 'state') return 'Asetukset näyttävät yrityksen kirjautumisen tilan. Kokeile uuden työntekijän kirjautumista.';
      if (s.sub === 'signin') return 'Sannan kone. Kirjautumissivulla on nyt yrityksen painike.';
      if (s.sub === 'idp') return 'Yrityksen palvelun oma kirjautumissivu (simuloitu). Napsauta Kirjaudu.';
      if (s.sub === 'first') return 'Sanna saa oman tilin. Tilin nimi tulee sähköpostista. Napsauta Luo tili.';
      return 'Sanna on sisällä. Seuraavaksi: ketkä pääsevät sisään (vaihe 3).';
    case 'admission':
      if (s.sub === 'refused') return 'Näin käy, kun sääntö ei päästä henkilöä sisään. Vaihda sääntöä vasemmalta ja katso uudelleen.';
      return dir === 1 ? 'Valitse sääntö sivulta ja salli yksittäinen henkilö. Pääsylista alhaalla näyttää, mitä siitä tulee.' : dir === 0 ? 'Sääntö ja henkilöt ovat asetustiedostossa. Vaihda sääntöä vasemmalta; Asetukset vain näyttävät tilan.' : 'Sääntö on asetustiedostossa (vaihda vasemmalta), yksittäiset henkilöt lisätään Asetuksissa: kokeile Salli.';
    case 'link':
      if (s.sub === 'signin') return 'Eerolla on pääsyavain. Nyt hän kirjautuu ensimmäistä kertaa yritystilillä.';
      if (s.sub === 'idp') return 'Yrityksen palvelun sivu. Napsauta Kirjaudu.';
      if (s.sub === 'ask') return 'Habitat kysyy, onko Eerolla jo tili. Valitse liittäminen ja vahvista pääsyavaimella.';
      if (s.sub === 'reverse') return s.sannaPasskey ? 'Sannalla on nyt molemmat tavat. Seuraavaksi vaihe 5.' : 'Toisin päin: Sanna tuli yritystilillä ja lisää pääsyavaimen.';
      return 'Yksi tili, kaksi tapaa kirjautua. Vasemmalta näet myös toisin päin.';
    case 'fallback':
      if (s.sub === 'others') return 'Yrityksen palvelu hylkää Habitatin. Muut näkevät tämän ilmoituksen. Katso seuraavaksi omistajan näkymä vasemmalta.';
      if (s.sub === 'owner') return 'Aino kirjautuu pääsyavaimella, joka ei riipu yrityksen palvelusta.';
      return s.fixed ? 'Korjattu: yritystili toimii taas, ja ilmoitus poistuu kirjautumissivulta.' : dir === 1 ? 'Asetukset kertovat syyn. Napsauta Vaihda salaisuus.' : 'Asetukset kertovat syyn. Korjaus tehdään päätteessä: napsauta host apply.';
    default: return 'Olemassa oleva GitHub-asennus päivityksen jälkeen: mikään ei muutu.';
  }
}

function Guide({restart}: {restart: () => void}) {
  const {s, dir, set} = use();
  const at = STEP[s.scene];
  const jump = (n: number) => set((p) => {
    const base: S = {...fresh(), seen: p.seen, prov: p.prov, rule: p.rule};
    const joined = {invited: true, eeroJoined: true};
    if (n === 1) return base;
    if (n === 2) return {...base, ...joined, scene: 'source', sub: 'config'};
    if (n === 3) return {...base, ...joined, sourceOn: true, sannaIn: true, scene: 'admission', sub: 'rule'};
    if (n === 4) return {...base, ...joined, sourceOn: true, sannaIn: true, scene: 'link', sub: 'signin'};
    if (n === 5) return {...base, ...joined, sourceOn: true, sannaIn: true, linked: true, scene: 'fallback', sub: 'others'};
    return {...base, scene: 'github', sub: 'view'};
  });
  const sub = (items: [string, string, boolean, () => void][]) => (
    <span className="sd-gsub">{items.map(([id, l, on, f]) => <button key={id} type="button" data-testid={id} aria-pressed={on} onClick={f}>{l}</button>)}</span>
  );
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
              {n === 2 && at === 2 ? sub(PROVS.map((k) => [`prov-chip-${k}`, PROV[k].short, s.prov === k, () => set(() => ({prov: k, rule: PROV[k].group ? 'group' : 'all'}))])) : null}
              {n === 3 && at === 3 ? sub([
                ...(['all', 'group', 'listed'] as Rule[]).map((r): [string, string, boolean, () => void] => [`rule-chip-${r}`, RULE[r].name, effRule(s) === r, () => set(() => ({rule: r, sub: 'rule'}))]),
                ['guide-refused', 'Kenellä ei ole pääsyä', s.sub === 'refused', () => set(() => ({sub: 'refused'}))],
              ]) : null}
              {n === 4 && at === 4 ? sub([
                ['guide-link', 'Liittäminen', s.sub !== 'reverse', () => set(() => ({sub: 'signin', os: null}))],
                ['guide-reverse', 'Toisin päin', s.sub === 'reverse', () => set(() => ({sub: 'reverse', os: null}))],
              ]) : null}
              {n === 5 && at === 5 ? sub([
                ['guide-others', 'Muut näkevät', s.sub === 'others', () => set(() => ({sub: 'others', os: null, fixed: false, fixRan: false}))],
                ['guide-owner', 'Omistaja korjaa', s.sub !== 'others', () => set(() => ({sub: 'owner', os: null, fixed: false, fixRan: false}))],
              ]) : null}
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

let apiAdmin = true;
const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'habitat', administrator: apiAdmin, version: '0.9.0'});
  if (path === '/api/v1/account/git-identity') return json({schema_version: 1, name: '', email: '', source: '~/.gitconfig', suggested_name: '', suggested_email: '', emails: []});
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
    if (next.scene !== p.scene) next.ran = next.ran && next.scene === p.scene;
    const n = STEP[next.scene];
    return next.seen.includes(n) ? next : {...next, seen: [...next.seen, n]};
  });
  // Eero's and Sanna's own Settings are not an administrator's.
  apiAdmin = !(s.scene === 'link' && (s.sub === 'done' || s.sub === 'reverse'));
  const restart = () => { setS(fresh()); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, set, toast: setNote}}>
      <div className={`sd-review variant-${direction}`} data-direction={direction}>
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <span className="rq-state">Simuloitu: ei verkkoa, nimet, yritys ja osoitteet keksittyjä</span>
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
