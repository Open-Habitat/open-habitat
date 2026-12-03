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
  APPLY_CMD, CALLBACK, checkName, COMPANY, DOMAIN, EERO, HOST, INVITE_LINK, INVITE_UNTIL, LEFT_DAY, LINK_CMD, MIKKO, OUT_DAY, OWNER, PIRJO,
  PROMPT, PROV, SANNA, SETUP_LINK, SETUP_UNTIL, SITE, siteFile, SSH_USER, VILLE,
} from './text';
import './round.css';

export const title = 'Kirjautumisen laajeneminen 3: yksi ihminen, yksi kirjautumistapa';
export const check = {
  ready: '[data-testid="guide"]',
  clicks: [
    ['[data-testid="term-link"]', '[data-testid="term-open-link"]', '[data-testid="name-suggest-0"]', '[data-testid="land-create"]', '[data-testid="os-confirm"]',
      '[data-testid="guide-step-2"]', '[data-testid="invite-open"]', '[data-testid="invite-create"]', '[data-testid="invite-open-eero"]', '[data-testid="land-create"]', '[data-testid="os-confirm"]', '[data-testid="to-owner-list"]',
      '[data-testid="guide-step-3"]', '[data-testid="term-apply"]', '[data-testid="term-to-signin"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="link-new"]', '[data-testid="name-suggest-0"]', '[data-testid="land-create"]',
      '[data-testid="guide-step-4"]', '[data-testid="guide-people-admin"]', '[data-testid="person-menu-s"]', '[data-testid="admin-confirm"]', '[data-testid="guide-people-own"]', '[data-testid="fallback-add"]', '[data-testid="os-confirm"]',
      '[data-testid="guide-step-5"]', '[data-testid="cover-no"]', '[data-testid="switch-start"]', '[data-testid="switch-continue"]', '[data-testid="idp-continue"]', '[data-testid="to-allow"]', '[data-testid="allow-eero"]', '[data-testid="retry-switch"]', '[data-testid="switch-continue"]', '[data-testid="idp-continue"]', '[data-testid="switch-confirm"]', '[data-testid="os-confirm"]',
      '[data-testid="guide-step-6"]', '[data-testid="signin-passkey-ville"]', '[data-testid="os-confirm"]', '[data-testid="guide-away-admin"]', '[data-testid="signin-passkey-pirjo"]', '[data-testid="os-confirm"]', '[data-testid="guide-away-outage"]', '[data-testid="signin-passkey-sanna"]', '[data-testid="signin-passkey-pirjo"]', '[data-testid="os-confirm"]', '[data-testid="guide-away-fix"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]',
      '[data-testid="guide-step-7"]'],
    ['[data-testid="guide-step-3"]', '[data-testid="term-apply"]', '[data-testid="term-to-signin"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-new"]', '[data-testid="name-suggest-1"]', '[data-testid="land-create"]',
      '[data-testid="guide-step-4"]', '[data-testid="guide-people-admin"]', '[data-testid="person-menu-s"]', '[data-testid="admin-confirm"]', '[data-testid="guide-people-own"]',
      '[data-testid="guide-step-5"]', '[data-testid="guide-switch-signin"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="os-confirm"]', '[data-testid="switch-continue"]', '[data-testid="switch-confirm"]',
      '[data-testid="guide-step-6"]', '[data-testid="guide-away-admin"]', '[data-testid="signin-passkey-pirjo"]', '[data-testid="guide-away-outage"]', '[data-testid="signin-passkey-pirjo"]', '[data-testid="guide-away-fix"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]',
      '[data-testid="guide-step-7"]'],
  ],
};

// proto-sign-in-growth, round 3. Rounds 1–2 settled direction C (invites and
// individually allowed people in Settings; the company sign-in source and
// its company-wide rule in site.json, root's) and that company people do not
// sign in with passkeys. Round 2's `gateway.passkeys` setting is gone: this
// round shows the model in which its conflicts cannot arise.
//
// One person, one sign-in source. Each person's source is set when they are
// admitted: root's setup link or an invite makes a passkey person
// (local:<id>); the company rule or an individual allowance makes a company
// person (oidc:<hash>). Linking a company account is an explicit switch of
// the person's own source, from their own session, and removes their
// passkeys at that moment after a notice. The picker's axis is the one
// genuine alternative left: whether administrators are an exception.
//   A · Ylläpitäjillä varapääsyavain   company-person administrators also keep
//                                      a passkey as the fallback (conductor's proposal)
//   B · Ei poikkeuksia                 nobody has two sources; the fallback is the
//                                      passkey-person administrators and root's terminal
// Shared: the simulated terminal, browser windows and OS passkey dialog, the
// provider's own sign-in page, production OnboardingFrame classes, Button,
// TextField, InlineNotice, the ServerSection parts, AppShell, WorkspaceRail,
// AccountShelf and AccountSettings with the round's cards portalled in.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['A · Ylläpitäjillä varapääsyavain', 'B · Ei poikkeuksia'];
const LINES = [
  'A · Ylläpitäjillä varapääsyavain: jokaisella on yksi kirjautumistapa, mutta ylläpitäjä, joka kirjautuu yritystilillä, pitää lisäksi pääsyavaimen varatienä katkojen varalle. (Keskustelussa ehdotettu malli.)',
  'B · Ei poikkeuksia: kenelläkään ei ole kahta tapaa, ei ylläpitäjilläkään. Katkon aikana sisään pääsevät pääsyavaimella kirjautuvat (omistaja, kutsutut), ja yrityksen kirjautuminen korjataan joka tapauksessa päätteessä.',
];
const RECOMMEND = 'Suositus: B. Kumpikin poistaa kierroksen 2 ristiriidat. A jättää yhden: ylläpitäjä, joka lähtee yrityksestä, pääsee varapääsyavaimella sisään ylläpitäjänä, kunnes joku muistaa poistaa hänet. B:n hinta on pieni, koska yrityksen kirjautumisen vika korjataan päätteessä joka tapauksessa, ja omistaja pääsee pääsyavaimella aina sisään. Vertaa vaiheissa 4, 6 ja 7.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Who = 'aino' | 'eero' | 'sanna';
type Scene = 'owner' | 'invite' | 'company' | 'people' | 'switch' | 'away' | 'why';
type Os = {dev: string; title: string; line: string; then: Partial<S>} | null;
type S = {
  scene: Scene;
  sub: string;
  ran: boolean;
  account: Record<Who, string>;
  display: Record<Who, string>;
  ainoIn: boolean;
  invited: boolean;
  inviteOpen: boolean;
  eeroJoined: boolean;
  sourceOn: boolean;
  sannaIn: boolean;
  noKey: boolean;
  confirmAdmin: boolean;
  sannaAdmin: boolean;
  sannaKey: boolean;
  covered: boolean;
  eeroAllowed: boolean;
  switched: boolean;
  from: 'settings' | 'signin';
  panes: string[];
  fixed: boolean;
  fixRan: boolean;
  os: Os;
  seen: number[];
};
const fresh = (): S => ({
  scene: 'owner', sub: 'term', ran: false,
  account: {aino: OWNER.suggest, eero: EERO.suggest, sanna: SANNA.suggest},
  display: {aino: OWNER.display, eero: EERO.display, sanna: SANNA.display},
  ainoIn: false, invited: false, inviteOpen: false, eeroJoined: false, sourceOn: false, sannaIn: false, noKey: false,
  confirmAdmin: false, sannaAdmin: false, sannaKey: false, covered: true, eeroAllowed: false, switched: false, from: 'settings',
  panes: [], fixed: false, fixRan: false, os: null, seen: [1],
});
const STEP: Record<Scene, number> = {owner: 1, invite: 2, company: 3, people: 4, switch: 5, away: 6, why: 7};

type Ctx = {s: S; dir: number; strict: boolean; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);

const DEV: Record<string, {label: string; icon: 'laptop' | 'devices'; os: 'mac' | 'win'}> = {
  mac: {label: 'Ainon MacBook Air', icon: 'laptop', os: 'mac'},
  eero: {label: 'Eeron kannettava (Windows)', icon: 'laptop', os: 'win'},
  sanna: {label: 'Sannan työkone (Windows)', icon: 'devices', os: 'win'},
  mikko: {label: 'Mikon kone (Windows)', icon: 'laptop', os: 'win'},
  pirjo: {label: 'Pirjon MacBook Pro', icon: 'laptop', os: 'mac'},
  ville: {label: 'Villen kannettava (Windows)', icon: 'laptop', os: 'win'},
};
const devOf = (dev: string) => DEV[dev.split('-')[0]];

// ---------- Simulated surfaces ----------

function Terminal({children}: {children: ReactNode}) {
  return (
    <section className="sd-term" data-testid="term-window" aria-label="Pääte (simuloitu SSH-istunto)">
      <header><span className="sd-dots" aria-hidden="true"><i /><i /><i /></span><span>{`${SSH_USER}@habitat: ~ — ssh`}</span></header>
      <div className="sd-term-body">{children}</div>
    </section>
  );
}

