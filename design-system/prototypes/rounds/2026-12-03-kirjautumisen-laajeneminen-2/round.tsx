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
  APPLY_CMD, callback, checkName, COMPANY, DOMAIN, EERO, FIX_DAY, HOST, INVITE_LINK, INVITE_UNTIL, LEFT_DAY, LISTED, MIKKO, OUTSIDER, OWNER,
  PK, type Pk, PROMPT, PROV, type Prov, PROVS, RULE, type Rule, ruleEntry, SANNA, SITE, siteGateway, SSH_USER,
} from './text';
import './round.css';

export const title = 'Kirjautumisen laajeneminen 2: pääsyavaimet yritystilin rinnalla';
export const check = {
  ready: '[data-testid="guide"]',
  clicks: [
    ['[data-testid="invite-open"]', '[data-testid="invite-create"]', '[data-testid="invite-open-eero"]', '[data-testid="land-create"]', '[data-testid="os-confirm"]', '[data-testid="to-owner-list"]', '[data-testid="guide-step-2"]', '[data-testid="term-apply"]', '[data-testid="term-to-settings"]', '[data-testid="state-try"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="link-new"]', '[data-testid="name-suggest-0"]', '[data-testid="land-create"]', '[data-testid="guide-step-3"]', '[data-testid="rule-chip-listed"]', '[data-testid="listed-add"]', '[data-testid="guide-refused"]', '[data-testid="guide-step-4"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="os-confirm"]', '[data-testid="guide-reverse"]', '[data-testid="guide-step-5"]', '[data-testid="guide-pk-settings"]', '[data-testid="term-pk"]', '[data-testid="guide-pk-leaver"]', '[data-testid="signin-passkey-everyone"]', '[data-testid="os-confirm"]', '[data-testid="guide-pk-remove"]', '[data-testid="person-menu-m"]', '[data-testid="remove-confirm"]', '[data-testid="guide-step-6"]', '[data-testid="signin-passkey-everyone"]', '[data-testid="os-confirm"]', '[data-testid="guide-owner"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]', '[data-testid="guide-step-7"]'],
    ['[data-testid="guide-step-2"]', '[data-testid="prov-chip-google"]', '[data-testid="term-apply"]', '[data-testid="term-to-settings"]', '[data-testid="state-try"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-new"]', '[data-testid="name-suggest-1"]', '[data-testid="land-create"]', '[data-testid="land-passkey"]', '[data-testid="os-confirm"]', '[data-testid="guide-step-4"]', '[data-testid="signin-company"]', '[data-testid="idp-continue"]', '[data-testid="link-existing"]', '[data-testid="os-confirm"]', '[data-testid="guide-reverse"]', '[data-testid="guide-step-5"]', '[data-testid="pk-administrators"]', '[data-testid="guide-pk-leaver"]', '[data-testid="guide-pk-remove"]', '[data-testid="pk-everyone"]', '[data-testid="guide-step-6"]', '[data-testid="guide-owner"]', '[data-testid="signin-passkey"]', '[data-testid="os-confirm"]', '[data-testid="term-fix"]', '[data-testid="guide-step-7"]'],
  ],
};

// proto-sign-in-growth, round 2. Round 1 settled direction C (invites and
// individually allowed people in Settings; the company sign-in source and
// its company-wide rule in site.json, root's). This round adds the one open
// choice: whether ordinary people may sign in with a passkey beside the
// company sign-in, as root's `gateway.passkeys: "administrators" | "everyone"`
// in site.json. Administrators always keep theirs, and so does an invited
// person who has no company account. The picker's axis is that setting's
// default; the guide switches the setting itself, and the scenes where the
// two values differ (sign-in page, a person who left the company, the
// company service down) show both side by side.
//   A · Oletus: vain ylläpitäjät   recommended
//   B · Oletus: kaikki
// Also new: the first company sign-in goes through the same landing sequence
// as the invite and the owner's setup (account name with the same collision
// handling, display name), with "Onko sinulla jo tili?" as its first step.
// Shared: the simulated terminal, browser windows and OS passkey dialog, the
// provider's own sign-in page, production OnboardingFrame classes, Button,
// TextField, InlineNotice, the ServerSection parts, AppShell, WorkspaceRail,
// AccountShelf and AccountSettings with the round's cards portalled in.

setPersonalLanguage('fi');
const noop = () => {};
const NAMES = ['A · Oletus: vain ylläpitäjät', 'B · Oletus: kaikki'];
const DEFAULTS: Pk[] = ['administrators', 'everyone'];
const LINES = [
  'A · Oletus: vain ylläpitäjät (suositus): yrityksen kirjautumisen rinnalla vain ylläpitäjät (ja kutsutut ilman yritystiliä) kirjautuvat pääsyavaimella; muut aina yritystilillä. Pääkäyttäjä voi sallia pääsyavaimet kaikille: gateway.passkeys: "everyone".',
  'B · Oletus: kaikki: jokainen voi lisätä pääsyavaimen yritystilin rinnalle. Pääkäyttäjä voi rajata ne ylläpitäjille: gateway.passkeys: "administrators".',
];
const RECOMMEND = 'Suositus: A. Kun yritys sulkee lähtijän tilin, pääsy Habitatiin päättyy samalla, eikä se jää kenenkään muistin varaan. Ylläpitäjät pääsevät aina sisään korjaamaan vian. Hinta: kun yrityksen palvelu ei vastaa, tavalliset käyttäjät odottavat. Vasemmalta voi vaihtaa asetusta kummassakin suunnassa.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type Scene = 'invite' | 'source' | 'admission' | 'link' | 'passkeys' | 'fallback' | 'github';
type Os = {dev: string; title: string; line: string; then: Partial<S>} | null;
type S = {
  scene: Scene;
  sub: string;
  prov: Prov;
  rule: Rule;
  pk: Pk;
  ran: boolean;
  invited: boolean;
  inviteOpen: boolean;
  inviteAdmin: boolean;
  eeroJoined: boolean;
  eeroAccount: string;
  eeroDisplay: string;
  sourceOn: boolean;
  sannaIn: boolean;
  sannaAccount: string;
  sannaDisplay: string;
  sannaPasskey: boolean;
  noKey: boolean;
  listed: string[];
  linked: boolean;
  confirmRemove: boolean;
  removed: boolean;
  panes: string[];
  fixed: boolean;
  fixRan: boolean;
  os: Os;
  seen: number[];
};
const fresh = (pk: Pk): S => ({
  scene: 'invite', sub: 'owner', prov: 'entra', rule: 'group', pk, ran: false, invited: false, inviteOpen: false, inviteAdmin: false,
  eeroJoined: false, eeroAccount: EERO.account, eeroDisplay: EERO.display, sourceOn: false, sannaIn: false, sannaAccount: SANNA.suggest,
  sannaDisplay: SANNA.display, sannaPasskey: false, noKey: false, listed: [], linked: false, confirmRemove: false, removed: false,
  panes: [], fixed: false, fixRan: false, os: null, seen: [1],
});
const STEP: Record<Scene, number> = {invite: 1, source: 2, admission: 3, link: 4, passkeys: 5, fallback: 6, github: 7};
/** Google's sign-in carries no groups, so its group rule falls back to the domain. */
const effRule = (s: S): Rule => (s.rule === 'group' && !PROV[s.prov].group ? 'all' : s.rule);
const broken = (s: S) => s.scene === 'fallback' && !s.fixed;
const other = (pk: Pk): Pk => (pk === 'everyone' ? 'administrators' : 'everyone');