function Browser({url, children, dev = 'mac'}: {url: string; children: ReactNode; dev?: string}) {
  const {s} = use();
  const d = devOf(dev);
  return (
    <section className={`sd-browser sd-browser-${d.os}`} data-testid={`browser-${dev}`} aria-label={`Selain, ${d.label} (simuloitu)`}>
      <header>
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="sd-device"><Icon name={d.icon} />{d.label}</span>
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
  const mac = devOf(os.dev).os === 'mac';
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


/** Side by side, each with a head line and a caption: two people at the same moment. */
function Duo({items}: {items: {key: string; head: ReactNode; node: ReactNode; cap: ReactNode}[]}) {
  return (
    <div className="sd-pair" data-testid="duo">
      {items.map((it) => (
        <section key={it.key} className="sd-pane" data-testid={`pane-${it.key}`}>
          <header className="sd-pane-head">{it.head}</header>
          {it.node}
          <p className="sd-pane-cap">{it.cap}</p>
        </section>
      ))}
    </div>
  );
}

/** A person's one sign-in source, as the People list and the guide show it. */
type Src = 'passkey' | 'company' | 'both';
function SourceChip({src}: {src: Src}) {
  return (
    <span className={`sd-src sd-src-${src}`} data-src={src}>
      {src === 'passkey' ? <><Icon name="key" />Pääsyavain</> : src === 'company' ? <><Icon name="shield" />Yritystili</> : <><Icon name="shield" />Yritystili<span className="sd-src-plus">+ varapääsyavain</span></>}
    </span>
  );
}

// ---------- The landing sequence: owner setup, invite, first company sign-in ----------

const SETUP_ROUTE = ['Tili', 'Pääsyavain'];
const COMPANY_ROUTE = ['Onko sinulla jo tili?', 'Tili'];
const SWITCH_ROUTE = ['Mitä muuttuu', 'Yritystili', 'Vahvistus'];

/** Account name (the same check and free alternatives everywhere), then display name. */
function AccountFields({who}: {who: Who}) {
  const {s, set} = use();
  const account = s.account[who];
  const c = checkName(account);
  const setAccount = (v: string) => set((q) => ({account: {...q.account, [who]: v.trim()}}));
  const from = who === 'aino' ? 'Ehdotus on SSH-tilisi nimi.' : who === 'eero' ? `Ehdotus tuli nimestä, jonka ${OWNER.display} kirjoitti kutsuun.` : 'Ehdotus tuli sähköpostiosoitteestasi.';
  return (
    <div className="sd-fields">
      <TextField data-testid="land-account" label="Linux-tilin nimi" mono value={account} onChange={setAccount}
        hint={c.state === 'ok' ? `${c.text} ${from}` : undefined} error={c.state === 'ok' ? undefined : c.text} />
      {c.state === 'taken' ? (
        <div className="sd-taken" data-testid="name-taken">
          <p>{from} Habitat ei koskaan ota käyttöön olemassa olevaa tiliä, joten valitse toinen nimi.</p>
          <div className="sd-chips">
            <span>Vapaita:</span>
            {c.alt.map((n, i) => (
              <ControlButton key={n} size="row" variant="secondary" data-testid={`name-suggest-${i}`} onPress={() => setAccount(n)}>{n}</ControlButton>
            ))}
          </div>
        </div>
      ) : null}
      <TextField data-testid="land-display" label="Nimesi" value={s.display[who]}
        onChange={(v) => set((q) => ({display: {...q.display, [who]: v}}))}
        hint={who === 'aino' ? 'Näkyy muille Habitatissa.' : who === 'eero' ? `${OWNER.display} kirjoitti nimen kutsuun. Näkyy muille Habitatissa.` : 'Yrityksen palvelu kertoi nimesi. Näkyy muille Habitatissa.'} />
    </div>
  );
}

function OwnerSetup() {
  const {s, set} = use();
  const c = checkName(s.account.aino);
  return (
    <PageFrame route={SETUP_ROUTE} at={0}>
      <header className="sd-head"><p className="eyebrow">Palvelimen omistaja</p><h1>Ota palvelin käyttöön</h1></header>
      <p>Tämä linkki tekee sinusta palvelimen <code>{HOST}</code> omistajan. Kirjaudut pääsyavaimella, joka pysyy laitteessasi. Salasanaa ei tule.</p>
      <AccountFields who="aino" />
      <Button data-testid="land-create" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({os: {dev: 'mac', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.account.aino}`, then: {sub: 'home', ainoIn: true}}}))} />
      <p className="sd-muted">Kirjautumistapasi on pääsyavain. Tulit pääkäyttäjän linkillä, et yritystilillä.</p>
    </PageFrame>
  );
}

function InviteLanding() {
  const {s, set} = use();
  const c = checkName(s.account.eero);
  return (
    <PageFrame route={SETUP_ROUTE} at={0}>
      <header className="sd-head"><p className="eyebrow">Kutsu</p><h1>{s.display.aino} kutsui sinut palvelimelle</h1></header>
      <p>Saat oman tilin palvelimelle <code>{HOST}</code>. Agentit ajetaan sinun omana Linux-käyttäjänäsi, eikä muilla ole pääsyä tiedostoihisi. Salasanaa ei tule: kirjaudut pääsyavaimella, joka pysyy laitteessasi.</p>
      <AccountFields who="eero" />
      <Button data-testid="land-create" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({os: {dev: 'eero', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.account.eero}`, then: {sub: 'joined', eeroJoined: true, invited: true}}}))} />
      <p className="sd-muted">Kutsu toimii kerran, {INVITE_UNTIL} asti, ja kuluu vasta, kun pääsyavain on luotu. Kirjautumistapasi on pääsyavain. Jos saat myöhemmin työpaikan tilin, jolla tälle palvelimelle kirjaudutaan, voit vaihtaa siihen Asetuksista.</p>
    </PageFrame>
  );
}

/** First step of a first company sign-in: switch an existing account, or make a new one. */
function LinkAsk({who}: {who: 'eero' | 'sanna'}) {
  const {s, set} = use();
  const email = who === 'eero' ? EERO.email : SANNA.email;
  const existing = () => (who === 'sanna'
    ? set(() => ({noKey: true}))
    : set(() => ({os: {dev: 'eero', title: 'Kirjaudu sivustolle', line: s.account.eero, then: {sub: 'warn', from: 'signin'}}})));
  return (
    <PageFrame route={COMPANY_ROUTE} at={0}>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen yritystilillä</p><h1>Onko sinulla jo tili tällä palvelimella?</h1></header>
      <p>Kirjauduit {COMPANY}n tilillä {email}. Tällä yritystilillä ei ole vielä tiliä palvelimella {HOST}.</p>
      {s.noKey ? <InlineNotice tone="warning" data-testid="no-key" title="Tältä laitteelta ei löytynyt pääsyavainta tälle palvelimelle"
        description="Jos tilisi on toisella laitteella, valitse selaimen ikkunassa puhelin tai toinen laite. Jos sinulla ei ole tiliä täällä, valitse Olen uusi täällä." /> : null}
      <div className="sd-backup-opts">
        <button type="button" className="sd-opt" data-testid="link-existing" onClick={existing}>
          <Icon name="link" /><span><b>Minulla on jo tili: vaihda se yritystiliin</b><small>Vahvistat vanhan tilisi sen pääsyavaimella. Seuraavaksi näet, mitä vaihto tekee: tili kirjautuu sen jälkeen vain yritystilillä, ja sen pääsyavaimet poistetaan.</small></span>
        </button>
        <button type="button" className="sd-opt" data-testid="link-new" onClick={() => set(() => ({sub: 'account', noKey: false}))}>
          <Icon name="user" /><span><b>Olen uusi täällä</b><small>Valitset seuraavaksi tilin nimen, kuten kutsutut ja omistaja.</small></span>
        </button>
      </div>
      <p className="sd-muted">Habitat ei koskaan yhdistä tilejä sähköpostiosoitteen perusteella itse: sen voi väärentää joissakin palveluissa. Vaihto tehdään vain, kun todistat omistavasi molemmat.</p>
    </PageFrame>
  );
}

function CompanyAccount() {
  const {s, set} = use();
  const c = checkName(s.account.sanna);
  return (
    <PageFrame route={COMPANY_ROUTE} at={1}>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen yritystilillä</p><h1>Tervetuloa, {SANNA.display}</h1></header>
      <p>Pääset sisään, koska kuulut ryhmään {PROV.group}. Habitat luo sinulle oman Linux-tilin, ja agentit ajetaan sen oikeuksin.</p>
      <AccountFields who="sanna" />
      <Button data-testid="land-create" size="page" label="Luo tili" availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({sub: 'home', sannaIn: true}))} />
      <p className="sd-muted">Kirjautumistapasi on {COMPANY}n tili. Pääsyavainta ei tarvita: kun yritys sulkee tilisi, pääsy tänne päättyy samalla. Palvelin tunnistaa sinut yrityksen palvelun pysyvästä tunnisteesta (<code>{SANNA.id}</code>), ei sähköpostista.</p>
    </PageFrame>
  );
}

// ---------- The source switch: a passkey person becomes a company person ----------

const EERO_KEYS = ['Eeron kannettava', 'Eeron puhelin'];
const switchOk = (s: S) => s.covered || s.eeroAllowed;

function SwitchWarn() {
  const {s, set} = use();
  const signin = s.from === 'signin';
  return (
    <PageFrame route={SWITCH_ROUTE} at={0}>
      <header className="sd-head"><p className="eyebrow">Kirjautumistavan vaihto</p><h1>Vaihdetaanko kirjautumisesi yritystiliin?</h1></header>
      <InlineNotice tone="warning" data-testid="switch-warning" title="Pääsyavaimesi poistetaan"
        description={`Vaihdon jälkeen kirjaudut vain ${COMPANY}n tilillä. Molemmat pääsyavaimesi poistetaan, ja niillä muilla laitteilla avatut istunnot päättyvät.`} />
      <dl className="sd-facts" data-testid="switch-facts">
        <dt>Poistuu</dt><dd>Pääsyavaimet {EERO_KEYS.join(' ja ')}.</dd>
        <dt>Pysyy</dt><dd>Tili <code>{s.account.eero}</code>, kotihakemisto, työtilat ja keskustelut. Olet sama ihminen kuin ennen.</dd>
        <dt>Jatkossa</dt><dd>Kun {COMPANY} sulkee tilisi, pääsy tänne päättyy samalla. Takaisin pääsyavaimeen pääset vain ylläpitäjän uudella kutsulla.</dd>
      </dl>
      <p className="sd-muted">{signin ? `Kirjauduit jo yritystilillä ${EERO.email}. Mitään ei poisteta ennen kuin vahvistat seuraavalla sivulla.` : 'Mitään ei poisteta vielä. Ensin kirjaudut yritystilillä, sitten vahvistat.'}</p>
      <div className="sd-actions">
        <Button data-testid="switch-continue" size="page" label={signin ? 'Jatka' : 'Jatka: kirjaudu yritystilillä'}
          onPress={() => set((q) => ({sub: signin ? (switchOk(q) ? 'confirm' : 'refused') : 'idp'}))} />
        <Button data-testid="switch-cancel" size="page" variant="secondary" label="Peruuta" onPress={() => set(() => ({sub: 'settings', from: 'settings'}))} />
      </div>
    </PageFrame>
  );
}

function SwitchConfirm() {
  const {s, set} = use();
  const why = s.covered ? `Kuulut ryhmään ${PROV.group}` : `${s.display.aino} on sallinut yritystilisi erikseen`;
  const done: Partial<S> = {sub: 'done', switched: true};
  return (
    <PageFrame route={SWITCH_ROUTE} at={2}>
      <header className="sd-head"><p className="eyebrow">Kirjautumistavan vaihto</p><h1>Vahvista vaihto</h1></header>
      <p>{COMPANY} vahvisti tilin {EERO.email}. {why}, joten pääset sisään yritystilillä.</p>
      <p>Tili <code>{s.account.eero}</code> kirjautuu tästä lähtien vain yritystilillä. Pääsyavaimet {EERO_KEYS.join(' ja ')} poistetaan nyt.</p>
      <div className="sd-actions">
        <Button data-testid="switch-confirm" size="page" variant="danger" label="Vaihda ja poista pääsyavaimet"
          onPress={() => set(() => (s.from === 'signin' ? done : {os: {dev: 'eero', title: 'Vahvista henkilöllisyytesi sivustolla', line: s.account.eero, then: done}}))} />
        <Button data-testid="switch-cancel" size="page" variant="secondary" label="Peruuta, pidä pääsyavaimet" onPress={() => set(() => ({sub: 'settings', from: 'settings'}))} />
      </div>
      {s.from === 'settings' ? <p className="sd-muted">Habitat pyytää vielä pääsyavaimesi, koska vaihto poistaa sen: kukaan muu kuin sinä ei voi vaihtaa tilisi kirjautumistapaa.</p> : null}
    </PageFrame>
  );
}

function SwitchRefused() {
  const {s, set} = use();
  return (
    <PageFrame route={SWITCH_ROUTE} at={1}>
      <header className="sd-head"><p className="eyebrow">Kirjautumistavan vaihto</p><h1>Yritystiliä ei voi ottaa käyttöön</h1></header>
      <p>{COMPANY} vahvisti tilin {EERO.email}, mutta se ei kuulu ryhmään {PROV.group}, eikä ylläpitäjä ole sallinut sitä erikseen. Siksi sillä ei pääse tälle palvelimelle.</p>
      <InlineNotice tone="info" data-testid="switch-refused" title="Mitään ei muutettu"
        description="Kirjaudut edelleen pääsyavaimella. Tilisi, pääsyavaimesi ja istuntosi ovat ennallaan." />
      <p>Jos haluat vaihtaa, pyydä palvelimen ylläpitäjää ({s.display.aino}) sallimaan yritystilisi tai {COMPANY}n ylläpitäjää lisäämään sinut ryhmään.</p>
      <div className="sd-actions">
        <Button data-testid="refused-back" size="page" variant="secondary" label="Palaa Habitatiin" onPress={() => set(() => ({sub: 'settings', from: 'settings'}))} />
        <Button data-testid="to-allow" size="page" label="Simuloi: Aino sallii Eeron yritystilin" onPress={() => set(() => ({sub: 'allow'}))} />
      </div>
    </PageFrame>
  );
}

function Home({k, name, line, next}: {k: string; name: string; line: ReactNode; next?: ReactNode}) {
  return (
    <div className="sd-home" data-testid={`${k}-home`}>
      <h2>Tervetuloa, {name.split(' ')[0]}</h2>
      <p>{line}</p>
      <div className="sd-empty">
        <p>Sinulla ei ole vielä työtiloja. Työtila on kansio, jossa agentti tekee työtä.</p>
        {next ? <div className="sd-actions">{next}</div> : null}
      </div>
    </div>
  );
}

// ---------- Habitat ----------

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


// ---------- Settings › Käyttäjät ja pääsy (an administrator) ----------

function SourcesCard() {
  const {s, strict} = use();
  const bad = s.scene === 'away' && !s.fixed;
  return (
    <SectionCard testId="sources-card">
      <SectionRow label="Pääsyavaimet" testId="source-passkeys" description={s.sourceOn
        ? `Niille, joilla ei ole ${COMPANY}n tiliä: omistaja ja kutsutut.${strict ? '' : ' Lisäksi ylläpitäjien varatie, kun yrityksen palvelu ei vastaa.'}`
        : 'Ainoa kirjautumistapa. Omistaja ja kutsutut kirjautuvat niillä.'}>
        <span className="sd-state sd-ok-state"><Icon name="check" /> Käytössä</span>
      </SectionRow>
      {s.sourceOn ? (
        <div className="s-row sd-source" data-testid="source-on">
          <div className="s-lbl">
            <strong>{PROV.name}</strong>
            <span className="s-desc">Painike kirjautumissivulla: “{PROV.button}”. Asetettu palvelimen asetustiedostossa.</span>
            {bad ? (
              <span className="sd-state sd-bad-state" data-testid="source-broken"><Icon name="warning" /> Ei toimi: {PROV.name} hylkää sovelluksen salaisuuden, joka vanheni 1.3.2027. Kukaan ei pääse sisään yritystilillä. Pääsyavaimet toimivat{strict ? '' : ', myös ylläpitäjien varapääsyavaimet'}.</span>
            ) : (
              <span className="sd-state sd-ok-state" data-testid="source-ok"><Icon name="check" /> Toimii · tarkistettu {s.scene === 'away' ? `${OUT_DAY} 9.32` : '3.12.2026 14.52'}</span>
            )}
            <span className="s-desc">Muuttaminen: muokkaa <code>{SITE}</code> ja aja <code>{APPLY_CMD}</code>.</span>
          </div>
        </div>
      ) : (
        <SectionRow label="Yrityksen kirjautuminen" testId="source-off"
          description={<>Ei käytössä. Lisätään palvelimen asetustiedostoon (<code>{SITE}</code>), minkä jälkeen pääkäyttäjä ajaa <code>{APPLY_CMD}</code>.</>} />
      )}
      <p className="s-desc sd-note" data-testid="rule-note"><b>Yksi ihminen, yksi kirjautumistapa.</b> Tapa valitaan, kun henkilö päästetään sisään: kutsu antaa pääsyavaimen, yrityksen sääntö yritystilin. Kutsuttu voi myöhemmin itse vaihtaa yritystiliin. {strict ? 'Poikkeuksia ei ole, ei ylläpitäjilläkään.' : 'Ylläpitäjillä, jotka kirjautuvat yritystilillä, on lisäksi varapääsyavain.'} Pääsyavaimille ei ole erillistä asetusta.</p>
    </SectionCard>
  );
}

function AdmissionCard() {
  const {s, strict, set} = use();
  const allow = s.scene === 'switch' && s.sub === 'allow';
  return (
    <SectionCard testId="admission-card">
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sääntö: ryhmä {PROV.group}</strong>
          <span className="s-desc">Kaikki tämän {PROV.short}-ryhmän jäsenet pääsevät sisään yritystilillä. Asetettu palvelimen asetustiedostossa yhdessä kirjautumistavan kanssa.</span>
        </div>
      </div>
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sallitut henkilöt</strong>
          <span className="s-desc">{COMPANY}n ihmiset, joita sääntö ei koske. He kirjautuvat yritystilillä kuten muutkin. Sähköposti sidotaan henkilön pysyvään tunnisteeseen ensimmäisellä kirjautumisella.</span>
          {s.eeroAllowed ? <span className="sd-listed" data-testid="listed-row"><code>{EERO.email}</code> · {s.switched ? `sidottu tiliin ${s.account.eero}` : 'odottaa, että Eero vaihtaa'}</span> : null}
        </div>
        {allow ? (
          <div className="s-val">
            {s.eeroAllowed
              ? <Button data-testid="retry-switch" size="row" label="Simuloi: Eero yrittää uudelleen" onPress={() => set(() => ({sub: 'warn', from: 'settings'}))} />
              : <Button data-testid="allow-eero" size="row" variant="secondary" label={`Salli ${EERO.email}`} onPress={() => set(() => ({eeroAllowed: true}))} />}
          </div>
        ) : null}
      </div>
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Ylläpitäjät</strong>
          <span className="s-desc">Nimetään erikseen, ei yrityksen ryhmästä. Sääntö antaa vain käyttäjän oikeudet. {strict ? 'Ylläpitäjä kirjautuu omalla tavallaan, kuten muutkin.' : 'Ylläpitäjä, joka kirjautuu yritystilillä, voi lisätä varapääsyavaimen.'}</span>
        </div>
      </div>
    </SectionCard>
  );
}