type Ctx = {s: S; dir: number; dflt: Pk; set: (fn: (s: S) => Partial<S>) => void; toast: (t: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);

const DEV: Record<string, {label: string; icon: 'laptop' | 'devices'; os: 'mac' | 'win'}> = {
  mac: {label: 'Ainon MacBook Air', icon: 'laptop', os: 'mac'},
  eero: {label: 'Eeron kannettava (Windows)', icon: 'laptop', os: 'win'},
  sanna: {label: 'Sannan työkone (Windows)', icon: 'devices', os: 'win'},
  mikko: {label: 'Mikon oma kone (Windows)', icon: 'laptop', os: 'win'},
  other: {label: 'Tuomaksen kone', icon: 'devices', os: 'win'},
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

/** Both values of gateway.passkeys side by side: the direction's default first. */
function Pair({render, caption}: {render: (pk: Pk) => ReactNode; caption: (pk: Pk) => ReactNode}) {
  const {s, dflt} = use();
  return (
    <div className="sd-pair" data-testid="pair">
      {[dflt, other(dflt)].map((pk) => (
        <section key={pk} className="sd-pane" data-testid={`pane-${pk}`} data-current={pk === s.pk ? 'true' : undefined}>
          <header className="sd-pane-head">
            <code>gateway.passkeys: "{pk}"</code>
            <span>{PK[pk].chip}{pk === dflt ? ' · oletus' : ''}{pk === s.pk ? ' · tämän palvelimen asetus' : ''}</span>
          </header>
          {render(pk)}
          <p className="sd-pane-cap">{caption(pk)}</p>
        </section>
      ))}
    </div>
  );
}

// ---------- The landing sequence: invite, owner setup, first company sign-in ----------

type Who = 'eero' | 'sanna';
const INVITE_ROUTE = ['Tili', 'Pääsyavain'];
const companyRoute = (pk: Pk) => (pk === 'everyone' ? ['Onko sinulla jo tili?', 'Tili', 'Pääsyavain'] : ['Onko sinulla jo tili?', 'Tili']);

/** Account name (same check and free alternatives as the owner's setup), then display name. */
function AccountFields({who}: {who: Who}) {
  const {s, set} = use();
  const account = who === 'eero' ? s.eeroAccount : s.sannaAccount;
  const display = who === 'eero' ? s.eeroDisplay : s.sannaDisplay;
  const c = checkName(account);
  const setAccount = (v: string) => set(() => (who === 'eero' ? {eeroAccount: v.trim()} : {sannaAccount: v.trim()}));
  const from = who === 'eero' ? `Ehdotus tuli nimestä, jonka ${OWNER.display} kirjoitti kutsuun.` : 'Ehdotus tuli sähköpostiosoitteestasi.';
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
      <TextField data-testid="land-display" label="Nimesi" value={display}
        onChange={(v) => set(() => (who === 'eero' ? {eeroDisplay: v} : {sannaDisplay: v}))}
        hint={who === 'eero' ? `${OWNER.display} kirjoitti nimen kutsuun. Näkyy muille Habitatissa.` : 'Yrityksen palvelu kertoi nimesi. Näkyy muille Habitatissa.'} />
    </div>
  );
}

function InviteLanding() {
  const {s, set} = use();
  const c = checkName(s.eeroAccount);
  return (
    <PageFrame route={INVITE_ROUTE} at={0}>
      <header className="sd-head">
        <p className="eyebrow">Kutsu</p>
        <h1>{OWNER.display} kutsui sinut palvelimelle</h1>
      </header>
      <p>Saat oman tilin palvelimelle <code>{HOST}</code>. Agentit ajetaan sinun omana Linux-käyttäjänäsi, eikä muilla ole pääsyä tiedostoihisi. Salasanaa ei tule: kirjaudut pääsyavaimella, joka pysyy laitteessasi.</p>
      <AccountFields who="eero" />
      <Button data-testid="land-create" size="page" label="Luo pääsyavain"
        availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set(() => ({os: {dev: 'eero', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.eeroAccount}`, then: {sub: 'joined', eeroJoined: true, invited: true}}}))} />
      <p className="sd-muted">Kutsu toimii kerran, {INVITE_UNTIL} asti, ja kuluu vasta, kun pääsyavain on luotu. Se on avain tähän tiliin, joten sitä ei jaeta eteenpäin.</p>
    </PageFrame>
  );
}

/** First step of the first company sign-in: link to an existing account or make a new one. */
function LinkAsk({who}: {who: Who}) {
  const {s, set} = use();
  const email = who === 'eero' ? EERO.email : SANNA.email;
  const dev = who;
  const confirm = () => {
    if (who === 'sanna') return set(() => ({noKey: true}));
    set(() => ({os: {dev, title: 'Vahvista olemassa oleva tili sivustolla', line: s.eeroAccount, then: {sub: 'done', linked: true}}}));
  };
  return (
    <PageFrame route={companyRoute(s.pk)} at={0}>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen yritystilillä</p><h1>Onko sinulla jo tili tällä palvelimella?</h1></header>
      <p>Kirjauduit {COMPANY}n tilillä {email}. Tällä yritystilillä ei ole vielä tiliä palvelimella {HOST}.</p>
      {s.noKey ? <InlineNotice tone="warning" data-testid="no-key" title="Tältä laitteelta ei löytynyt pääsyavainta tälle palvelimelle"
        description="Jos tilisi on toisella laitteella, valitse selaimen ikkunassa puhelin tai toinen laite. Jos sinulla ei ole tiliä täällä, valitse Olen uusi täällä." /> : null}
      <div className="sd-backup-opts">
        <button type="button" className="sd-opt" data-testid="link-existing" onClick={confirm}>
          <Icon name="link" /><span><b>Minulla on jo tili: liitä tämä siihen</b><small>Vahvistat vanhan tilisi sen pääsyavaimella. Näin kukaan ei voi liittää yritystiliä toisen ihmisen tiliin.{s.pk === 'administrators' ? ' Liittämisen jälkeen kirjaudut yritystilillä; pääsyavain kirjaa sisään vain ylläpitäjät.' : ''}</small></span>
        </button>
        <button type="button" className="sd-opt" data-testid="link-new" onClick={() => set(() => ({sub: 'account', noKey: false}))}>
          <Icon name="user" /><span><b>Olen uusi täällä</b><small>Valitset seuraavaksi tilin nimen, kuten kutsutut ja omistaja.</small></span>
        </button>
      </div>
      <p className="sd-muted">Habitat ei koskaan yhdistä tilejä sähköpostiosoitteen perusteella itse: sen voi väärentää joissakin palveluissa. Liitos tehdään vain, kun todistat omistavasi molemmat.</p>
    </PageFrame>
  );
}

function CompanyAccount() {
  const {s, set} = use();
  const c = checkName(s.sannaAccount);
  const r = effRule(s);
  const why = r === 'group' ? `kuulut ryhmään ${PROV[s.prov].group}` : r === 'all' ? `tilisi on ${DOMAIN}-verkkotunnuksessa` : 'ylläpitäjä on sallinut sinut';
  return (
    <PageFrame route={companyRoute(s.pk)} at={1}>
      <header className="sd-head"><p className="eyebrow">Ensimmäinen kirjautuminen yritystilillä</p><h1>Tervetuloa, {SANNA.display}</h1></header>
      <p>Pääset sisään, koska {why}. Habitat luo sinulle oman Linux-tilin, ja agentit ajetaan sen oikeuksin.</p>
      <AccountFields who="sanna" />
      <Button data-testid="land-create" size="page" label="Luo tili" availability={c.state === 'ok' ? undefined : {state: 'unsupported', reason: 'Valitse ensin vapaa tilin nimi.'}}
        onPress={() => set((q) => (q.pk === 'everyone' ? {sub: 'passkey', sannaIn: true} : {sub: 'home', sannaIn: true}))} />
      <p className="sd-muted">Kirjaudut jatkossa samalla yritystilillä. Palvelin tunnistaa sinut yrityksen palvelun pysyvästä tunnisteesta (<code>{SANNA.id}</code>), ei sähköpostista.</p>
    </PageFrame>
  );
}

/** Under "everyone" only: the sequence's last step offers a passkey, skippable. */
function CompanyPasskey() {
  const {s, set} = use();
  return (
    <PageFrame route={companyRoute('everyone')} at={2}>
      <header className="sd-head"><p className="eyebrow">Valinnainen</p><h1>Lisätäänkö pääsyavain?</h1></header>
      <p>Pääsyavaimella kirjaudut tällä koneella ilman yrityksen kirjautumissivua, myös silloin, kun yrityksen palvelu ei vastaa. Tilisi <code>{s.sannaAccount}</code> on jo valmis; voit lisätä avaimen myöhemmin Asetuksista.</p>
      <div className="sd-actions">
        <Button data-testid="land-passkey" size="page" label="Lisää pääsyavain"
          onPress={() => set(() => ({os: {dev: 'sanna', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.sannaAccount}`, then: {sub: 'home', sannaPasskey: true}}}))} />
        <Button data-testid="land-skip" size="page" variant="secondary" label="Ei nyt" onPress={() => set(() => ({sub: 'home'}))} />
      </div>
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

function Home({who, line, next}: {who: string; line: ReactNode; next?: ReactNode}) {
  return (
    <div className="sd-home" data-testid={`${who}-home`}>
      <h2>Tervetuloa, {who === 'eero' ? 'Eero' : who === 'sanna' ? 'Sanna' : 'Mikko'}</h2>
      <p>{line}</p>
      <div className="sd-empty">
        <p>Sinulla ei ole vielä työtiloja. Työtila on kansio, jossa agentti tekee työtä.</p>
        {next ? <div className="sd-actions">{next}</div> : null}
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

function PasskeyRow() {
  const {s, dflt} = use();
  const gh = s.scene === 'github';
  if (!s.sourceOn && !gh) {
    return (
      <SectionRow label="Pääsyavaimet" testId="source-passkeys" description="Ainoa kirjautumistapa. Omistaja ja kutsutut kirjautuvat niillä. Kun yrityksen kirjautuminen lisätään, pääkäyttäjä päättää, saavatko muutkin käyttää niitä sen rinnalla.">
        <span className="sd-state sd-ok-state"><Icon name="check" /> Käytössä</span>
      </SectionRow>
    );
  }
  return (
    <div className="s-row sd-source" data-testid="source-passkeys">
      <div className="s-lbl">
        <strong>Pääsyavaimet: {PK[s.pk].short}</strong>
        <span className="s-desc">{gh && s.pk === 'administrators'
          ? 'Ylläpitäjät voivat lisätä pääsyavaimen ja pääsevät sillä sisään, vaikka GitHub ei vastaisi. Muut kirjautuvat GitHubilla, kuten ennen.'
          : gh ? 'Kuka tahansa voi lisätä pääsyavaimen GitHubin rinnalle. Se toimii myös sen jälkeen, kun henkilö on poistettu GitHub-organisaatiosta, kunnes poistat hänet täältä.'
            : `${PK[s.pk].line}${s.pk === 'administrators' ? ' Kutsutut, joilla ei ole yritystiliä, kirjautuvat pääsyavaimella kuten ennenkin.' : ''}`}</span>
        <span className="sd-state" data-testid="pk-current"><code>gateway.passkeys: "{s.pk}"</code>{s.pk === dflt ? ' · oletus, ei kirjoitettu tiedostoon' : ` · asetettu tiedostossa ${SITE}`}</span>
        <span className="s-desc" data-testid="pk-change">Muuttaminen pääkäyttäjänä: kirjoita <code>{SITE}</code>-tiedoston <code>gateway</code>-osaan <code>"passkeys": "{other(s.pk)}"</code> ja aja <code>{APPLY_CMD}</code>.</span>
      </div>
      <div className="s-val"><span className="sd-state sd-ok-state"><Icon name="check" /> Käytössä</span></div>
    </div>
  );
}

function SourceRow() {
  const {s} = use();
  const p = PROV[s.prov];
  if (s.scene === 'github') {
    return (
      <SectionRow label="GitHub" testId="source-github" description={<>Kirjautuminen GitHub-tunnuksella, kuten ennen. Asetettu palvelimen asetustiedostossa (<code>gateway.sign_in: "github"</code>).</>}>
        <span className="sd-state sd-ok-state"><Icon name="check" /> Toimii</span>
      </SectionRow>
    );
  }
  if (!s.sourceOn) {
    return (
      <SectionRow label="Yrityksen kirjautuminen" testId="source-off"
        description={<>Ei käytössä. Lisätään palvelimen asetustiedostoon (<code>{SITE}</code>), minkä jälkeen pääkäyttäjä ajaa <code>{APPLY_CMD}</code>. Esimerkiksi Microsoft Entra ID, Google Workspace, Keycloak tai GitHub.</>} />
    );
  }
  const bad = broken(s);
  return (
    <div className="s-row sd-source" data-testid="source-on">
      <div className="s-lbl">
        <strong>{p.name}</strong>
        <span className="s-desc">Painike kirjautumissivulla: “{p.button}”. Asetettu palvelimen asetustiedostossa.</span>
        <span className="s-desc"><code>{p.issuer}</code></span>
        {bad ? (
          <span className="sd-state sd-bad-state" data-testid="source-broken"><Icon name="warning" /> Ei toimi: {p.name} hylkää sovelluksen salaisuuden, joka vanheni 1.3.2027. Kukaan ei pääse sisään yritystilillä. {s.pk === 'everyone' ? 'Pääsyavaimet toimivat.' : 'Ylläpitäjien ja kutsuttujen pääsyavaimet toimivat.'}</span>
        ) : (
          <span className="sd-state sd-ok-state" data-testid="source-ok"><Icon name="check" /> Toimii · tarkistettu {s.scene === 'fallback' ? `${FIX_DAY} 9.32` : '3.12.2026 14.52'}</span>
        )}
        <span className="s-desc">Muuttaminen: muokkaa <code>{SITE}</code> ja aja <code>{APPLY_CMD}</code>. Salaisuus on tiedostossa <code>/etc/open-habitat/secrets/oidc</code>.</span>
      </div>
    </div>
  );
}

function AdmissionCard() {
  const {s, set} = use();
  const p = PROV[s.prov];
  const rule = effRule(s);
  return (
    <SectionCard testId="admission-card">
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sääntö: {RULE[rule].name}{rule === 'group' ? ` (${p.group})` : ''}</strong>
          <span className="s-desc">{RULE[rule].text} Asetettu palvelimen asetustiedostossa yhdessä kirjautumistavan kanssa.</span>
        </div>
      </div>
      <div className="s-row sd-rule-row">
        <div className="s-lbl">
          <strong>Sallitut henkilöt</strong>
          <span className="s-desc">{rule === 'listed' ? 'Vain nämä pääsevät sisään yritystilillä.' : 'Lisäksi nämä, vaikka sääntö ei koskisi heitä.'} Sähköposti sidotaan henkilön pysyvään tunnisteeseen ensimmäisellä kirjautumisella, minkä jälkeen osoitteen muutos ei vaikuta.</span>
          {s.listed.map((e) => <span key={e} className="sd-listed" data-testid="listed-row"><code>{e}</code> · odottaa ensimmäistä kirjautumista</span>)}
        </div>
        <div className="s-val">
          <Button data-testid="listed-add" size="row" variant="secondary" label={s.listed.includes(LISTED) ? 'Sallittu' : `Salli ${LISTED}`}
            onPress={() => set((q) => ({listed: q.listed.includes(LISTED) ? q.listed : [...q.listed, LISTED]}))} />
        </div>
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
  const {s, set, toast} = use();
  return (
    <SectionCard testId="invite-card">
      <SectionRow label="Kutsu henkilö" description={s.sourceOn ? `Henkilölle, jolla ei ole ${COMPANY}n tiliä. Hän kirjautuu pääsyavaimella${s.pk === 'administrators' ? ', vaikka pääsyavaimet ovat muuten vain ylläpitäjille' : ''}. Yrityksen ihmiset eivät tarvitse kutsua.` : 'Saat kertakäyttölinkin, jonka lähetät henkilölle. Hän valitsee tilin nimen ja luo pääsyavaimen omalla laitteellaan.'}>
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

type Person = {key: string; name: string; you?: boolean; account: string; id: string; how: string; role: string; seen: string; pending?: boolean; flag?: string};
function people(s: S): Person[] {
  const ev = s.pk === 'everyone';
  if (s.scene === 'github') return [
    {key: 'a', name: OWNER.display, you: true, account: 'ainov', id: 'github:583214', how: 'GitHub + pääsyavain', role: 'Ylläpitäjä', seen: 'tänään'},
    {key: 'v', name: 'Ville Rantanen', account: 'villerantanen', id: 'github:9120447', how: 'GitHub', role: 'Käyttäjä', seen: 'eilen'},
    {key: 'l', name: 'Laura Niemi', account: 'lniemi', id: 'github:40718823', how: ev ? 'GitHub + pääsyavain' : 'GitHub', role: 'Käyttäjä', seen: '1.12.'},
  ];
  const prov = `Yritystili (${PROV[s.prov].short})`;
  const out: Person[] = [{key: 'a', name: OWNER.display, you: true, account: OWNER.account, id: OWNER.id, how: 'Pääsyavain', role: 'Omistaja', seen: 'tänään'}];
  if (s.eeroJoined) {
    const how = s.linked ? (ev || s.inviteAdmin ? `Pääsyavain + yritystili (${PROV[s.prov].short})` : prov) : 'Pääsyavain (kutsuttu)';
    out.push({key: 'e', name: s.eeroDisplay, account: s.eeroAccount, id: EERO.id, how, role: s.inviteAdmin ? 'Ylläpitäjä' : 'Käyttäjä', seen: s.sub === 'list' ? 'juuri nyt' : 'tänään'});
  } else if (s.invited) out.push({key: 'e', name: EERO.display, account: '–', id: 'kutsu', how: 'Kutsulinkki', role: s.inviteAdmin ? 'Ylläpitäjä' : 'Käyttäjä', seen: 'Kutsuttu · odottaa', pending: true});
  if (s.sannaIn) out.push({key: 's', name: s.sannaDisplay, account: s.sannaAccount, id: SANNA.id, how: s.sannaPasskey && ev ? `${prov} + pääsyavain` : prov, role: 'Käyttäjä', seen: 'tänään'});
  if ((s.scene === 'passkeys' || s.scene === 'fallback') && !s.removed) {
    out.push(ev
      ? {key: 'm', name: MIKKO.display, account: MIKKO.account, id: MIKKO.id, how: `${prov} + pääsyavain`, role: 'Käyttäjä', seen: 'tänään pääsyavaimella',
        flag: `Yritystilillä viimeksi ${LEFT_DAY}. Sen jälkeen vain pääsyavaimella.`}
      : {key: 'm', name: MIKKO.display, account: MIKKO.account, id: MIKKO.id, how: prov, role: 'Käyttäjä', seen: `viimeksi ${LEFT_DAY}`});
  }
  for (const e of s.listed) out.push({key: e, name: 'Pekka Aho', account: '–', id: `oidc:yritys:email:${e}`, how: prov, role: 'Käyttäjä', seen: 'Sallittu · ei vielä kirjautunut', pending: true});
  return out;
}

function PeopleCard() {
  const {s, set, toast} = use();
  const list = people(s);
  const flagged = list.filter((p) => p.flag);
  return (
    <>
      {flagged.length ? <InlineNotice tone="warning" data-testid="passkey-only" title="Kirjautuu vain pääsyavaimella"
        description={`${flagged.map((p) => p.name).join(', ')} ei ole kirjautunut yritystilillä ${LEFT_DAY} jälkeen, mutta pääsyavain toimii yhä. Habitat ei tiedä, onko ${COMPANY} sulkenut tilin. Jos henkilö on lähtenyt, poista hänen pääsynsä.`} /> : null}
      <PeopleList testId="people" actions columns={['Nimi', 'Kirjautuu']}>
        {list.map((p) => (
          <PeopleRow key={p.key} testId={`person-${p.key}`} name={<>{p.name}{p.you ? <span className="sd-badge">Sinä</span> : null}</>}
            detail={<small className="sd-who">{p.role} · {p.seen}<br /><code>{p.account}</code>{' · '}<code>{p.id}</code>{p.flag ? <><br /><span className="sd-flag"><Icon name="warning" /> {p.flag}</span></> : null}</small>}
            cells={[<b key="h" className="sd-how">{p.how}</b>]}
            end={p.you ? null : <ControlButton size="row" variant="quiet" data-testid={`person-menu-${p.key}`} aria-label={`Henkilön ${p.name} toiminnot`}
              onPress={() => (p.key === 'm' ? set(() => ({confirmRemove: true})) : toast(p.pending ? 'Peru kutsu tai sallinta (ei tässä demossa).' : 'Poista pääsy, tee ylläpitäjäksi (kuten nyt).'))}><Icon name="more" /></ControlButton>} />
        ))}
      </PeopleList>
      {s.confirmRemove && !s.removed ? (
        <Surface pad="none" divided className="s-card" data-testid="remove-box">
          <div className="s-row sd-block"><div className="sd-form">
            <p><b>Poistetaanko henkilön {MIKKO.display} pääsy?</b> Hänen pääsyavaimensa ja yritystilinsä eivät enää kirjaa sisään, ja avoimet istunnot päättyvät heti. Linux-tili <code>{MIKKO.account}</code> ja kotihakemisto jäävät, kunnes pääkäyttäjä poistaa ne.</p>
            <div className="sd-actions">
              <Button data-testid="remove-confirm" size="row" variant="danger" label="Poista pääsy" onPress={() => set(() => ({removed: true, confirmRemove: false}))} />
              <Button data-testid="remove-cancel" size="row" variant="secondary" label="Peruuta" onPress={() => set(() => ({confirmRemove: false}))} />
            </div>
          </div></div>
        </Surface>
      ) : null}
      {s.removed ? <InlineNotice tone="success" data-testid="removed" title={`${MIKKO.display} poistettu`} description="Pääsyavaimet poistettu ja istunnot päätetty. Linux-tilin poisto: sudo open-habitat host plan näyttää sen." /> : null}
    </>
  );
}

/** How the admission list reads after this round's choices. */
function MappingBox() {
  const {s} = use();
  const entry = ruleEntry(s.prov, effRule(s));
  const rows: [string, string, string][] = [
    [OWNER.id, `${OWNER.display}, omistaja (asennuksen kertakäyttölinkki)`, 'Pääkäyttäjän linkki'],
    [EERO.id, `${s.eeroDisplay} (kutsulinkki)`, 'Asetuksista'],
  ];
  if (entry) rows.push([entry, `Sääntö: ${RULE[effRule(s)].name}${effRule(s) === 'group' ? ` ${PROV[s.prov].group}` : ''}`, 'Asetustiedostosta']);
  for (const e of s.listed) rows.push([`oidc:yritys:email:${e}`, 'Pekka Aho, odottaa; sidotaan ensimmäisellä kirjautumisella muotoon oidc:<tunniste>', 'Asetuksista']);
  return (
    <Surface pad="none" divided className="s-card sd-map" data-testid="mapping">
      <div className="s-row"><div className="s-lbl"><strong>Pääsylista</strong>
        <span className="s-desc">Sama lista kuin nyt (palvelimen pääsylista, identities.admission). Yrityksen sääntö on siinä yksi rivi, kutsuttu tai sallittu henkilö yksi rivi. {s.sannaDisplay} ei ole listalla nimeltä: hän pääsi sisään säännön kautta.</span></div></div>
      {rows.map(([id, what, from]) => (
        <div className="s-row sd-map-row" key={id}><code>{id}</code><span>{what}</span><span className="sd-muted">{from}</span></div>
      ))}
    </Surface>
  );
}

function OwnerAccess({focus}: {focus: string}) {
  const {s, set} = use();
  useLayoutEffect(() => { reveal(document.querySelector<HTMLElement>(`[data-testid="${focus}"]`)); }, [focus, s.sourceOn, s.pk, s.confirmRemove]);
  const gh = s.scene === 'github';
  return (
    <ServerSection testId="owner-access">
      <SectionLead>Ketkä pääsevät palvelimelle ja miten he kirjautuvat. Jokainen saa oman Linux-tilin.</SectionLead>
      {gh ? <InlineNotice tone="info" data-testid="github-same" title="Päivitys ei muuttanut GitHub-kirjautumista"
        description={`GitHub on yksi kirjautumistavoista. Ihmiset, heidän tunnisteensa (github:…), jaetut keskustelut, moninpelin jäsenyydet ja GitHub-tiimien pääsy pysyvät ennallaan. Uutta on pääsyavain: ${s.pk === 'everyone' ? 'kuka tahansa voi lisätä sen' : 'ylläpitäjät voivat lisätä sen varatieksi'}.`} /> : null}
      <SectionSubhead>Kirjautumistavat</SectionSubhead>
      <SectionCard testId="sources-card">
        <PasskeyRow />
        <SourceRow />
        {s.sourceOn && !gh ? <p className="s-desc sd-note">Palvelimella on yksi yrityksen kirjautuminen kerrallaan. Pääsyavaimet ovat sen lisäksi.</p> : null}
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
    </ServerSection>
  );
}

// ---------- Terminal: the site file ----------

function SourceTerm() {
  const {s, dflt, set} = use();
  const p = PROV[s.prov];
  return (
    <>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      <p className="sd-dim"># lisätty (korostettu):</p>
      <SitePre lines={siteGateway(s.prov, s.pk, dflt, effRule(s))} mark={(l) => /sign_in|oauth_|oidc|label|issuer|client_id|secret_file|passkeys|"admission"|^ {4}\}/.test(l)} />
      <p className="sd-dim"># "passkeys" puuttuu, joten oletus: "{dflt}" ({PK[dflt].short}). Toinen arvo: "{other(dflt)}".</p>
      <Run cmd={APPLY_CMD} ran={s.ran} testId="term-apply" onRun={() => set(() => ({ran: true, sourceOn: true}))} />
      {s.ran ? (
        <>
          <p><span className="sd-ok">✓</span> {p.name} vastaa: {p.idp}</p>
          <p><span className="sd-ok">✓</span> {s.prov === 'github' ? 'Tunnus ja salaisuus kelpaavat' : 'Palvelun asetukset löytyivät, ja osoite täsmää'}</p>
          <p><span className="sd-ok">✓</span> Salaisuus luettu tiedostosta</p>
          <p><span className="sd-ok">✓</span> Kirjautumissivulla painike: {p.button}</p>
          <p><span className="sd-ok">✓</span> Pääsyavaimet: {PK[s.pk].short} (gateway.passkeys: "{s.pk}")</p>
          <p>&nbsp;</p>
          <p>Lisää yrityksen palveluun paluuosoite:</p>
          <p className="sd-indent sd-cmd">{callback(s.prov)}</p>
          <p className="sd-sim"><button type="button" data-testid="term-to-settings" onClick={() => set(() => ({sub: 'state'}))}>Avaa Asetukset selaimessa</button></p>
        </>
      ) : null}
    </>
  );
}

function AdmissionTerm() {
  const {s, dflt} = use();
  return (
    <>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      <SitePre lines={siteGateway(s.prov, s.pk, dflt, effRule(s)).slice(-5)} mark={(l) => l.includes('"admission"')} />
      <p className="sd-dim"># Tässä vain sääntö. Yksittäiset henkilöt sallitaan Asetuksissa.</p>
      <p className="sd-dim"># Vaihtoehdot: oidc:yritys:domain:{DOMAIN} · oidc:yritys:group:… · tyhjä = vain sallitut</p>
      <p><span className="sd-prompt">{PROMPT}</span> {APPLY_CMD}</p>
      <p><span className="sd-ok">✓</span> Pääsylista päivitetty</p>
      <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
    </>
  );
}

/** Changing gateway.passkeys: root edits one line and applies. */
function PkTerm() {
  const {s, dflt, set} = use();
  const done = s.ran;
  const target = done ? s.pk : other(s.pk);
  const lines = siteGateway(s.prov, target, dflt, effRule(s)).slice(0, 4);
  return (
    <>
      <p className="sd-dim"># Asetus vaihdetaan pääkäyttäjänä, kuten kirjautumistapa.</p>
      <p><span className="sd-prompt">{PROMPT}</span> sudo nano {SITE}</p>
      {target === dflt
        ? <><p className="sd-dim"># poistettu rivi "passkeys": "{other(dflt)}" → oletus "{dflt}"</p><SitePre lines={lines} /></>
        : <SitePre lines={lines} mark={(l) => l.includes('passkeys')} />}
      <Run cmd={APPLY_CMD} ran={done} testId="term-pk" onRun={() => set(() => ({ran: true, pk: target}))} />
      {done ? (
        <>
          <p><span className="sd-ok">✓</span> Pääsyavaimet: {PK[target].short} (gateway.passkeys: "{target}")</p>
          {target === 'administrators'
            ? <p>3 henkilön pääsyavaimet eivät enää kirjaa sisään: {SANNA.display}, {MIKKO.display}, {EERO.display}. He kirjautuvat yritystilillä. Avaimia ei poistettu; ne toimivat taas, jos asetus palautetaan. Pääsyavaimella avatut istunnot päättyivät.</p>
            : <p>Kaikki voivat nyt lisätä pääsyavaimen Asetukset › Tili › Kirjautuminen.</p>}
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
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
          <p><span className="sd-ok">✓</span> {PROV[s.prov].name} vastaa: {PROV[s.prov].idp}</p>
          <p><span className="sd-ok">✓</span> Salaisuus kelpaa</p>
          <p>Yrityksen kirjautuminen toimii taas.</p>
          <p><span className="sd-prompt">{PROMPT}</span> <span className="sd-caret" aria-hidden="true" /></p>
        </>
      ) : null}
    </>
  );
}

// ---------- Sign-in page, the provider's page ----------

/** The sign-in page as `pk` draws it. Both values are drawn from here, so the pair compares like with like. */
function SignInPage({pk, down = false, company = true, onCompany, onPasskey, testSuffix = ''}: {pk: Pk; down?: boolean; company?: boolean; onCompany?: () => void; onPasskey: () => void; testSuffix?: string}) {
  const {s} = use();
  const p = PROV[s.prov];
  const all = pk === 'everyone' || !company;
  return (
    <PageFrame>
      <section className="ah-login-card sd-login" aria-labelledby={`login-title${testSuffix}`}>
        <header><p className="eyebrow">Open Habitat</p><h1 id={`login-title${testSuffix}`}>Kirjaudu</h1></header>
        <p>Kirjaudu palvelimelle {HOST}.</p>
        {down ? <InlineNotice tone="warning" data-testid={`outage${testSuffix}`} title={`${COMPANY}n kirjautuminen ei toimi juuri nyt`}
          description={all ? 'Palvelun ylläpitäjät näkevät saman ilmoituksen ja korjaavat asian. Jos olet lisännyt itsellesi pääsyavaimen, kirjaudu sillä.'
            : 'Palvelun ylläpitäjät näkevät saman ilmoituksen ja korjaavat asian. Yritystilillä pääset sisään heti, kun palvelu toimii taas; sinun ei tarvitse tehdä mitään.'} /> : null}
        {company ? (
          <Button data-testid={`signin-company${testSuffix}`} size="page" label={p.button}
            availability={down ? {state: 'unsupported', reason: 'Yrityksen kirjautuminen ei vastaa.'} : undefined} onPress={onCompany ?? noop} />
        ) : null}
        {all ? (
          <Button data-testid={`signin-passkey${testSuffix}`} size="page" variant={company && !down ? 'secondary' : 'primary'} label="Kirjaudu pääsyavaimella" onPress={onPasskey} />
        ) : (
          <div className="sd-admin-key">
            <Button data-testid={`signin-passkey${testSuffix}`} size="row" variant="quiet" label="Ylläpitäjän pääsyavain" onPress={onPasskey} />
            <p className="sd-muted">Myös kutsutut, joilla ei ole {COMPANY}n tiliä, kirjautuvat tästä.</p>
          </div>
        )}
        <p className="sd-muted">Uusi täällä ilman yritystiliä? Pyydä ylläpitäjältä kutsu.</p>
      </section>
    </PageFrame>
  );
}

/** The provider's own sign-in page, simulated in a neutral look. */
function IdpPage({email, gh, closed = false, onContinue}: {email: string; gh: string; closed?: boolean; onContinue: () => void}) {
  const {s} = use();
  const p = PROV[s.prov];
  return (
    <div className="sd-idp" data-testid="idp-page">
      <div className="sd-idp-card">
        <p className="sd-os-src">{p.name}n oma sivu · simuloitu</p>
        <p className="sd-idp-org">{s.prov === 'github' ? 'GitHub' : COMPANY}</p>
        <h2>{s.prov === 'github' ? 'Kirjaudu GitHubiin' : 'Kirjaudu sisään'}</h2>
        <p className="sd-idp-field">{s.prov === 'github' ? gh : email}</p>
        {closed ? (
          <p className="sd-idp-err" data-testid="idp-closed">Tiliäsi ei voi käyttää. Se on poistettu käytöstä. Ota yhteys organisaatiosi ylläpitäjään.</p>
        ) : (
          <>
            <p className="sd-idp-field">••••••••••</p>
            <p className="sd-idp-note">{s.prov === 'github' ? 'habitat (Esimerkki Oy) pyytää lukemaan profiilisi.' : 'Sovellus “Open Habitat” saa nimesi ja sähköpostiosoitteesi.'}</p>
            <button type="button" className="sd-os-primary" data-testid="idp-continue" onClick={onContinue}>Kirjaudu</button>
          </>
        )}
      </div>
    </div>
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

function MethodsCard({who}: {who: Who}) {
  const {s, set, toast} = use();
  const p = PROV[s.prov];
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { reveal(head.current); }, []);
  const ev = s.pk === 'everyone';
  const rows: {icon: 'key' | 'shield'; name: string; kind: string; fresh?: boolean; off?: boolean}[] = [];
  if (who === 'eero') {
    const off = s.linked && !ev && !s.inviteAdmin;
    rows.push({icon: 'key', name: 'Eeron kannettava', kind: off ? 'Pääsyavain · ei kirjaa sisään: tällä palvelimella pääsyavaimet ovat yrityksen ihmisille vain ylläpitäjien käytössä' : 'Pääsyavain · Windows Hello · lisätty 3.12.2026', off});
    if (s.linked) rows.push({icon: 'shield', name: `Yritystili · ${EERO.email}`, kind: `${p.name} · liitetty juuri nyt`, fresh: true});
  } else {
    rows.push({icon: 'shield', name: `Yritystili · ${SANNA.email}`, kind: `${p.name} · tilin luonut kirjautuminen`});
    if (s.sannaPasskey && ev) rows.push({icon: 'key', name: 'Sannan työkone', kind: 'Pääsyavain · Windows Hello', fresh: true});
  }
  return (
    <>
      <h3 className="s-h3" ref={head}>Kirjautuminen</h3>
      {who === 'eero' && s.linked ? <InlineNotice tone="success" data-testid="linked" title="Yritystili liitetty"
        description={ev || s.inviteAdmin ? `Voit nyt kirjautua kummalla tahansa: pääsyavaimella tai ${COMPANY}n tilillä. Tili, kotihakemisto ja työtilat ovat samat.`
          : `Kirjaudut jatkossa ${COMPANY}n tilillä. Tili, kotihakemisto ja työtilat ovat samat. Pääsyavain jää listaan, mutta se ei kirjaa sisään, koska tällä palvelimella pääsyavaimet ovat vain ylläpitäjille ja kutsutuille ilman yritystiliä.`} /> : null}
      <Surface pad="none" divided className="s-card" data-testid="methods-card">
        <div className="s-row">
          <div className="s-lbl"><strong>Tavat kirjautua tilille {who === 'eero' ? s.eeroAccount : s.sannaAccount}</strong>
            <span className="s-desc">Kaikki tavat johtavat samaan tiliin.</span></div>
          {who === 'sanna' && ev ? <div className="s-val"><Button data-testid="reverse-add" size="row" variant="secondary" label="Lisää pääsyavain"
            onPress={() => set(() => ({os: {dev: 'sanna', title: 'Luo pääsyavain sivustolle', line: `Tili: ${s.sannaAccount}`, then: {sannaPasskey: true}}}))} /></div> : null}
        </div>
        {rows.map((r) => (
          <div key={r.name} className={`s-row sd-key${r.fresh ? ' sd-fresh' : ''}${r.off ? ' sd-off' : ''}`} data-testid="method-row">
            <span className="sd-key-name"><span className="sd-key-icon" aria-hidden="true"><Icon name={r.icon} /></span><strong>{r.name}</strong></span>
            <span className="sd-key-kind">{r.kind}</span>
            <span className="sd-key-actions"><ControlButton size="row" variant="quiet" aria-label={`Irrota ${r.name}`} isDisabled={rows.length === 1}
              tooltip={rows.length === 1 ? 'Viimeistä tapaa ei voi irrottaa' : undefined} onPress={() => toast('Irrotus vahvistetaan ennen kuin se tehdään (ei tässä demossa).')}><Icon name="trash" /></ControlButton></span>
          </div>
        ))}
        {who === 'sanna' && !ev ? <p className="s-desc sd-last" data-testid="no-passkeys-here">Pääsyavainta ei voi lisätä: tällä palvelimella {COMPANY}n ihmiset kirjautuvat aina yritystilillä, ja pääsyavaimet ovat ylläpitäjien varatie. Asetuksen päättää palvelimen pääkäyttäjä.</p> : null}
        {who === 'sanna' && ev && !s.sannaPasskey ? <p className="s-desc sd-last">Pääsyavaimella kirjaudut tällä koneella ilman yrityksen kirjautumissivua, myös silloin, kun yrityksen palvelu ei vastaa.</p> : null}
      </Surface>
    </>
  );
}

// ---------- The stage ----------

function Stage() {
  const {s, set, toast} = use();
  const solo = (n: ReactNode) => <div className="sd-solo">{n}</div>;
  const split = (a: ReactNode, b: ReactNode) => <div className="sd-split">{a}{b}</div>;
  const admin = (focus: string) => <Browser url={`${HOST}/settings/kayttajat`}><SettingsFrame section="kayttajat" name={OWNER.display}><OwnerAccess focus={focus} /></SettingsFrame></Browser>;
  const eero = (url: string, n: ReactNode) => <Browser dev="eero" url={url}>{n}</Browser>;
  const sanna = (url: string, n: ReactNode) => <Browser dev="sanna" url={url}>{n}</Browser>;
  const done = (k: string) => s.panes.includes(k);
  const mark = (k: string): Partial<S> => ({panes: [...s.panes.filter((x) => x !== k), k]});
  switch (s.scene) {
    case 'invite':
      if (s.sub === 'owner') return solo(admin('invite-card'));
      if (s.sub === 'join') return solo(eero(`${HOST}/join`, <InviteLanding />));
      if (s.sub === 'joined') return solo(eero(`${HOST}/workspaces`, <Shell name={s.eeroDisplay} main={<Home who="eero"
        line={<>Olet palvelimella <code>{HOST}</code>. Linux-tilisi on <code>{s.eeroAccount}</code>, ja agentit ajetaan sen oikeuksin. Kirjaudut pääsyavaimella.</>}
        next={<Button data-testid="to-owner-list" size="row" label="Simuloi: Aino katsoo Asetuksista" onPress={() => set(() => ({sub: 'list'}))} />} />} />));
      return solo(admin('people'));
    case 'source':
      if (s.sub === 'config') return solo(<Terminal><SourceTerm /></Terminal>);
      if (s.sub === 'state') return solo(admin('sources-card'));
      if (s.sub === 'signin') return solo(sanna(`${HOST}/sign-in`, <SignInPage pk={s.pk} onCompany={() => set(() => ({sub: 'idp'}))} onPasskey={() => toast('Sannalla ei ole pääsyavainta. Hän tulee yritystilillä.')} />));
      if (s.sub === 'idp') return solo(sanna(`${PROV[s.prov].idp}/…`, <IdpPage email={SANNA.email} gh="sannakoski" onContinue={() => set(() => ({sub: 'ask'}))} />));
      if (s.sub === 'ask') return solo(sanna(`${HOST}/welcome`, <LinkAsk who="sanna" />));
      if (s.sub === 'account') return solo(sanna(`${HOST}/welcome`, <CompanyAccount />));
      if (s.sub === 'passkey') return solo(sanna(`${HOST}/welcome`, <CompanyPasskey />));
      return solo(sanna(`${HOST}/workspaces`, <Shell name={s.sannaDisplay} main={<Home who="sanna"
        line={<>Kirjauduit {COMPANY}n tilillä {SANNA.email}. Linux-tilisi on <code>{s.sannaAccount}</code>. {s.sannaPasskey ? 'Voit kirjautua yritystilillä tai tämän koneen pääsyavaimella.' : 'Kirjaudut jatkossa samalla yritystilillä.'}</>}
        next={<Button data-testid="to-admission" size="row" label="Seuraavaksi: ketkä pääsevät sisään" onPress={() => set(() => ({scene: 'admission', sub: 'rule'}))} />} />} />));
    case 'admission':
      if (s.sub === 'refused') return solo(<Browser dev="other" url={`${HOST}/sign-in`}><RefusedPage /></Browser>);
      return split(<Terminal><AdmissionTerm /></Terminal>, admin('admission-card'));
    case 'link':
      if (s.sub === 'signin') return solo(eero(`${HOST}/sign-in`, <SignInPage pk={s.pk} onCompany={() => set(() => ({sub: 'idp'}))} onPasskey={() => toast('Tässä vaiheessa Eero kokeilee yritystiliä ensimmäistä kertaa.')} />));
      if (s.sub === 'idp') return solo(eero(`${PROV[s.prov].idp}/…`, <IdpPage email={EERO.email} gh="eerolaine" onContinue={() => set(() => ({sub: 'ask'}))} />));
      if (s.sub === 'ask') return solo(eero(`${HOST}/welcome`, <LinkAsk who="eero" />));
      if (s.sub === 'reverse') return solo(sanna(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={s.sannaDisplay}><MethodsCard who="sanna" /></SettingsFrame>));
      return solo(eero(`${HOST}/settings/tili`, <SettingsFrame section="tili" name={s.eeroDisplay}><MethodsCard who="eero" /></SettingsFrame>));
    case 'passkeys':
      if (s.sub === 'page') return (
        <Pair render={(pk) => <Browser dev={`sanna-${pk}`} url={`${HOST}/sign-in`}><SignInPage pk={pk} testSuffix={`-${pk}`}
          onCompany={() => toast('Sama yrityksen kirjautuminen kuin vaiheessa 2.')}
          onPasskey={() => toast(pk === 'everyone' ? 'Pääsyavain toimii kaikille, joilla on sellainen.' : 'Ylläpitäjät ja kutsutut kirjautuvat tästä. Muiden pääsyavain ei kirjaa sisään.')} /></Browser>}
          caption={(pk) => (pk === 'everyone' ? 'Kaksi samanarvoista tapaa: yritystili ja pääsyavain.' : 'Yritystili on ainoa painike. Ylläpitäjän pääsyavain on pieni linkki sen alla.')} />
      );
      if (s.sub === 'settings') return split(admin('source-passkeys'), <Terminal><PkTerm /></Terminal>);
      if (s.sub === 'leaver') return (
        <Pair render={(pk) => (pk === 'everyone'
          ? <Browser dev="mikko-everyone" url={done('leaver') ? `${HOST}/workspaces` : `${HOST}/sign-in`}>{done('leaver')
            ? <Shell name={MIKKO.display} main={<Home who="mikko" line={<>Linux-tilisi on <code>{MIKKO.account}</code>. Kirjauduit pääsyavaimella.</>} />} />
            : <SignInPage pk={pk} testSuffix="-everyone" onCompany={() => toast('Yritys on sulkenut Mikon tilin: yrityksen sivu ei päästä häntä läpi.')}
              onPasskey={() => set(() => ({os: {dev: 'mikko-everyone', title: 'Kirjaudu sivustolle', line: MIKKO.account, then: mark('leaver')}}))} />}</Browser>
          : <Browser dev="mikko-administrators" url={`${PROV[s.prov].idp}/…`}><IdpPage email={MIKKO.email} gh="mikkosalo" closed onContinue={noop} /></Browser>)}
          caption={(pk) => (pk === 'everyone'
            ? <>{MIKKO.display} lähti yrityksestä {LEFT_DAY}, ja yritys sulki hänen tilinsä. Pääsyavain toimii yhä{done('leaver') ? ': hän on sisällä' : ''}, kunnes ylläpitäjä poistaa hänet. Katso seuraavaksi, mistä ylläpitäjä sen näkee.</>
            : <>{MIKKO.display} lähti yrityksestä {LEFT_DAY}, ja yritys sulki hänen tilinsä. Hän ei pääse sisään: yritystili ei kelpaa, eikä hänellä ole pääsyavainta. Jo avoin istunto päättyy, kun Habitat seuraavan kerran tarkistaa yritystilin (enintään 8 tunnin kuluttua).</>)} />
      );
      return solo(admin('people'));
    case 'fallback':
      if (s.sub === 'others') return (
        <Pair render={(pk) => (pk === 'everyone' && done('out')
          ? <Browser dev="sanna-everyone" url={`${HOST}/workspaces`}><Shell name={s.sannaDisplay} main={<Home who="sanna" line="Kirjauduit pääsyavaimella. Yrityksen palvelu ei vastaa, mutta pääsyavain ei riipu siitä." />} /></Browser>
          : <Browser dev={`sanna-${pk}`} url={`${HOST}/sign-in`}><SignInPage pk={pk} down testSuffix={`-${pk}`}
            onPasskey={() => (pk === 'everyone'
              ? set(() => ({os: {dev: 'sanna-everyone', title: 'Kirjaudu sivustolle', line: s.sannaAccount, then: mark('out')}}))
              : toast('Sannalla ei ole pääsyavainta: tällä asetuksella pääsyavaimet ovat ylläpitäjille. Hän odottaa korjausta.'))} /></Browser>)}
          caption={(pk) => (pk === 'everyone'
            ? 'Sanna lisäsi pääsyavaimen aiemmin, joten hän pääsee töihin, vaikka yrityksen palvelu ei vastaa.'
            : 'Sanna odottaa. Ylläpitäjät pääsevät sisään pääsyavaimella ja korjaavat vian.')} />
      );
      if (s.sub === 'owner') return solo(<Browser url={`${HOST}/sign-in`}><SignInPage pk={s.pk} down onPasskey={() => set(() => ({os: {dev: 'mac', title: 'Kirjaudu sivustolle', line: OWNER.account, then: {sub: 'broken'}}}))} /></Browser>);
      return split(admin('sources-card'), <Terminal><FixTerm /></Terminal>);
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
  'Pääsyavaimet yritystilin rinnalla',
  'Kun yrityksen palvelu ei vastaa',
  'Nykyiset GitHub-asennukset',
];
function hint(s: S): string {
  if (s.os) return 'Vahvista käyttöjärjestelmän ikkunassa: kosketus tai PIN.';
  const ev = s.pk === 'everyone';
  switch (s.scene) {
    case 'invite':
      if (s.sub === 'owner') return s.invited ? 'Linkki on valmis. Simuloi, että Eero avaa sen omalla koneellaan.' : s.inviteOpen ? 'Napsauta Luo kutsulinkki.' : 'Asetukset › Käyttäjät ja pääsy. Napsauta Kutsu.';
      if (s.sub === 'join') return 'Eeron kone: sama käyttöönotto kuin omistajalla, ensin tilin nimi, sitten nimi. Napsauta Luo pääsyavain.';
      if (s.sub === 'joined') return 'Eero on omassa Habitatissaan. Katso seuraavaksi, mitä Aino näkee.';
      return 'Henkilölista: kuka on kukin, miten hän kirjautuu ja millä tunnisteella. Seuraavaksi vaihe 2.';
    case 'source':
      if (s.sub === 'config') return s.ran ? 'Tarkistukset menivät läpi. Avaa Asetukset.' : 'Pääkäyttäjä on lisännyt asetustiedostoon kirjautumistavan (korostettu). Napsauta host apply. Palvelun voi vaihtaa vasemmalta.';
      if (s.sub === 'state') return 'Asetukset näyttävät yrityksen kirjautumisen ja pääsyavainten asetuksen. Kokeile uuden työntekijän kirjautumista.';
      if (s.sub === 'signin') return ev ? 'Sannan kone. Kirjautumissivulla on yrityksen painike ja pääsyavain rinnakkain.' : 'Sannan kone. Kirjautumissivulla on yrityksen painike; pääsyavain on ylläpitäjien pieni linkki.';
      if (s.sub === 'idp') return 'Yrityksen palvelun oma kirjautumissivu (simuloitu). Napsauta Kirjaudu.';
      if (s.sub === 'ask') return s.noKey ? 'Sannalla ei ole tiliä täällä. Valitse Olen uusi täällä.' : 'Käyttöönoton ensimmäinen kysymys. Kokeile ensin Minulla on jo tili (Sannalla ei ole), sitten Olen uusi täällä.';
      if (s.sub === 'account') return 'Sama tilin nimen vaihe kuin kutsutulla ja omistajalla. Ehdotus sanna on varattu: valitse vapaa nimi ja napsauta Luo tili.';
      if (s.sub === 'passkey') return 'Vain asetuksella “kaikki”: viimeinen, valinnainen vaihe tarjoaa pääsyavainta.';
      return 'Sanna on sisällä. Seuraavaksi: ketkä pääsevät sisään (vaihe 3).';
    case 'admission':
      if (s.sub === 'refused') return 'Näin käy, kun sääntö ei päästä henkilöä sisään. Vaihda sääntöä vasemmalta ja katso uudelleen.';
      return 'Sääntö on asetustiedostossa (vaihda vasemmalta), yksittäiset henkilöt sallitaan Asetuksissa: kokeile Salli.';
    case 'link':
      if (s.sub === 'signin') return 'Eerolla on pääsyavain kutsun ajalta. Nyt hän kirjautuu ensimmäistä kertaa yritystilillä.';
      if (s.sub === 'idp') return 'Yrityksen palvelun sivu. Napsauta Kirjaudu.';
      if (s.sub === 'ask') return 'Sama ensimmäinen kysymys kuin Sannalla. Eerolla on tili: valitse liittäminen ja vahvista pääsyavaimella.';
      if (s.sub === 'reverse') return ev ? (s.sannaPasskey ? 'Sannalla on molemmat tavat. Seuraavaksi vaihe 5.' : 'Toisin päin: Sanna tuli yritystilillä ja lisää pääsyavaimen.') : 'Asetuksella “vain ylläpitäjät” Sanna ei voi lisätä pääsyavainta. Vaihda asetusta vasemmalta ja katso uudelleen.';
      return ev ? 'Yksi tili, kaksi tapaa kirjautua.' : 'Yksi tili. Asetuksella “vain ylläpitäjät” Eero kirjautuu jatkossa yritystilillä; pääsyavain jää listaan.';
    case 'passkeys':
      if (s.sub === 'page') return 'Kirjautumissivu kummallakin asetuksella. Ensimmäisenä tämän suunnan oletus. Seuraavaksi: Asetukset.';
      if (s.sub === 'settings') return s.ran ? 'Asetukset näyttävät uuden arvon. Seuraavaksi: lähtijä.' : 'Asetukset näyttävät nykyisen arvon ja muutoksen komennon. Pääte alla tekee muutoksen: napsauta host apply.';
      if (s.sub === 'leaver') return 'Mikko lähti yrityksestä. Kokeile “everyone”-puolella hänen pääsyavaintaan.';
      return ev ? 'Ylläpitäjä näkee, kuka kirjautuu enää vain pääsyavaimella. Avaa Mikon … ja poista pääsy.' : 'Asetuksella “vain ylläpitäjät” Mikko ei pääse sisään; rivi jää, kunnes ylläpitäjä poistaa sen.';
    case 'fallback':
      if (s.sub === 'others') return 'Yrityksen palvelu hylkää Habitatin. Näin tavallinen käyttäjä näkee sen kummallakin asetuksella. Kokeile “everyone”-puolella pääsyavainta.';
      if (s.sub === 'owner') return 'Aino on ylläpitäjä: hänen pääsyavaimensa toimii kummallakin asetuksella.';
      return s.fixed ? 'Korjattu: yritystili toimii taas, ja ilmoitus poistuu kirjautumissivulta.' : 'Asetukset kertovat syyn. Korjaus tehdään päätteessä: napsauta host apply.';
    default: return 'Olemassa oleva GitHub-asennus päivityksen jälkeen: GitHub-kirjautuminen ei muutu. Pääsyavaimet noudattavat samaa asetusta.';
  }
}

function Guide({restart}: {restart: () => void}) {
  const {s, set, dflt} = use();
  const at = STEP[s.scene];
  const jump = (n: number) => set((p) => {
    const base: S = {...fresh(p.pk), seen: p.seen, prov: p.prov, rule: p.rule};
    const joined = {invited: true, eeroJoined: true};
    const company = {...joined, sourceOn: true, sannaIn: true, sannaAccount: 'sanna-habitat', sannaPasskey: true};
    if (n === 1) return base;
    if (n === 2) return {...base, ...joined, scene: 'source', sub: 'config'};
    if (n === 3) return {...base, ...company, scene: 'admission', sub: 'rule'};
    if (n === 4) return {...base, ...company, sannaPasskey: false, scene: 'link', sub: 'signin'};
    if (n === 5) return {...base, ...company, linked: true, scene: 'passkeys', sub: 'page'};
    if (n === 6) return {...base, ...company, linked: true, scene: 'fallback', sub: 'others'};
    return {...base, scene: 'github', sub: 'view'};
  });
  const sub = (items: [string, string, boolean, () => void][]) => (
    <span className="sd-gsub">{items.map(([id, l, on, f]) => <button key={id} type="button" data-testid={id} aria-pressed={on} onClick={f}>{l}</button>)}</span>
  );
  const go = (sub: string, extra: Partial<S> = {}) => () => set(() => ({sub, os: null, ran: false, ...extra}));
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
                ...(['all', 'group', 'listed'] as Rule[]).map((r): [string, string, boolean, () => void] => [`rule-chip-${r}`, RULE[r].name, effRule(s) === r && s.sub !== 'refused', () => set(() => ({rule: r, sub: 'rule'}))]),
                ['guide-refused', 'Kenellä ei ole pääsyä', s.sub === 'refused', go('refused')],
              ]) : null}
              {n === 4 && at === 4 ? sub([
                ['guide-link', 'Liittäminen', s.sub !== 'reverse', go('signin')],
                ['guide-reverse', 'Toisin päin', s.sub === 'reverse', go('reverse')],
              ]) : null}
              {n === 5 && at === 5 ? sub([
                ['guide-pk-page', 'Kirjautumissivu', s.sub === 'page', go('page')],
                ['guide-pk-settings', 'Asetukset', s.sub === 'settings', go('settings')],
                ['guide-pk-leaver', 'Lähtijä', s.sub === 'leaver', go('leaver', {panes: []})],
                ['guide-pk-remove', 'Ylläpitäjä poistaa', s.sub === 'remove', go('remove', {removed: false, confirmRemove: false})],
              ]) : null}
              {n === 6 && at === 6 ? sub([
                ['guide-others', 'Tavallinen käyttäjä', s.sub === 'others', go('others', {panes: [], fixed: false, fixRan: false})],
                ['guide-owner', 'Ylläpitäjä korjaa', s.sub !== 'others', go('owner', {fixed: false, fixRan: false})],
              ]) : null}
            </li>
          );
        })}
      </ol>
      <div className="sd-pk" data-testid="pk-switch">
        <p className="sd-guide-kicker">Pääsyavaimet yritystilin rinnalla</p>
        <span className="sd-gsub sd-gsub-flat">
          {(['administrators', 'everyone'] as Pk[]).map((pk) => (
            <button key={pk} type="button" data-testid={`pk-${pk}`} aria-pressed={s.pk === pk} onClick={() => set(() => ({pk, os: null, ran: false}))}>{PK[pk].chip}{pk === dflt ? ' (oletus)' : ''}</button>
          ))}
        </span>
        <p className="sd-muted"><code>gateway.passkeys</code> palvelimen asetustiedostossa. Ylläpitäjät pitävät pääsyavaimensa aina.</p>
      </div>
      <div className="sd-next" data-testid="guide-hint" role="status">
        <p className="sd-guide-kicker">Seuraava askel</p>
        <p>{hint(s)}</p>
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
  const dflt = DEFAULTS[direction];
  const [theme, setTheme] = useState(reviewTheme);
  const [s, setS] = useState<S>(() => fresh(dflt));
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
    if (next.scene !== p.scene) next.ran = false;
    const n = STEP[next.scene];
    return next.seen.includes(n) ? next : {...next, seen: [...next.seen, n]};
  });
  // Eero's and Sanna's own Settings are not an administrator's.
  apiAdmin = !(s.scene === 'link' && (s.sub === 'done' || s.sub === 'reverse'));
  const restart = () => { setS(fresh(dflt)); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, dflt, set, toast: setNote}}>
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