function InviteCard() {
  const {s, set, toast} = use();
  const [admin, setAdmin] = useState(false);
  return (
    <SectionCard testId="invite-card">
      <SectionRow label="Kutsu henkilö" description={s.sourceOn
        ? `Henkilölle, jolla ei ole ${COMPANY}n tiliä, esimerkiksi alihankkijalle. Hän kirjautuu aina pääsyavaimella. Yrityksen ihmiset eivät tarvitse kutsua: sääntö päästää heidät.`
        : 'Saat kertakäyttölinkin, jonka lähetät henkilölle. Hän valitsee tilin nimen ja luo pääsyavaimen omalla laitteellaan.'}>
        {!s.inviteOpen && !s.invited ? <Button data-testid="invite-open" size="row" variant="secondary" label="Kutsu…" onPress={() => set(() => ({inviteOpen: true}))} /> : null}
      </SectionRow>
      {s.inviteOpen && !s.invited ? (
        <div className="s-row sd-block">
          <div className="sd-form">
            <TextField data-testid="invite-name" label="Nimi" value={EERO.display} onChange={noop} hint="Näkyy kutsusivulla. Henkilö voi muuttaa sen." />
            <label className="sd-check"><input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} /> Ylläpitäjä</label>
            <div className="sd-actions"><Button data-testid="invite-create" size="row" label="Luo kutsulinkki" onPress={() => set(() => ({invited: true, inviteOpen: false}))} /></div>
          </div>
        </div>
      ) : null}
      {s.invited && !s.eeroJoined ? (
        <div className="s-row sd-block" data-testid="invite-link">
          <div className="sd-form">
            <p>Kutsulinkki henkilölle <b>{EERO.display}</b>:</p>
            <p className="sd-linkbox">{INVITE_LINK}</p>
            <div className="sd-actions">
              <Button data-testid="invite-copy" size="row" variant="secondary" label="Kopioi linkki" onPress={() => toast('Linkki kopioitu (simuloitu). Lähetä se Eerolle esimerkiksi sähköpostilla.')} />
              <Button data-testid="invite-open-eero" size="row" label="Simuloi: Eero avaa linkin omalla koneellaan" onPress={() => set(() => ({sub: 'join'}))} />
            </div>
            <p className="sd-muted">Linkki toimii kerran, {INVITE_UNTIL} asti (72 tuntia). Se on avain uuteen tiliin: lähetä se vain Eerolle. Voit perua sen henkilölistasta.</p>
          </div>
        </div>
      ) : null}
    </SectionCard>
  );
}

type Person = {key: string; name: string; you?: boolean; account: string; id: string; src: Src | null; role: string; seen: string; came: string; pending?: boolean};
function people(s: S, strict: boolean): Person[] {
  const later = STEP[s.scene] >= 4;
  const pirjoLeft = s.scene === 'away' && s.sub === 'admin';
  const out: Person[] = [{key: 'a', name: s.display.aino, you: true, account: s.account.aino, id: OWNER.id, src: 'passkey', role: 'Omistaja', seen: 'tänään', came: 'pääkäyttäjän asennuslinkki'}];
  if (later) out.push({key: 'p', name: PIRJO.display, account: PIRJO.account, id: PIRJO.id, src: strict ? 'company' : 'both', role: 'Ylläpitäjä',
    seen: pirjoLeft ? `yritystilillä viimeksi ${LEFT_DAY}` : 'tänään', came: 'yrityksen sääntö, ylläpitäjäksi nimetty'});
  if (s.eeroJoined) out.push({key: 'e', name: s.display.eero, account: s.account.eero, id: s.switched ? EERO.oidc : EERO.id, src: s.switched ? 'company' : 'passkey', role: 'Käyttäjä',
    seen: s.sub === 'list' && s.scene === 'invite' ? 'juuri nyt' : 'tänään', came: s.switched ? 'kutsu, vaihtoi yritystiliin' : 'kutsu'});
  else if (s.invited) out.push({key: 'e', name: EERO.display, account: '–', id: 'kutsu', src: null, role: 'Käyttäjä', seen: 'kutsuttu · odottaa', came: 'kutsulinkki', pending: true});
  if (s.sannaIn) out.push({key: 's', name: s.display.sanna, account: s.account.sanna, id: SANNA.id, src: s.sannaKey && !strict ? 'both' : 'company',
    role: s.sannaAdmin ? 'Ylläpitäjä' : 'Käyttäjä', seen: 'tänään', came: `yrityksen sääntö (${PROV.group})`});
  if (later) {
    out.push({key: 'm', name: MIKKO.display, account: MIKKO.account, id: MIKKO.id, src: 'company', role: 'Käyttäjä', seen: s.scene === 'away' ? `viimeksi ${LEFT_DAY}` : 'eilen', came: 'yrityksen sääntö'});
    out.push({key: 'v', name: VILLE.display, account: VILLE.account, id: VILLE.id, src: 'passkey', role: 'Käyttäjä', seen: 'eilen', came: `kutsu (${VILLE.org})`});
  }
  return out;
}

function PeopleCard() {
  const {s, strict, set, toast} = use();
  const list = people(s, strict);
  return (
    <>
      {s.sannaAdmin && s.scene === 'people' ? <InlineNotice tone="success" data-testid="admin-done" title={`${s.display.sanna} on nyt ylläpitäjä`}
        description={strict ? 'Hän kirjautuu yritystilillä kuten ennen. Ylläpitäjyys ei anna toista kirjautumistapaa.' : 'Hän kirjautuu yritystilillä kuten ennen ja voi lisätä varapääsyavaimen omista asetuksistaan.'} /> : null}
      <PeopleList testId="people" actions columns={['Nimi', 'Kirjautuu']}>
        {list.map((p) => (
          <PeopleRow key={p.key} testId={`person-${p.key}`} name={<>{p.name}{p.you ? <span className="sd-badge">Sinä</span> : null}</>}
            detail={<small className="sd-who">{p.role} · {p.seen} · tuli: {p.came}<br /><code>{p.account}</code>{' · '}<code>{p.id}</code></small>}
            cells={[p.src ? <SourceChip key="h" src={p.src} /> : <span key="h" className="sd-muted">Kutsulinkki</span>]}
            end={p.you ? null : <ControlButton size="row" variant="quiet" data-testid={`person-menu-${p.key}`} aria-label={`Henkilön ${p.name} toiminnot`}
              onPress={() => (p.key === 's' && !s.sannaAdmin ? set(() => ({confirmAdmin: true})) : toast(p.pending ? 'Peru kutsu (ei tässä demossa).' : 'Poista pääsy, tee ylläpitäjäksi tai poista ylläpitäjyys (kuten nyt).'))}><Icon name="more" /></ControlButton>} />
        ))}
      </PeopleList>
      {s.confirmAdmin && !s.sannaAdmin ? (
        <Surface pad="none" divided className="s-card" data-testid="admin-box">
          <div className="s-row sd-block"><div className="sd-form">
            <p><b>Tehdäänkö henkilöstä {s.display.sanna} ylläpitäjä?</b> {strict
              ? `Hän kirjautuu edelleen vain yritystilillä: ylläpitäjyys ei anna toista kirjautumistapaa. Kun yrityksen palvelu ei vastaa, sisään pääsevät pääsyavaimella kirjautuvat ylläpitäjät (nyt ${s.display.aino}), ja vika korjataan päätteessä.`
              : 'Hän kirjautuu edelleen yritystilillä. Ylläpitäjänä hän voi lisätä varapääsyavaimen, joka päästää hänet sisään, kun yrityksen palvelu ei vastaa. Jos ylläpitäjyys myöhemmin poistetaan, varapääsyavain poistetaan samalla.'}</p>
            <div className="sd-actions">
              <Button data-testid="admin-confirm" size="row" label="Tee ylläpitäjäksi" onPress={() => set(() => ({sannaAdmin: true, confirmAdmin: false}))} />
              <Button data-testid="admin-cancel" size="row" variant="secondary" label="Peruuta" onPress={() => set(() => ({confirmAdmin: false}))} />
            </div>
          </div></div>
        </Surface>
      ) : null}
      {STEP[s.scene] >= 4 ? (
        <p className="s-desc sd-legend" data-testid="legend">
          <SourceChip src="passkey" /> tuli kutsulla tai asennuslinkillä, ei yritystiliä.{' '}
          <SourceChip src="company" /> tuli yrityksen säännöllä tai sallittuna; pääsy päättyy, kun {COMPANY} sulkee tilin.{' '}
          {strict ? null : <><SourceChip src="both" /> vain ylläpitäjät.</>}
        </p>
      ) : null}
    </>
  );
}

function OwnerAccess({focus}: {focus: string}) {
  const {s} = use();
  useLayoutEffect(() => { reveal(document.querySelector<HTMLElement>(`[data-testid="${focus}"]`)); }, [focus, s.sourceOn, s.confirmAdmin, s.eeroAllowed]);
  return (
    <ServerSection testId="owner-access">
      <SectionLead>Ketkä pääsevät palvelimelle ja miten he kirjautuvat. Jokainen saa oman Linux-tilin.</SectionLead>
      <SectionSubhead>Kirjautumistavat</SectionSubhead>
      <SourcesCard />
      {s.sourceOn ? (<><SectionSubhead>Ketkä pääsevät sisään yritystilillä</SectionSubhead><AdmissionCard /></>) : null}
      <SectionSubhead>Kutsut</SectionSubhead>
      <InviteCard />
      <SectionSubhead>Henkilöt</SectionSubhead>
      <PeopleCard />
    </ServerSection>
  );
}

// ---------- Settings › Tili › Kirjautuminen (the person's own) ----------

function MethodsCard({who}: {who: 'eero' | 'sanna'}) {
  const {s, strict, set} = use();
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { reveal(head.current); }, []);
  type Row = {icon: 'key' | 'shield'; name: string; kind: string; fresh?: boolean};
  const rows: Row[] = [];
  let lead: string;
  if (who === 'eero' && !s.switched) {
    lead = 'Tulit kutsulla, joten kirjautumistapasi on pääsyavain.';
    rows.push({icon: 'key', name: EERO_KEYS[0], kind: 'Pääsyavain · Windows Hello · lisätty 3.12.2026'}, {icon: 'key', name: EERO_KEYS[1], kind: 'Pääsyavain · synkronoituu · lisätty 4.12.2026'});
  } else if (who === 'eero') {
    lead = `Kirjautumistapasi on ${COMPANY}n tili.`;
    rows.push({icon: 'shield', name: `Yritystili · ${EERO.email}`, kind: `${PROV.name} · vaihdettu juuri nyt`, fresh: true});
  } else {
    lead = `Tulit ${COMPANY}n säännöllä, joten kirjautumistapasi on yritystili.`;
    rows.push({icon: 'shield', name: `Yritystili · ${SANNA.email}`, kind: `${PROV.name} · tilin luonut kirjautuminen`});
    if (s.sannaKey && !strict) rows.push({icon: 'key', name: 'Sannan työkone', kind: 'Varapääsyavain · Windows Hello · vain ylläpitäjille', fresh: true});
  }
  const fallback = who === 'sanna' && s.sannaAdmin && !strict;
  return (
    <>
      <h3 className="s-h3" ref={head}>Kirjautuminen</h3>
      {who === 'eero' && s.switched ? <InlineNotice tone="success" data-testid="switched" title="Kirjaudut nyt yritystilillä"
        description={`Pääsyavaimet ${EERO_KEYS.join(' ja ')} poistettiin, ja niillä avatut istunnot päättyivät. Tämä istunto jatkuu yritystilillä. Tili, kotihakemisto ja työtilat ovat samat.`} /> : null}
      <Surface pad="none" divided className="s-card" data-testid="methods-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Tili {s.account[who]}</strong><span className="s-desc">{lead}</span></div>
        </div>
        {rows.map((r) => (
          <div key={r.name} className={`s-row sd-key${r.fresh ? ' sd-fresh' : ''}`} data-testid="method-row">
            <span className="sd-key-name"><span className="sd-key-icon" aria-hidden="true"><Icon name={r.icon} /></span><strong>{r.name}</strong></span>
            <span className="sd-key-kind">{r.kind}</span>
            <span className="sd-key-actions" />
          </div>
        ))}
        {who === 'eero' && !s.switched ? (
          <div className="s-row" data-testid="switch-row">
            <div className="s-lbl"><strong>Vaihda yritystiliin</strong>
              <span className="s-desc">Jos sinulla on nyt {COMPANY}n tili, voit kirjautua jatkossa sillä. Vaihto poistaa pääsyavaimesi: sen jälkeen pääsysi riippuu yritystilistä, kuten muillakin yrityksen ihmisillä.</span></div>
            <div className="s-val"><Button data-testid="switch-start" size="row" variant="secondary" label="Vaihda yritystiliin…" onPress={() => set(() => ({sub: 'warn', from: 'settings'}))} /></div>
          </div>
        ) : null}
        {fallback && !s.sannaKey ? (
          <div className="s-row" data-testid="fallback-row">
            <div className="s-lbl"><strong>Varapääsyavain</strong>
              <span className="s-desc">Ylläpitäjänä voit lisätä pääsyavaimen, joka päästää sinut sisään, kun yrityksen palvelu ei vastaa. Se poistetaan, jos ylläpitäjyytesi poistetaan.</span></div>
            <div className="s-val"><Button data-testid="fallback-add" size="row" variant="secondary" label="Lisää varapääsyavain"
              onPress={() => set(() => ({os: {dev: 'sanna', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.account.sanna}`, then: {sannaKey: true}}}))} /></div>
          </div>
        ) : null}
        {who === 'sanna' && !fallback ? (
          <p className="s-desc sd-last" data-testid="no-passkeys-here">Pääsyavainta ei voi lisätä: {COMPANY}n ihmisillä on yksi kirjautumistapa, yritystili, joten kun yritys sulkee tilisi, pääsy tänne päättyy samalla.{s.sannaAdmin ? ' Sama koskee ylläpitäjiä.' : ''}</p>
        ) : null}
        {who === 'eero' && s.switched ? <p className="s-desc sd-last">Pääsyavainta ei voi enää lisätä. Takaisin pääsyavaimeen pääset vain ylläpitäjän uudella kutsulla.</p> : null}
      </Surface>
    </>
  );
}

// ---------- Terminal ----------

function OwnerTerm() {
  const {s, set} = use();
  return (
    <>
      <p className="sd-dim"># Asennus on valmis. Omistajan tili tehdään selaimessa.</p>
      <Run cmd={LINK_CMD} ran={s.ran} testId="term-link" onRun={() => set(() => ({ran: true}))} />
      {s.ran ? (
        <>
          <p>Kertakäyttölinkki palvelimen omistajan tilille:</p>
          <p className="sd-indent sd-cmd">{SETUP_LINK}</p>
          <p>Voimassa {SETUP_UNTIL} asti (30 min), toimii kerran.</p>
          <p className="sd-dim">Avaa linkki itse. Kuka tahansa linkin avaava saa omistajan tilin.</p>
          <p className="sd-sim"><button type="button" data-testid="term-open-link" onClick={() => set(() => ({sub: 'setup'}))}>Avaa linkki selaimessa</button></p>
        </>
      ) : null}
    </>
  );
}

function CompanyTerm() {
  const {s, set} = use();
  return (
    <>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      <p className="sd-dim"># lisätty (korostettu):</p>
      <SitePre lines={siteFile()} mark={(l) => /sign_in|oidc|label|issuer|client_id|secret_file|"admission"|^ {4}\}/.test(l)} />
      <p className="sd-dim"># Pääsyavaimille ei ole asetusta: kuka kirjautuu millä, seuraa siitä, miten hänet päästettiin sisään.</p>
      <Run cmd={APPLY_CMD} ran={s.ran} testId="term-apply" onRun={() => set(() => ({ran: true, sourceOn: true}))} />
      {s.ran ? (
        <>
          <p><span className="sd-ok">✓</span> {PROV.name} vastaa: {PROV.idp}</p>
          <p><span className="sd-ok">✓</span> Palvelun asetukset löytyivät, ja osoite täsmää</p>
          <p><span className="sd-ok">✓</span> Salaisuus luettu tiedostosta</p>
          <p><span className="sd-ok">✓</span> Kirjautumissivulla painike: {PROV.button}</p>
          <p><span className="sd-ok">✓</span> Sääntö: ryhmän {PROV.group} jäsenet kirjautuvat yritystilillä</p>
          <p>Pääsyavaimella kirjautuvat edelleen: {s.display.aino} (omistaja), {s.display.eero} (kutsuttu).</p>
          <p>&nbsp;</p>
          <p>Lisää yrityksen palveluun paluuosoite:</p>
          <p className="sd-indent sd-cmd">{CALLBACK}</p>
          <p className="sd-sim"><button type="button" data-testid="term-to-signin" onClick={() => set(() => ({sub: 'signin'}))}>Simuloi: Sanna kirjautuu ensimmäistä kertaa</button></p>
        </>
      ) : null}
    </>
  );
}

function FixTerm() {
  const {s, set} = use();
  return (
    <>
      <p className="sd-dim"># Uusi salaisuus haettu yrityksen palvelun hallinnasta.</p>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano /etc/open-habitat/secrets/oidc</p>
      <Run cmd={APPLY_CMD} ran={s.fixRan} testId="term-fix" onRun={() => set(() => ({fixRan: true, fixed: true}))} />
      {s.fixRan ? (
        <>
          <p><span className="sd-ok">✓</span> {PROV.name} vastaa: {PROV.idp}</p>
          <p><span className="sd-ok">✓</span> Salaisuus kelpaa</p>
          <p>Yrityksen kirjautuminen toimii taas.</p>
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
        </>
      ) : null}
    </>
  );
}

// ---------- Sign-in page, the provider's page ----------

function SignInPage({down = false, onCompany, onPasskey, testSuffix = ''}: {down?: boolean; onCompany?: () => void; onPasskey: () => void; testSuffix?: string}) {
  const {strict} = use();
  return (
    <PageFrame>
      <section className="ah-login-card sd-login" aria-labelledby={`login-title${testSuffix}`}>
        <header><p className="eyebrow">Open Habitat</p><h1 id={`login-title${testSuffix}`}>Kirjaudu</h1></header>
        <p>Kirjaudu palvelimelle {HOST}.</p>
        {down ? <InlineNotice tone="warning" data-testid={`outage${testSuffix}`} title={`${COMPANY}n kirjautuminen ei toimi juuri nyt`}
          description="Yritystilillä pääset sisään heti, kun palvelu toimii taas; sinun ei tarvitse tehdä mitään. Palvelimen ylläpitäjät tietävät asiasta. Pääsyavaimella kirjautuminen toimii normaalisti." /> : null}
        <Button data-testid={`signin-company${testSuffix}`} size="page" label={PROV.button}
          availability={down ? {state: 'unsupported', reason: 'Yrityksen kirjautuminen ei vastaa.'} : undefined} onPress={onCompany ?? noop} />
        <div className="sd-admin-key">
          <Button data-testid={`signin-passkey${testSuffix}`} size="row" variant="secondary" label="Kirjaudu pääsyavaimella" onPress={onPasskey} />
          <p className="sd-muted">{strict ? 'Omistajalle ja kutsutuille, joilla ei ole yritystiliä.' : 'Kutsutuille, joilla ei ole yritystiliä, ja ylläpitäjille varatieksi.'}</p>
        </div>
        <p className="sd-muted">Uusi täällä ilman {COMPANY}n tiliä? Pyydä ylläpitäjältä kutsu.</p>
      </section>
    </PageFrame>
  );
}

function IdpPage({email, closed = false, onContinue}: {email: string; closed?: boolean; onContinue: () => void}) {
  return (
    <div className="sd-idp" data-testid="idp-page">
      <div className="sd-idp-card">
        <p className="sd-os-src">{PROV.name}:n oma sivu · simuloitu</p>
        <p className="sd-idp-org">{COMPANY}</p>
        <h2>Kirjaudu sisään</h2>
        <p className="sd-idp-field">{email}</p>
        {closed ? (
          <p className="sd-idp-err" data-testid="idp-closed">Tiliäsi ei voi käyttää. Se on poistettu käytöstä. Ota yhteys organisaatiosi ylläpitäjään.</p>
        ) : (
          <>
            <p className="sd-idp-field">••••••••••</p>
            <p className="sd-idp-note">Sovellus “Open Habitat” saa nimesi ja sähköpostiosoitteesi.</p>
            <button type="button" className="sd-os-primary" data-testid="idp-continue" onClick={onContinue}>Kirjaudu</button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- "Miksi ristiriitoja ei synny" ----------

function WhyPanel() {
  const {strict} = use();
  const gone: [string, string][] = [
    ['Lähtijän pääsyavain toimi yhä, kun yritys oli sulkenut tilin (asetus "kaikki").', `Yrityksen ihmisellä ei ole pääsyavainta. Kun ${COMPANY} sulkee tilin, pääsy päättyy.${strict ? '' : ' Poikkeus: ylläpitäjät, katso alla.'}`],
    ['Kutsuttu liitti myöhemmin yritystilin ja kiersi asetuksen "vain ylläpitäjät".', 'Liittäminen on vaihto: pääsyavaimet poistetaan samalla hetkellä, joten hän on yrityksen ihminen kuten muut.'],
    ['Sama liittäminen johti eri tulokseen asetuksen arvon mukaan.', 'Vaihdolla on yksi tulos, ja se kerrotaan ennen vahvistusta.'],
    ['Pääsyavain jäi listaan, mutta ei kirjannut sisään (harmaa rivi).', 'Pääsyavain joko on ja toimii, tai se on poistettu. Puolittain toimivia avaimia ei ole.'],
    ['Asetuksen vaihto lopetti monen pääsyavaimet kerralla ja katkaisi istuntoja.', 'Asetusta ei ole. Kenenkään tapa ei muutu, ellei hän itse vaihda tai ylläpitäjä muuta hänen rooliaan.'],
    ['Henkilöt-lista arvasi lähtijät: "kirjautuu vain pääsyavaimella".', 'Arvausta ei tarvita, koska yrityksen ihminen ei voi kirjautua pääsyavaimella.'],
    ['Sanna yritti lisätä pääsyavaimen, mutta asetus kielsi.', `Asetukset eivät tarjoa pääsyavainta yrityksen ihmiselle${strict ? '' : ' (paitsi ylläpitäjän varapääsyavaimen)'}, ja syy sanotaan.`],
    ['Kutsuttu ilman yritystiliä oli poikkeus asetuksesta.', 'Hän ei ole poikkeus: hänen tapansa on pääsyavain.'],
    ['GitHub-asennuksissa pääsyavaimet noudattivat samaa asetusta.', `GitHub on yrityksen kirjautuminen kuten ${PROV.short}: GitHub-ihmiset kirjautuvat GitHubilla${strict ? '' : ', ylläpitäjät saavat varapääsyavaimen'}. Nykyiset GitHub-ihmiset eivät muutu.`],
  ];
  const left: [string, string, string][] = [
    ...(strict ? [] : [['Ylläpitäjä lähtee yrityksestä', 'Varapääsyavain päästää hänet sisään ylläpitäjänä, kunnes joku poistaa hänen ylläpitäjyytensä tai pääsynsä. Habitat ei saa tietoa tilin sulkemisesta. Vaihe 6 › Ylläpitäjä lähtee.', 'Kysymys 2'] as [string, string, string]]),
    ...(strict ? [['Katko, kun ylläpitäjällä on yritystili', `Yritystilillä kirjautuva ylläpitäjä ei pääse selaimella sisään, kun yrityksen palvelu ei vastaa. Sisään pääsevät pääsyavaimella kirjautuvat ylläpitäjät (omistaja), ja vika korjataan päätteessä joka tapauksessa. Jos kaikki ylläpitäjät ovat vaihtaneet yritystiliin, selaimella ei pääse kukaan ylläpitäjä; pääkäyttäjä korjaa silti päätteessä.`, 'Kysymys 2'] as [string, string, string]] : []),
    ['Kaksi tiliä yhdelle ihmiselle', 'Kutsuttu, joka saa yritystilin ja valitsee ensimmäisellä yritystilikirjautumisella "Olen uusi täällä", saa toisen tilin. Habitat ei yhdistä tilejä sähköpostilla, joten se ei voi estää tätä. Kysymys ohjaa oikeaan, ja ylläpitäjä voi poistaa ylimääräisen.', 'Kysymys 3'],
    ['Jo avoin istunto', 'Suljettu yritystili estää uuden kirjautumisen heti, mutta jo avoin istunto päättyy vasta, kun Habitat seuraavan kerran tarkistaa tilin (enintään 8 tunnin kuluttua).', 'Kysymys 4'],
    ['Yrityksen ihminen jatkaa ulkopuolisena', 'Kun työntekijä jatkaa esimerkiksi alihankkijana, hän ei voi itse vaihtaa takaisin pääsyavaimeen (lähtijä voisi muuten pitää pääsynsä). Demossa vain ylläpitäjän uusi kutsu samaan tiliin tekee hänestä taas pääsyavainihmisen.', 'Kysymys 5'],
    ['Sallittu henkilö ja ryhmä', `Ylläpitäjän erikseen sallima yrityksen ihminen pysyy sisällä, vaikka hänet poistetaan ryhmästä ${PROV.group}; vain tilin sulkeminen katkaisee pääsyn. Tämä on kierroksen 1 sallimisen ominaisuus, ei tämän säännön.`, 'Tiedoksi'],
  ];
  return (
    <Surface pad="none" divided className="s-card sd-why" data-testid="why-panel">
      <div className="s-row"><div className="s-lbl">
        <strong>Miksi ristiriitoja ei synny</strong>
        <span className="s-desc">Sääntö: jokaisella on yksi kirjautumistapa, joka valitaan, kun hänet päästetään sisään. Kutsu antaa pääsyavaimen, yrityksen sääntö yritystilin. Vaihto yritystiliin on oma tekonsa, joka poistaa pääsyavaimet. {strict ? 'Poikkeuksia ei ole.' : 'Ylläpitäjillä on lisäksi varapääsyavain.'}</span>
      </div></div>
      <div className="s-row sd-why-head"><b>Kierroksen 2 ristiriita</b><b>Miten sääntö poistaa sen</b></div>
      {gone.map(([a, b]) => <div key={a} className="s-row sd-why-row" data-testid="why-gone"><span>{a}</span><span>{b}</span></div>)}
      <div className="s-row"><div className="s-lbl"><strong>Mitä sääntö ei poista</strong>
        <span className="s-desc">Nämä jäävät, ja ne ovat kysymyksinä issuen result.md:ssä.</span></div></div>
      {left.map(([a, b, q]) => <div key={a} className="s-row sd-why-row sd-why-left" data-testid="why-left"><span><b>{a}</b></span><span>{b} <em>{q}</em></span></div>)}
    </Surface>
  );
}

// ---------- The stage ----------

function Stage() {
  const {s, strict, set, toast} = use();
  const solo = (n: ReactNode) => <div className="sd-solo">{n}</div>;
  const split = (a: ReactNode, b: ReactNode) => <div className="sd-split">{a}{b}</div>;
  const admin = (focus: string) => <Browser url={`${HOST}/settings/kayttajat`}><SettingsFrame section="kayttajat" name={s.display.aino}><OwnerAccess focus={focus} /></SettingsFrame></Browser>;
  const eero = (url: string, n: ReactNode) => <Browser dev="eero" url={url}>{n}</Browser>;
  const sanna = (url: string, n: ReactNode) => <Browser dev="sanna" url={url}>{n}</Browser>;
  const done = (k: string) => s.panes.includes(k);
  const mark = (k: string): Partial<S> => ({panes: [...s.panes.filter((x) => x !== k), k]});
  const key = (dev: string, account: string, k: string) => set(() => ({os: {dev, title: 'Kirjaudu sivustolle', line: account, then: mark(k)}}));
  switch (s.scene) {
    case 'owner':
      if (s.sub === 'term') return solo(<Terminal><OwnerTerm /></Terminal>);
      if (s.sub === 'setup') return solo(<Browser url={`${HOST}/setup`}><OwnerSetup /></Browser>);
      return solo(<Browser url={`${HOST}/workspaces`}><Shell name={s.display.aino} main={<Home k="aino" name={s.display.aino}
        line={<>Olet palvelimen <code>{HOST}</code> omistaja. Linux-tilisi on <code>{s.account.aino}</code>. Kirjaudut pääsyavaimella.</>}
        next={<Button data-testid="to-invite" size="row" label="Seuraavaksi: kutsu kollega" onPress={() => set(() => ({scene: 'invite', sub: 'owner'}))} />} />} /></Browser>);
    case 'invite':
      if (s.sub === 'owner') return solo(admin('invite-card'));
      if (s.sub === 'join') return solo(eero(`${HOST}/join`, <InviteLanding />));
      if (s.sub === 'joined') return solo(eero(`${HOST}/workspaces`, <Shell name={s.display.eero} main={<Home k="eero" name={s.display.eero}
        line={<>Olet palvelimella <code>{HOST}</code>. Linux-tilisi on <code>{s.account.eero}</code>, ja agentit ajetaan sen oikeuksin. Kirjaudut pääsyavaimella.</>}
        next={<Button data-testid="to-owner-list" size="row" label="Simuloi: Aino katsoo Asetuksista" onPress={() => set(() => ({sub: 'list'}))} />} />} />));
      return solo(admin('people'));
    case 'company':
      if (s.sub === 'config') return solo(<Terminal><CompanyTerm /></Terminal>);
      if (s.sub === 'signin') return solo(sanna(`${HOST}/sign-in`, <SignInPage onCompany={() => set(() => ({sub: 'idp'}))} onPasskey={() => toast('Sannalla ei ole pääsyavainta. Hän tulee yritystilillä.')} />));
      if (s.sub === 'idp') return solo(sanna(`${PROV.idp}/…`, <IdpPage email={SANNA.email} onContinue={() => set(() => ({sub: 'ask'}))} />));
      if (s.sub === 'ask') return solo(sanna(`${HOST}/welcome`, <LinkAsk who="sanna" />));
      if (s.sub === 'account') return solo(sanna(`${HOST}/welcome`, <CompanyAccount />));
      return solo(sanna(`${HOST}/workspaces`, <Shell name={s.display.sanna} main={<Home k="sanna" name={s.display.sanna}
        line={<>Kirjauduit {COMPANY}n tilillä {SANNA.email}. Linux-tilisi on <code>{s.account.sanna}</code>. Kirjaudut aina yritystilillä.</>}
        next={<Button data-testid="to-people" size="row" label="Seuraavaksi: henkilöt" onPress={() => set(() => ({scene: 'people', sub: 'list'}))} />} />} />));
    case 'people':
      if (s.sub === 'own') return solo(sanna(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={s.display.sanna}><MethodsCard who="sanna" /></SettingsFrame>));
      return solo(admin('people'));
    case 'switch':
      if (s.sub === 'warn') return solo(eero(`${HOST}/settings/tili/vaihda`, <SwitchWarn />));
      if (s.sub === 'idp') return solo(eero(`${PROV.idp}/…`, <IdpPage email={EERO.email} onContinue={() => set((q) => ({sub: switchOk(q) ? 'confirm' : 'refused'}))} />));
      if (s.sub === 'confirm') return solo(eero(`${HOST}/settings/tili/vaihda`, <SwitchConfirm />));
      if (s.sub === 'refused') return solo(eero(`${HOST}/settings/tili/vaihda`, <SwitchRefused />));
      if (s.sub === 'allow') return solo(admin('admission-card'));
      if (s.sub === 'signin') return solo(eero(`${HOST}/sign-in`, <SignInPage onCompany={() => set(() => ({sub: 'sidp'}))} onPasskey={() => toast('Tässä Eero kokeilee yritystiliä ensimmäistä kertaa.')} />));
      if (s.sub === 'sidp') return solo(eero(`${PROV.idp}/…`, <IdpPage email={EERO.email} onContinue={() => set(() => ({sub: 'ask'}))} />));
      if (s.sub === 'ask') return solo(eero(`${HOST}/welcome`, <LinkAsk who="eero" />));
      return solo(eero(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={s.display.eero}><MethodsCard who="eero" /></SettingsFrame>));
    case 'away':
      if (s.sub === 'leaver') return <Duo items={[
        {key: 'mikko', head: <><b>{MIKKO.display}</b><SourceChip src="company" /></>,
          node: <Browser dev="mikko" url={`${PROV.idp}/…`}><IdpPage email={MIKKO.email} closed onContinue={noop} /></Browser>,
          cap: <>{COMPANY} sulki Mikon tilin {LEFT_DAY}, kun hän lähti. Uusi kirjautuminen estyy heti, eikä hänellä ole pääsyavainta, jolla kiertää sitä. Jo avoin istunto päättyy, kun Habitat seuraavan kerran tarkistaa yritystilin (enintään 8 tunnin kuluttua).</>},
        {key: 'ville', head: <><b>{VILLE.display}</b><SourceChip src="passkey" /></>,
          node: <Browser dev="ville" url={done('ville') ? `${HOST}/workspaces` : `${HOST}/sign-in`}>{done('ville')
            ? <div className="sd-pane-home"><Home k="ville" name={VILLE.display} line={<>Kirjauduit pääsyavaimella. Linux-tilisi on <code>{VILLE.account}</code>.</>} /></div>
            : <SignInPage testSuffix="-ville" onCompany={() => toast(`Villellä ei ole ${COMPANY}n tiliä.`)} onPasskey={() => key('ville', VILLE.account, 'ville')} />}</Browser>,
          cap: <>Ville on alihankkija ({VILLE.org}) ja tuli kutsulla. Hänen pääsyavaimensa ei riipu {COMPANY}n tileistä, joten Mikon lähtö tai yrityksen muutokset eivät koske häntä.</>},
      ]} />;
      if (s.sub === 'admin') return <Duo items={[
        {key: 'pirjo-company', head: <><b>{PIRJO.display}</b> · ylläpitäjä · yritystili</>,
          node: <Browser dev="pirjo-company" url={`${PROV.idp}/…`}><IdpPage email={PIRJO.email} closed onContinue={noop} /></Browser>,
          cap: <>Pirjo lähti yrityksestä, ja {COMPANY} sulki hänen tilinsä. Yritystilillä hän ei pääse sisään.</>},
        {key: 'pirjo-key', head: <><b>{PIRJO.display}</b> · {strict ? 'ei pääsyavainta' : 'varapääsyavain'}</>,
          node: <Browser dev="pirjo-key" url={done('pirjokey') ? `${HOST}/workspaces` : `${HOST}/sign-in`}>{done('pirjokey')
            ? <div className="sd-pane-home"><Home k="pirjo" name={PIRJO.display} line="Kirjauduit varapääsyavaimella. Olet yhä tämän palvelimen ylläpitäjä." /></div>
            : <SignInPage testSuffix="-pirjo" onPasskey={() => (strict ? toast('Selain ei löydä pääsyavainta: Pirjolla ei ole sellaista, koska hän kirjautuu yritystilillä.') : key('pirjo-key', PIRJO.account, 'pirjokey'))} />}</Browser>,
          cap: strict
            ? <>Pirjo on ulkona samalla hetkellä kuin Mikko: ylläpitäjälläkään ei ole toista tapaa. Ylläpitäjyys poistetaan Asetuksista, kun joku ehtii; kiirettä ei ole.</>
            : <><b>Tätä sääntö ei poista:</b> varapääsyavain päästää Pirjon sisään ylläpitäjänä, kunnes joku poistaa hänen ylläpitäjyytensä tai pääsynsä. Habitat ei saa tietoa tilin sulkemisesta. (Kysymys 2.)</>},
      ]} />;
      if (s.sub === 'outage') return <Duo items={[
        {key: 'sanna', head: <><b>{s.display.sanna}</b><SourceChip src="company" /></>,
          node: <Browser dev="sanna" url={`${HOST}/sign-in`}><SignInPage down testSuffix="-sanna" onPasskey={() => toast('Selain ei löydä pääsyavainta: Sannalla ei ole sellaista. Hän pääsee sisään yritystilillä, kun palvelu toimii taas.')} /></Browser>,
          cap: <>Tavallinen yrityksen ihminen näkee, että kirjautuminen ei toimi ja ettei hänen tarvitse tehdä mitään. Kutsutut, kuten Ville, kirjautuvat pääsyavaimella normaalisti.</>},
        {key: 'pirjo', head: <><b>{PIRJO.display}</b> · ylläpitäjä<SourceChip src={strict ? 'company' : 'both'} /></>,
          node: <Browser dev="pirjo-out" url={done('pirjoout') ? `${HOST}/workspaces` : `${HOST}/sign-in`}>{done('pirjoout')
            ? <div className="sd-pane-home"><Home k="pirjo" name={PIRJO.display} line="Kirjauduit varapääsyavaimella. Asetukset › Käyttäjät ja pääsy kertoo vian syyn; korjaus tehdään päätteessä." /></div>
            : <SignInPage down testSuffix="-pirjo" onPasskey={() => (strict ? toast(`Pirjolla ei ole pääsyavainta. Hän odottaa kuten Sanna; ${s.display.aino} tai pääkäyttäjä korjaa vian.`) : key('pirjo-out', PIRJO.account, 'pirjoout'))} />}</Browser>,
          cap: strict
            ? <>Ylläpitäjä, joka kirjautuu yritystilillä, odottaa kuten muut. Omistaja ({s.display.aino}) kirjautuu pääsyavaimella, ja vika korjataan päätteessä: katso Omistaja korjaa.</>
            : <>Ylläpitäjä pääsee sisään varapääsyavaimella ja näkee syyn. Itse korjaus tehdään silti päätteessä pääkäyttäjänä.</>},
      ]} />;
      if (s.sub === 'fixsignin') return solo(<Browser url={`${HOST}/sign-in`}><SignInPage down onPasskey={() => set(() => ({os: {dev: 'mac', title: 'Kirjaudu sivustolle', line: s.account.aino, then: {sub: 'fix'}}}))} /></Browser>);
      return split(admin('sources-card'), <Terminal><FixTerm /></Terminal>);
    default:
      return solo(<WhyPanel />);
  }
}

// ---------- The guide ----------

const STEPS = [
  'Omistaja ottaa palvelimen käyttöön',
  'Kutsuttu ulkopuolinen',
  'Kollega yrityksen säännöllä',
  'Henkilöt ja heidän tapansa',
  'Kutsutusta yritystiliin',
  'Lähdöt ja katkot',
  'Miksi ristiriitoja ei synny',
];
function hint(s: S, strict: boolean): string {
  if (s.os) return 'Vahvista käyttöjärjestelmän ikkunassa: kosketus tai PIN.';
  switch (s.scene) {
    case 'owner':
      if (s.sub === 'term') return s.ran ? 'Linkki on valmis. Avaa se selaimessa.' : 'Pääkäyttäjä tekee omistajan kertakäyttölinkin päätteessä. Napsauta komentoa.';
      if (s.sub === 'setup') return 'Ehdotus aino on SSH-tilisi, joten se on varattu: valitse vapaa nimi ja luo pääsyavain. Ainon tapa on pääsyavain.';
      return 'Aino on sisällä pääsyavaimella. Seuraavaksi vaihe 2.';
    case 'invite':
      if (s.sub === 'owner') return s.invited ? 'Linkki on valmis. Simuloi, että Eero avaa sen omalla koneellaan.' : s.inviteOpen ? 'Napsauta Luo kutsulinkki.' : 'Asetukset › Käyttäjät ja pääsy. Napsauta Kutsu.';
      if (s.sub === 'join') return 'Eeron kone: sama käyttöönotto kuin omistajalla, ensin tilin nimi, sitten nimi. Napsauta Luo pääsyavain.';
      if (s.sub === 'joined') return 'Eero on sisällä. Hänen tapansa on pääsyavain, koska hän tuli kutsulla.';
      return 'Henkilölista: kummallakin on yksi tapa, pääsyavain. Seuraavaksi vaihe 3.';
    case 'company':
      if (s.sub === 'config') return s.ran ? 'Tarkistukset menivät läpi. Simuloi Sannan ensimmäinen kirjautuminen.' : 'Pääkäyttäjä lisää asetustiedostoon yrityksen kirjautumisen ja säännön. Pääsyavaimille ei ole riviä. Napsauta host apply.';
      if (s.sub === 'signin') return 'Sannan kone. Napsauta yrityksen painiketta.';
      if (s.sub === 'idp') return 'Yrityksen palvelun oma kirjautumissivu (simuloitu). Napsauta Kirjaudu.';
      if (s.sub === 'ask') return s.noKey ? 'Sannalla ei ole tiliä täällä. Valitse Olen uusi täällä.' : 'Käyttöönoton ensimmäinen kysymys. Kokeile ensin Minulla on jo tili (Sannalla ei ole), sitten Olen uusi täällä.';
      if (s.sub === 'account') return 'Sama tilin nimen vaihe kuin muilla. Ehdotus sanna on varattu: valitse vapaa nimi ja napsauta Luo tili. Pääsyavainvaihetta ei ole.';
      return 'Sanna on sisällä. Hänen tapansa on yritystili. Seuraavaksi vaihe 4.';
    case 'people':
      if (s.sub === 'own') return strict ? 'Sannan omat asetukset: yksi tapa, yritystili. Ylläpitäjänäkään hän ei saa pääsyavainta.' : s.sannaAdmin ? (s.sannaKey ? 'Sannalla on nyt yritystili ja varapääsyavain, koska hän on ylläpitäjä.' : 'Ylläpitäjänä Sanna voi lisätä varapääsyavaimen. Kokeile.') : 'Sannan omat asetukset: yksi tapa, yritystili.';
      if (s.sub === 'admin') return s.sannaAdmin ? 'Sanna on ylläpitäjä. Katso seuraavaksi Sannan oma näkymä.' : 'Avaa Sannan rivin … ja tee hänestä ylläpitäjä. Vahvistus kertoo, mitä se tekee kirjautumiselle.';
      return strict ? 'Jokaisen tapa näkyy rivillä: pääsyavain tai yritystili. Ylläpitäjilläkin on vain yksi.' : 'Jokaisen tapa näkyy rivillä. Ylläpitäjällä Pirjo on yritystili ja varapääsyavain.';
    case 'switch':
      if (s.sub === 'settings') return s.switched ? 'Vaihda kohtaa ei enää ole: Eero on yrityksen ihminen.' : `Eero sai työpaikan ja ${COMPANY}n tilin. Hänen omat asetuksensa: napsauta Vaihda yritystiliin. Vasemmalta voi valita, koskeeko sääntö Eeroa.`;
      if (s.sub === 'warn') return 'Varoitus ennen mitään muutosta: mitä poistuu, mitä pysyy. Napsauta Jatka.';
      if (s.sub === 'idp' || s.sub === 'sidp') return 'Eero kirjautuu yritystilillä. Napsauta Kirjaudu.';
      if (s.sub === 'confirm') return 'Viimeinen vahvistus. Vasta tämä poistaa pääsyavaimet.';
      if (s.sub === 'refused') return 'Sääntö ei koske Eeroa, joten vaihto ei onnistu, eikä mitään muutettu. Simuloi, että Aino sallii hänet.';
      if (s.sub === 'allow') return s.eeroAllowed ? 'Sallittu. Simuloi, että Eero yrittää uudelleen.' : 'Ainon Asetukset: salli Eeron yritystili erikseen.';
      if (s.sub === 'signin') return 'Toinen reitti: Eero napsauttaa kirjautumissivulla yrityksen painiketta.';
      if (s.sub === 'ask') return 'Sama ensimmäinen kysymys kuin Sannalla. Eerolla on tili: valitse se ja vahvista pääsyavaimella.';
      return 'Eero on nyt yrityksen ihminen: yksi tapa, yritystili. Seuraavaksi vaihe 6.';
    case 'away':
      if (s.sub === 'leaver') return 'Mikko lähti, Ville on alihankkija. Kokeile Villen pääsyavainta.';
      if (s.sub === 'admin') return strict ? 'Ylläpitäjä Pirjo lähtee. Kokeile hänen pääsyavaintaan: sitä ei ole.' : 'Ylläpitäjä Pirjo lähtee. Kokeile hänen varapääsyavaintaan: tämä on se tapaus, jota sääntö ei poista.';
      if (s.sub === 'outage') return strict ? 'Yrityksen palvelu hylkää Habitatin. Sanna ja ylläpitäjä Pirjo odottavat kumpikin.' : 'Yrityksen palvelu hylkää Habitatin. Sanna odottaa, ylläpitäjä Pirjo pääsee varapääsyavaimella.';
      if (s.sub === 'fixsignin') return 'Aino on omistaja ja kirjautuu pääsyavaimella; se ei riipu yrityksen palvelusta.';
      return s.fixed ? 'Korjattu: yritystili toimii taas. Seuraavaksi vaihe 7.' : 'Asetukset kertovat syyn. Korjaus tehdään päätteessä: napsauta host apply.';
    default: return 'Kierroksen 2 ristiriidat ja miten sääntö poistaa ne. Alempana rehellisesti se, mitä se ei poista.';
  }
}

function Guide({restart}: {restart: () => void}) {
  const {s, set, strict} = use();
  const at = STEP[s.scene];
  const jump = (n: number) => set((p) => {
    const base: S = {...fresh(), seen: p.seen};
    const owner = {ainoIn: true, account: {...base.account, aino: 'aino-habitat'}};
    const joined = {...owner, invited: true, eeroJoined: true};
    const company = {...joined, sourceOn: true, sannaIn: true, account: {aino: 'aino-habitat', eero: EERO.suggest, sanna: 'sanna-habitat'}};
    if (n === 1) return base;
    if (n === 2) return {...base, ...owner, scene: 'invite', sub: 'owner'};
    if (n === 3) return {...base, ...joined, scene: 'company', sub: 'config'};
    if (n === 4) return {...base, ...company, scene: 'people', sub: 'list'};
    if (n === 5) return {...base, ...company, scene: 'switch', sub: 'settings'};
    if (n === 6) return {...base, ...company, switched: true, scene: 'away', sub: 'leaver'};
    return {...base, ...company, switched: true, scene: 'why', sub: 'panel'};
  });
  const sub = (items: [string, string, boolean, () => void][]) => (
    <span className="sd-gsub">{items.map(([id, l, on, f]) => <button key={id} type="button" data-testid={id} aria-pressed={on} onClick={f}>{l}</button>)}</span>
  );
  const go = (sub: string, extra: Partial<S> = {}) => () => set(() => ({sub, os: null, ...extra}));
  const restartSwitch = (extra: Partial<S>) => go('settings', {switched: false, eeroAllowed: false, from: 'settings', ...extra});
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
              {n === 4 && at === 4 ? sub([
                ['guide-people-list', 'Ylläpitäjän lista', s.sub === 'list', go('list')],
                ['guide-people-admin', 'Sanna ylläpitäjäksi', s.sub === 'admin', go('admin')],
                ['guide-people-own', 'Sannan oma näkymä', s.sub === 'own', go('own')],
              ]) : null}
              {n === 5 && at === 5 ? sub([
                ['guide-switch-settings', 'Asetuksista', s.from === 'settings' && !['signin', 'sidp', 'ask'].includes(s.sub), restartSwitch({})],
                ['guide-switch-signin', 'Kirjautumissivulta', s.from === 'signin' || ['signin', 'sidp', 'ask'].includes(s.sub), restartSwitch({sub: 'signin'})],
                ['cover-yes', 'Sääntö koskee Eeroa', s.covered, restartSwitch({covered: true})],
                ['cover-no', 'Sääntö ei koske Eeroa', !s.covered, restartSwitch({covered: false})],
              ]) : null}
              {n === 6 && at === 6 ? sub([
                ['guide-away-leaver', 'Käyttäjä lähtee', s.sub === 'leaver', go('leaver', {panes: []})],
                ['guide-away-admin', 'Ylläpitäjä lähtee', s.sub === 'admin', go('admin', {panes: []})],
                ['guide-away-outage', 'Yrityksen palvelu ei vastaa', s.sub === 'outage', go('outage', {panes: [], fixed: false, fixRan: false})],
                ['guide-away-fix', 'Omistaja korjaa', s.sub === 'fix' || s.sub === 'fixsignin', go('fixsignin', {fixed: false, fixRan: false})],
              ]) : null}
            </li>
          );
        })}
      </ol>
      <div className="sd-pk" data-testid="rule-box">
        <p className="sd-guide-kicker">Sääntö</p>
        <p><b>Yksi ihminen, yksi kirjautumistapa.</b></p>
        <p><SourceChip src="passkey" /> omistaja ja kutsutut</p>
        <p><SourceChip src="company" /> yrityksen säännöllä tulleet</p>
        <p className="sd-muted">{strict ? 'Ei poikkeuksia: ylläpitäjäkin kirjautuu vain omalla tavallaan.' : 'Ylläpitäjillä, jotka kirjautuvat yritystilillä, on lisäksi varapääsyavain.'} Vaihto yritystiliin poistaa pääsyavaimet. Pääsyavaimille ei ole asetusta.</p>
      </div>
      <div className="sd-next" data-testid="guide-hint" role="status">
        <p className="sd-guide-kicker">Seuraava askel</p>
        <p>{hint(s, strict)}</p>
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
  const strict = direction === 1;
  const [theme, setTheme] = useState(reviewTheme);
  const [s, setS] = useState<S>(() => fresh());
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
  useEffect(() => { setNote(''); }, [s.scene, s.sub]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 4000); return () => clearTimeout(id); }, [note]);
  const set = (fn: (s: S) => Partial<S>) => setS((p) => {
    const next = {...p, ...fn(p)};
    if (next.scene !== p.scene) next.ran = false;
    const n = STEP[next.scene];
    return next.seen.includes(n) ? next : {...next, seen: [...next.seen, n]};
  });
  // Eero's and Sanna's own Settings are not an administrator's.
  apiAdmin = !((s.scene === 'people' && s.sub === 'own') || (s.scene === 'switch' && (s.sub === 'settings' || s.sub === 'done')));
  const restart = () => { setS(fresh()); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, strict, set, toast: setNote}}>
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
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
