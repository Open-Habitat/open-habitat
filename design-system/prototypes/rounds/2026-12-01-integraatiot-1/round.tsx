import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Radio, RadioGroup} from 'react-aria-components';

export const title = 'Integraatiot yhdeksi · kierros 1';
export const check = {
  ready: '.un-bar',
  clicks: [
    ['[data-testid="list-three"]', '#s-list [data-testid="un-more-iprally"]', '[data-testid="menu-renew"]', '[data-testid="paste-open"]', '[data-testid="paste-good"]', '[data-testid="paste-submit"]'],
    ['#s-list [data-testid="un-primary-gitlab"]', '[data-testid="kind-atlassian"]', '[data-testid="entry-change"]', '[data-testid="level-read"]', '[data-testid="dlg-continue"]', '[data-testid="paste-open"]', '[data-testid="paste-wrong"]', '[data-testid="disc-google"]', '[data-testid="disc-confirm"]'],
    ['#s-list [data-testid="un-toggle-microsoft"]', '[data-testid="list-empty"]', '[data-testid="kind-microsoft"]', '[data-testid="dlg-continue"]', '[data-testid="device-done"]', '[data-testid="disc-atlassian"]', '[data-testid="disc-confirm"]'],
  ],
};

import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Menu} from '../../../../web/src/components/Overlays';
import {TextField} from '../../../../web/src/components/Primitives';
import {setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {roundText} from './text';
import './round.css';

// Integrations as one (issue integrations-unification, design.md §3), round 1.
// One card frame, one sign-in vocabulary, one dialog family and one
// disconnect dialog for every kind of integration. The picker varies one
// axis the design leaves open: how much the card shows at rest and where the
// connection's sign-in state lives. The list follows the same axis.
//   1 · Otsikossa       sign-in line in the header, services always shown,
//                       actions in a ⋯ menu; services to add grouped by kind.
//   2 · Rivinä  sign-in as the card's first row with its own action,
//                       Change access · Check · Disconnect as buttons (menu on
//                       phones); services to add alphabetical with search.
//   3 · Tiivis          one row per connection, expanding to services and
//                       actions; attention first; services to add as rows.
// The connect / change / renew dialog, the disconnect dialog and the
// conversation are shared by all three. Production, unchanged:
// ControlButton, Icon, LetterMark, Menu, TextField, ConversationTimeline,
// UserMessage, AssistantMessage, the Settings frame classes (s-page, s-nav,
// s-main) and the ig-* card, tile, level and dialog styles. The unified card
// itself does not exist in production; it is drawn here from those parts.
// Every account, address, organisation and server is synthetic.

type Lang = 'fi' | 'en';
type Tx = ReturnType<typeof useTx>;
const useTx = () => useText(roundText);

type P = 'microsoft' | 'google' | 'atlassian' | 'iprally' | 'gitea' | 'gitlab' | 'imap' | 'apple' | 'trello' | 'dropbox' | 'airtable' | 'caldav' | 'carddav';
type SignIn = 'ok' | 'renews' | 'expiring' | 'sign_in_required' | 'blocked' | 'unknown';
type Reach = 'ok' | 'unreachable' | 'not_granted' | 'unknown' | 'none';
type Method = 'oauth' | 'password' | 'token';
type LevelKey = 'full' | 'noSend' | 'drafts' | 'read';
type SvcKey = keyof Tx['svc'];
type GetsKey = keyof Tx['gets'];
type Kind = 'atlassian' | 'iprally' | 'microsoft' | 'imap' | 'gitlab';
type Entry = 'connect' | 'change' | 'renew';
type Disc = 'google' | 'googleFailed' | 'atlassian' | 'imap';
type ListState = 'full' | 'three' | 'empty' | 'onboarding';

type Svc = {name: SvcKey; gets: GetsKey; icon: IconName; reach: Reach; dir?: string; sync?: [number, string, string]};
type Conn = {
  key: string; provider: P; label: string; org?: string;
  level?: {k: LevelKey; enforced: boolean};
  signIn: SignIn; until?: string; date?: string; days?: number;
  reason?: 'expired' | 'rejected' | 'revoked' | 'operator' | 'org'; at?: string;
  method: Method; safeCheck: boolean; services: Svc[]; helper?: boolean; addService?: boolean;
  id: string; grants: string[]; manage: string; kind: Kind; disc: Disc;
};

const MARKS: Record<P, [string, 0 | 1 | 2 | 3]> = {
  google: ['G', 1], microsoft: ['M', 2], imap: ['@', 3], caldav: ['C', 3], carddav: ['C', 3], dropbox: ['D', 3], apple: ['iC', 3],
  gitea: ['Gt', 3], gitlab: ['GL', 2], atlassian: ['A', 2], trello: ['T', 1], iprally: ['IP', 1], airtable: ['At', 3],
};
const Mark = ({p, small}: {p: P; small?: boolean}) => <LetterMark mark={MARKS[p][0]} tone={MARKS[p][1]} small={small} />;

// ---------- Synthetic connections ----------
const ME = 'aino.virtanen@kuusikko.example';
const C: Record<string, Conn> = {
  microsoft: {
    key: 'microsoft', provider: 'microsoft', label: ME, org: 'Kuusikko Oy', level: {k: 'noSend', enforced: true}, signIn: 'ok', method: 'oauth', safeCheck: true,
    services: [
      {name: 'mail', gets: 'msMail', icon: 'mail', reach: 'ok'},
      {name: 'calendar', gets: 'msCal', icon: 'calendar', reach: 'ok'},
      {name: 'contacts', gets: 'msContacts', icon: 'contacts', reach: 'ok'},
      {name: 'onedrive', gets: 'msFiles', icon: 'folder', reach: 'ok'},
      {name: 'sharepoint', gets: 'msFiles', icon: 'folder', reach: 'ok'},
      {name: 'teams', gets: 'msTeams', icon: 'message', reach: 'ok'},
    ],
    id: 'microsoft:aino.virtanen@kuusikko.example~3f2a', grants: ['Mail.ReadWrite', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.Read', 'offline_access'],
    manage: 'myaccount.microsoft.com', kind: 'microsoft', disc: 'google',
  },
  google: {
    key: 'google', provider: 'google', label: 'aino@virtasenperhe.example', level: {k: 'full', enforced: true}, signIn: 'ok', method: 'oauth', safeCheck: true,
    services: [
      {name: 'gmail', gets: 'gmail', icon: 'mail', reach: 'ok'},
      {name: 'calendar', gets: 'gcal', icon: 'calendar', reach: 'ok'},
      {name: 'drive', gets: 'drive', icon: 'folder', reach: 'ok', dir: '~/cloud/google-drive', sync: [62, '1 240', '2 000']},
    ],
    id: 'google:aino@virtasenperhe.example', grants: ['gmail.modify', 'calendar', 'drive'], manage: 'myaccount.google.com', kind: 'atlassian', disc: 'google',
  },
  atlassian: {
    key: 'atlassian', provider: 'atlassian', label: 'kuusikko.atlassian.net', level: {k: 'full', enforced: false}, signIn: 'renews', method: 'oauth', safeCheck: false,
    services: [
      {name: 'jira', gets: 'jira', icon: 'branch', reach: 'unknown'},
      {name: 'confluence', gets: 'confluence', icon: 'folder', reach: 'unknown'},
    ],
    id: 'atlassian:1', grants: ['read:jira-work', 'write:jira-work', 'read:confluence-content.all', 'write:confluence-content', 'offline_access'], manage: 'id.atlassian.com', kind: 'atlassian', disc: 'atlassian',
  },
  iprally: {
    key: 'iprally', provider: 'iprally', label: ME, signIn: 'sign_in_required', reason: 'expired', at: '28.11. klo 14.05', method: 'oauth', safeCheck: false,
    services: [{name: 'patents', gets: 'patents', icon: 'search', reach: 'unknown'}],
    id: 'iprally:1', grants: ['search', 'offline_access'], manage: 'app.iprally.com', kind: 'iprally', disc: 'atlassian',
  },
  gitea: {
    key: 'gitea', provider: 'gitea', label: 'aino · git.kuusikko.example', signIn: 'ok', method: 'token', safeCheck: true, helper: true,
    services: [{name: 'git', gets: 'git', icon: 'branch', reach: 'ok'}, {name: 'api', gets: 'giteaApi', icon: 'repo', reach: 'ok'}],
    id: 'gitea:7c1e4a92', grants: ['read:repository', 'write:repository', 'read:issue', 'write:issue'], manage: 'git.kuusikko.example', kind: 'gitlab', disc: 'imap',
  },
  gitlab: {
    key: 'gitlab', provider: 'gitlab', label: 'avirtanen · gitlab.example.com', signIn: 'expiring', date: '6.12.2026', days: 5, method: 'token', safeCheck: true, helper: true,
    services: [{name: 'git', gets: 'git', icon: 'branch', reach: 'ok'}, {name: 'api', gets: 'gitlabApi', icon: 'repo', reach: 'ok'}],
    id: 'gitlab:b81f03de', grants: ['read_api', 'read_repository', 'write_repository'], manage: 'gitlab.example.com', kind: 'gitlab', disc: 'imap',
  },
  imap: {
    key: 'imap', provider: 'imap', label: 'aino@posti.example · imap.posti.example', signIn: 'ok', method: 'password', safeCheck: true,
    services: [{name: 'mail', gets: 'imapMail', icon: 'mail', reach: 'ok'}],
    id: 'imap:aino@posti.example', grants: [], manage: 'posti.example', kind: 'imap', disc: 'imap',
  },
  apple: {
    key: 'apple', provider: 'apple', label: 'aino.virtanen@icloud.example', signIn: 'ok', method: 'password', safeCheck: true, addService: true,
    services: [
      {name: 'mail', gets: 'appleMail', icon: 'mail', reach: 'ok'},
      {name: 'calendar', gets: 'appleCal', icon: 'calendar', reach: 'ok'},
      {name: 'contacts', gets: 'msContacts', icon: 'contacts', reach: 'none'},
    ],
    id: 'apple:aino.virtanen@icloud.example', grants: [], manage: 'account.apple.com', kind: 'imap', disc: 'imap',
  },
};
// The state gallery: one connection per sign-in value.
const S: {tag: string; c: Conn}[] = [
  {tag: 'ok · until', c: {key: 'trello2', provider: 'trello', label: `${ME} · 2`, level: {k: 'read', enforced: false}, signIn: 'ok', until: 'tänään klo 12.40', method: 'oauth', safeCheck: false, services: [{name: 'boards', gets: 'boards', icon: 'grid', reach: 'unknown'}], id: 'trello:2', grants: ['read'], manage: 'trello.com', kind: 'atlassian', disc: 'atlassian'}},
  {tag: 'renews', c: {...C.atlassian, key: 'atlassian-s'}},
  {tag: 'expiring', c: {...C.gitlab, key: 'gitlab-s'}},
  {tag: 'sign_in_required · expired', c: {...C.iprally, key: 'iprally-s'}},
  {tag: 'sign_in_required · rejected', c: {...C.imap, key: 'imap-s', label: 'info@kuusikko.example · imap.kuusikko.example', signIn: 'sign_in_required', reason: 'rejected', services: [{name: 'mail', gets: 'imapMail', icon: 'mail', reach: 'unknown'}]}},
  {tag: 'sign_in_required · revoked', c: {...C.google, key: 'google-s', signIn: 'sign_in_required', reason: 'revoked', services: C.google.services.map((s) => ({...s, reach: 'unknown' as Reach, sync: undefined}))}},
  {tag: 'blocked · operator', c: {key: 'dropbox-s', provider: 'dropbox', label: 'aino@virtasenperhe.example', level: {k: 'full', enforced: true}, signIn: 'blocked', reason: 'operator', method: 'oauth', safeCheck: false, services: [{name: 'files', gets: 'files', icon: 'folder', reach: 'unknown', dir: '~/cloud/dropbox'}], id: 'dropbox:aino@virtasenperhe.example', grants: ['files.content.read', 'files.content.write'], manage: 'dropbox.com', kind: 'atlassian', disc: 'google'}},
  {tag: 'blocked · organisation', c: {...C.microsoft, key: 'microsoft-s', label: 'aino.virtanen@lehtola.example', org: 'Lehtola Oy', signIn: 'blocked', reason: 'org', safeCheck: false, services: C.microsoft.services.slice(0, 3).map((s) => ({...s, reach: 'unknown' as Reach}))}},
  {tag: 'unknown', c: {...C.gitea, key: 'gitea-s', label: 'aino · git.lehtola.example', signIn: 'unknown', safeCheck: true, services: C.gitea.services.map((s) => ({...s, reach: 'unreachable' as Reach}))}},
];

const AVAILABLE: Record<'office' | 'files' | 'work' | 'code' | 'search', P[]> = {
  office: ['microsoft', 'google', 'apple', 'imap', 'caldav', 'carddav'],
  files: ['dropbox'],
  work: ['atlassian', 'trello', 'airtable'],
  code: ['gitea', 'gitlab'],
  search: ['iprally'],
};
const EXPERIMENTAL: P[] = ['iprally', 'airtable'];
const CONNECTED: Record<ListState, string[]> = {
  full: ['microsoft', 'google', 'atlassian', 'iprally', 'gitea', 'gitlab', 'imap', 'apple'],
  three: ['microsoft', 'google', 'iprally'],
  empty: [],
  onboarding: ['google'],
};
const ATTENTION: SignIn[] = ['sign_in_required', 'expiring', 'blocked', 'unknown'];

// ---------- Page state shared by the cards ----------
const params = new URLSearchParams(location.search);
const pick = <T extends string>(key: string, all: readonly T[], fallback: T): T => (all.includes(params.get(key) as T) ? (params.get(key) as T) : fallback);
const LIST_STATES = ['full', 'three', 'empty', 'onboarding'] as const;
const KINDS = ['atlassian', 'iprally', 'microsoft', 'imap', 'gitlab'] as const;
const ENTRIES = ['connect', 'change', 'renew'] as const;
const DISCS = ['google', 'googleFailed', 'atlassian', 'imap'] as const;
const NAMES = ['Otsikossa', 'Rivinä', 'Tiivis'];
// Survives the picker's re-mount, so switching direction keeps the states.
const store = {
  lang: pick<Lang>('lang', ['fi', 'en'], 'fi'),
  list: pick<ListState>('list', LIST_STATES, 'full'),
  kind: pick<Kind>('kind', KINDS, 'atlassian'),
  entry: pick<Entry>('entry', ENTRIES, 'connect'),
  disc: pick<Disc>('disc', DISCS, 'google'),
};
setPersonalLanguage(store.lang);

type Obs = 'stored' | 'checking' | 'live';
type Page = {
  direction: number;
  lang: Lang;
  obs: (c: Conn) => Obs;
  check: (c: Conn) => void;
  dialog: (kind: Kind, entry: Entry) => void;
  disconnect: (d: Disc) => void;
  toast: (m: string) => void;
};
const PageCtx = createContext<Page>(null as unknown as Page);
const usePage = () => useContext(PageCtx);
const clock = (lang: Lang) => (lang === 'fi' ? '12.00' : '12:00 PM');
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});
const here = (lang: Lang, s?: string) => (lang === 'en' && s ? s.replace('tänään klo', 'today').replace(' klo ', ', ') : s ?? '');

// ---------- Sign-in vocabulary ----------
type Line = {tone: 'ok' | 'quiet' | 'warn' | 'bad' | 'neutral'; icon: IconName; text: string; action?: {label: string; act: 'renew' | 'check'; variant: 'primary' | 'secondary' | 'quiet'}};
function signInLine(c: Conn, t: Tx, lang: Lang): Line {
  const p = t.providers[c.provider];
  const renewLabel = c.method === 'password' ? t.actions.replacePassword : c.method === 'token' ? t.actions.replaceToken : t.actions.signInAgain;
  switch (c.signIn) {
    case 'ok':
      return {tone: 'ok', icon: 'check', text: c.until ? t.signIn.okUntil(here(lang, c.until)) : c.method === 'password' ? t.signIn.okPassword : c.method === 'token' ? t.signIn.okToken : t.signIn.okOauth};
    case 'renews':
      return {tone: 'quiet', icon: 'refresh', text: t.signIn.renews, action: {label: t.actions.renewNow, act: 'renew', variant: 'quiet'}};
    case 'expiring':
      return {tone: 'warn', icon: 'clock', text: t.signIn.expiring(c.date ?? '', c.days ?? 0), action: {label: renewLabel, act: 'renew', variant: 'primary'}};
    case 'sign_in_required':
      return {tone: 'bad', icon: 'warning', text: c.reason === 'rejected' ? t.signIn.rejected : c.reason === 'revoked' ? t.signIn.revoked : t.signIn.expired(here(lang, c.at)), action: {label: renewLabel, act: 'renew', variant: 'primary'}};
    case 'blocked':
      return {tone: 'neutral', icon: 'slash', text: c.reason === 'org' ? t.signIn.blockedOrg(c.org ?? '') : t.signIn.blockedOperator(p)};
    default:
      return {tone: 'neutral', icon: 'question', text: t.signIn.unknown, action: {label: t.actions.check, act: 'check', variant: 'secondary'}};
  }
}
function useActions(c: Conn) {
  const page = usePage();
  return {
    run: (act: 'renew' | 'check' | 'change' | 'disconnect') => {
      if (act === 'check') page.check(c);
      else if (act === 'disconnect') page.disconnect(c.disc);
      else page.dialog(c.kind, act === 'change' ? 'change' : 'renew');
    },
  };
}
function Observed({c}: {c: Conn}) {
  const t = useTx();
  const page = usePage();
  const o = page.obs(c);
  if (c.signIn === 'blocked') return null;
  return (
    <span className="ig-meta un-obs" data-obs={o} title={o === 'stored' ? t.observed.storedWhy : undefined}>
      {o === 'checking' ? <><span className="ig-spin" aria-hidden="true" />{t.observed.checking}</> : o === 'live' ? t.observed.live(clock(page.lang)) : t.observed.stored}
    </span>
  );
}
function SignInText({c, line}: {c: Conn; line: Line}) {
  return (
    <span className={`un-sign tone-${line.tone}`} data-testid={`un-sign-${c.key}`} data-state={c.signIn}>
      <Icon name={line.icon} /><span>{line.text}</span>
    </span>
  );
}
function LevelPill({c}: {c: Conn}) {
  const t = useTx();
  if (!c.level) return null;
  const name = t.levels[c.level.k];
  const why = c.level.enforced ? t.levelWhy.provider(t.providers[c.provider]) : t.levelWhy.request(t.providers[c.provider]);
  if (c.level.enforced)
    return <span className={`ig-lv ${c.level.k === 'full' ? 'full' : 'narrow'}`} title={why}><Icon className="ig-lv-icon" name="lock" />{name}<span className="un-sr">. {why}</span></span>;
  return <span className="ig-lv un-req" title={why} data-testid={`un-req-${c.key}`}><Icon className="ig-lv-icon" name="question" />{name} · {t.requested}<span className="un-sr">. {why}</span></span>;
}
function MoreMenu({c}: {c: Conn}) {
  const t = useTx();
  const {run} = useActions(c);
  const renewLabel = c.method === 'password' ? t.actions.replacePassword : c.method === 'token' ? t.actions.replaceToken : t.actions.signInAgain;
  const items = [
    {id: 'check', label: t.actions.check},
    ...(c.level ? [{id: 'change', label: t.actions.changeAccess}] : []),
    ...(c.signIn === 'blocked' ? [] : [{id: 'renew', label: c.signIn === 'renews' ? t.actions.renewNow : renewLabel}]),
    {id: 'disconnect', label: t.actions.disconnectLong, danger: true},
  ];
  return (
    <Menu
      label={t.actions.more(t.providers[c.provider])}
      trigger={<Icon name="more" />}
      triggerPresentation="icon"
      triggerClassName="un-more"
      triggerTestId={`un-more-${c.key}`}
      placement="bottom end"
      items={items}
      onAction={(id) => run(id as 'renew' | 'check' | 'change' | 'disconnect')}
    />
  );
}
function PrimaryAction({c, line, suffix = ''}: {c: Conn; line: Line; suffix?: string}) {
  const {run} = useActions(c);
  if (!line.action || line.action.variant === 'quiet') return null;
  return <Button data-testid={`un-primary-${c.key}${suffix}`} size="row" variant={line.action.variant} onPress={() => run(line.action!.act)}>{line.action.label}</Button>;
}

// ---------- Shared rows ----------
function reachText(r: Reach, t: Tx) { return t.reach[r]; }
function ServiceRow({c, s}: {c: Conn; s: Svc}) {
  const t = useTx();
  const page = usePage();
  const o = page.obs(c);
  const reach: Reach = c.signIn === 'sign_in_required' || c.signIn === 'blocked' ? (s.reach === 'none' ? 'none' : 'unknown') : o === 'stored' && s.reach !== 'none' && s.reach !== 'unreachable' ? 'unknown' : s.reach;
  return (
    <div className="ig-svc" data-reach={reach}>
      <span className="ig-ic sm"><Icon name={s.icon} /></span>
      <div>
        <span className="ig-rn">{t.svc[s.name]}</span>
        <span className="ig-meta">{t.gets[s.gets]}{s.dir ? <> <code>{s.dir}</code></> : null}</span>
        {s.sync && c.signIn !== 'sign_in_required' ? (
          <span className="un-sync"><span className="un-bar-track" aria-hidden="true"><span style={{width: `${s.sync[0]}%`}} /></span><span className="ig-meta">{t.sync(...s.sync)}</span></span>
        ) : null}
        {reach === 'none' && c.addService ? <Button size="row" variant="quiet" onPress={() => page.toast(t.notInRound)}><Icon name="plus" />{t.actions.addService}</Button> : null}
      </div>
      <div className="ig-sv">
        {o === 'checking' && reach !== 'none' ? (
          <span className="ig-st"><span className="ig-spin" aria-hidden="true" />{t.observed.checking}</span>
        ) : (
          <span className={`ig-st ${reach === 'ok' ? 'ok' : reach === 'unreachable' ? 'bad' : 'warn'}`}>
            <Icon name={reach === 'ok' ? 'check' : reach === 'unreachable' ? 'warning' : reach === 'none' ? 'plus' : 'question'} />{reachText(reach, t)}
          </span>
        )}
      </div>
    </div>
  );
}
function HelperRow({c}: {c: Conn}) {
  const t = useTx();
  if (!c.helper) return null;
  return (
    <div className="ig-svc">
      <span className="ig-ic sm"><Icon name="key" /></span>
      <div><span className="ig-rn">{t.helper.name}</span><span className="ig-meta">{t.helper.ok}</span></div>
      <div className="ig-sv"><span className="ig-st ok"><Icon name="check" />{t.reach.ok}</span></div>
    </div>
  );
}
function Details({c}: {c: Conn}) {
  const t = useTx();
  const page = usePage();
  const why = c.level ? (c.level.enforced ? t.levelWhy.provider(t.providers[c.provider]) : t.levelWhy.request(t.providers[c.provider])) : null;
  return (
    <details className="ig-grant un-details">
      <summary>{t.details}</summary>
      <dl className="un-dl">
        {why ? <><dt>{t.levels[c.level!.k]}</dt><dd>{why}</dd></> : null}
        <dt>{t.detailsId}</dt><dd><code>{c.id}</code></dd>
        {c.grants.length ? <><dt>{t.detailsGrants(c.grants.length)}</dt><dd>{c.grants.map((g) => <code key={g}>{g}</code>)}</dd></> : null}
        <dt>{t.detailsManage}</dt>
        <dd><Button size="row" variant="quiet" onPress={() => page.toast(t.wouldOpen(c.manage))}><Icon name="external" />{c.manage}</Button></dd>
      </dl>
    </details>
  );
}
function Services({c}: {c: Conn}) {
  return <>{c.services.map((s) => <ServiceRow key={s.name} c={c} s={s} />)}<HelperRow c={c} /></>;
}
function Name({c}: {c: Conn}) {
  const t = useTx();
  return (
    <>
      <span className="ig-rn">{t.providers[c.provider]}</span>
      <span className="ig-meta">{c.label}{c.org ? ` · ${c.org}` : ''}</span>
    </>
  );
}

// ---------- 1 · Otsikossa ----------
function CardHeader({c}: {c: Conn}) {
  const t = useTx();
  const page = usePage();
  const line = signInLine(c, t, page.lang);
  return (
    <article className="ig-card un-card" data-testid={`un-card-${c.key}`} data-sign={c.signIn} aria-label={`${t.providers[c.provider]} · ${c.label}`}>
      <div className="ig-acc">
        <Mark p={c.provider} />
        <div>
          <Name c={c} />
          <span className="un-signline">
            <SignInText c={c} line={line} />
            {line.action?.variant === 'quiet' ? <Button size="inline" variant="quiet" onPress={() => page.dialog(c.kind, 'renew')}>{line.action.label}</Button> : null}
            <Observed c={c} />
          </span>
        </div>
        <LevelPill c={c} />
        <span className="un-acts">
          <span className="un-desk-primary"><PrimaryAction c={c} line={line} /></span>
          <MoreMenu c={c} />
        </span>
      </div>
      {line.action && line.action.variant !== 'quiet' ? <div className="un-phone-primary"><PrimaryAction c={c} line={line} suffix="-phone" /></div> : null}
      <Services c={c} />
      <Details c={c} />
    </article>
  );
}

// ---------- 2 · Rivinä ----------
function CardRow({c}: {c: Conn}) {
  const t = useTx();
  const page = usePage();
  const {run} = useActions(c);
  const line = signInLine(c, t, page.lang);
  return (
    <article className="ig-card un-card" data-testid={`un-card-${c.key}`} data-sign={c.signIn} aria-label={`${t.providers[c.provider]} · ${c.label}`}>
      <div className="ig-acc">
        <Mark p={c.provider} />
        <div><Name c={c} /></div>
        <LevelPill c={c} />
        <span className="un-acts un-btns" role="group" aria-label={t.actions.more(t.providers[c.provider])}>
          {c.level ? <Button data-testid={`un-change-${c.key}`} size="row" variant="secondary" onPress={() => run('change')}>{t.actions.changeAccess}</Button> : null}
          <Button size="row" variant="quiet" onPress={() => run('check')}><Icon name="refresh" />{t.actions.check}</Button>
          <Button className="un-del" size="row" variant="danger-subtle" aria-label={`${t.actions.disconnectLong}: ${t.providers[c.provider]}`} onPress={() => run('disconnect')}><Icon name="trash" /></Button>
        </span>
        <span className="un-acts un-phone-menu"><MoreMenu c={c} /></span>
      </div>
      <div className={`ig-svc un-signrow tone-${line.tone}`}>
        <span className="ig-ic sm"><Icon name={line.icon} /></span>
        <div>
          <span className="ig-rn">{line.text}</span>
          <Observed c={c} />
        </div>
        <div className="ig-sv">
          {line.action ? <Button data-testid={`un-primary-${c.key}`} size="row" variant={line.action.variant === 'quiet' ? 'secondary' : line.action.variant} onPress={() => run(line.action!.act)}>{line.action.label}</Button> : null}
        </div>
      </div>
      <Services c={c} />
      <Details c={c} />
    </article>
  );
}

// ---------- 3 · Tiivis ----------
function CardCompact({c, open: initial = false}: {c: Conn; open?: boolean}) {
  const t = useTx();
  const page = usePage();
  const {run} = useActions(c);
  const [open, setOpen] = useState(initial);
  const line = signInLine(c, t, page.lang);
  const body = `un-body-${c.key}`;
  return (
    <article className="ig-card un-card un-compact" data-testid={`un-card-${c.key}`} data-sign={c.signIn} data-open={open || undefined}>
      <div className="un-crow">
        <button type="button" className="un-toggle" data-testid={`un-toggle-${c.key}`} aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)}>
          <Mark p={c.provider} small />
          <span className="un-cname"><Name c={c} /></span>
          <span className={`un-chip tone-${line.tone}`}><Icon name={line.icon} />{c.signIn === 'expiring' ? t.signIn.short.expiring(c.days ?? 0) : t.signIn.word[c.signIn]}</span>
          <Icon className="un-chev" name="down" />
        </button>
        <PrimaryAction c={c} line={line} />
      </div>
      {open ? (
        <div id={body} className="un-cbody">
          <div className="un-cline">
            <SignInText c={c} line={line} />
            <Observed c={c} />
            <LevelPill c={c} />
          </div>
          <Services c={c} />
          <Details c={c} />
          <div className="un-cacts" role="group" aria-label={t.actions.more(t.providers[c.provider])}>
            {line.action?.variant === 'quiet' ? <Button size="row" variant="secondary" onPress={() => run('renew')}>{line.action.label}</Button> : null}
            {c.level ? <Button data-testid={`un-change-${c.key}`} size="row" variant="secondary" onPress={() => run('change')}>{t.actions.changeAccess}</Button> : null}
            <Button size="row" variant="quiet" onPress={() => run('check')}><Icon name="refresh" />{t.actions.check}</Button>
            <Button className="un-del" size="row" variant="danger-subtle" onPress={() => run('disconnect')}><Icon name="trash" />{t.actions.disconnect}</Button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
const CARDS = [CardHeader, CardRow, CardCompact];
function Card({c}: {c: Conn}) {
  const Comp = CARDS[usePage().direction];
  return <Comp c={c} />;
}

// ---------- The list ----------
function Tile({p, compact}: {p: P; compact?: boolean}) {
  const t = useTx();
  const page = usePage();
  const kind: Kind | undefined = p === 'atlassian' || p === 'iprally' || p === 'microsoft' || p === 'imap' || p === 'gitlab' ? p : undefined;
  const connect = () => (kind ? page.dialog(kind, 'connect') : page.toast(t.notInRound));
  const exp = EXPERIMENTAL.includes(p) ? <span className="un-exp">{t.experimental}</span> : null;
  if (compact)
    return (
      <div className="un-mini" data-testid={`un-tile-${p}`}>
        <Mark p={p} small />
        <span className="un-mini-name"><span className="ig-rn">{t.providers[p]}</span>{exp}</span>
        <Button size="row" variant="secondary" aria-label={`${t.connect}: ${t.providers[p]}`} onPress={connect}><Icon name="plus" /></Button>
      </div>
    );
  return (
    <div className="ig-tile" data-testid={`un-tile-${p}`}>
      <Mark p={p} />
      <div><span className="ig-rn">{t.providers[p]} {exp}</span><span className="ig-meta">{t.tileServices[p]}</span></div>
      <Button size="row" variant="secondary" onPress={connect}>{t.connect}</Button>
    </div>
  );
}
function Available({connected}: {connected: string[]}) {
  const t = useTx();
  const {direction} = usePage();
  const [q, setQ] = useState('');
  const taken = new Set(connected.map((k) => C[k].provider));
  const rest = (ps: P[]) => ps.filter((p) => !taken.has(p));
  if (direction === 1) {
    const all = (Object.values(AVAILABLE).flat() as P[]).filter((p) => !taken.has(p)).sort((a, b) => t.providers[a].localeCompare(t.providers[b], 'fi'));
    const shown = all.filter((p) => `${t.providers[p]} ${t.tileServices[p]}`.toLowerCase().includes(q.trim().toLowerCase()));
    return (
      <section className="un-avail" aria-labelledby="un-add-h">
        <div className="un-addhead">
          <h3 id="un-add-h" className="ig-h3">{t.add}</h3>
          <label className="un-search"><Icon name="search" /><input data-testid="un-search" type="search" value={q} placeholder={t.searchProviders} aria-label={t.searchProviders} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        {shown.length ? <div className="ig-tiles">{shown.map((p) => <Tile key={p} p={p} />)}</div> : <p className="ig-meta">{t.noMatch(q)}</p>}
      </section>
    );
  }
  return (
    <section className="un-avail" aria-labelledby="un-add-h">
      <h3 id="un-add-h" className="ig-h3">{t.add}</h3>
      {(Object.keys(AVAILABLE) as (keyof typeof AVAILABLE)[]).map((g) => rest(AVAILABLE[g]).length ? (
        <div key={g} className="un-group">
          <h4 className="un-h4">{t.groups[g]}</h4>
          <div className={direction === 2 ? 'un-minis' : 'ig-tiles'}>{rest(AVAILABLE[g]).map((p) => <Tile key={p} p={p} compact={direction === 2} />)}</div>
        </div>
      ) : null)}
    </section>
  );
}
function SiteBlock() {
  const t = useTx();
  return (
    <section className="un-site" aria-labelledby="un-site-h">
      <h3 id="un-site-h" className="un-h4">{t.siteHeading}</h3>
      <p className="ig-meta">{t.siteBody}</p>
      <div className="un-site-row">
        <span className="ig-ic sm"><Icon name="globe" /></span>
        <div><span className="ig-rn">{t.webSearch}</span><span className="ig-meta">{t.webSearchMeta}</span></div>
        <span className="ig-st ok"><Icon name="check" />{t.inUse}</span>
      </div>
    </section>
  );
}
function Connected({keys}: {keys: string[]}) {
  const t = useTx();
  const {direction} = usePage();
  const conns = keys.map((k) => C[k]);
  if (!conns.length) return null;
  if (direction === 2) {
    const need = conns.filter((c) => ATTENTION.includes(c.signIn));
    const fine = conns.filter((c) => !ATTENTION.includes(c.signIn));
    return (
      <>
        {need.length ? <section className="ig-provider" aria-labelledby="un-att-h"><h3 id="un-att-h" className="ig-h3">{t.attention} · {need.length}</h3>{need.map((c) => <Card key={c.key} c={c} />)}</section> : null}
        {fine.length ? <section className="ig-provider" aria-labelledby="un-ok-h"><h3 id="un-ok-h" className="ig-h3">{t.working} · {fine.length}</h3>{fine.map((c) => <Card key={c.key} c={c} />)}</section> : null}
      </>
    );
  }
  return <section className="ig-provider" aria-labelledby="un-con-h"><h3 id="un-con-h" className="ig-h3">{t.connected} · {conns.length}</h3>{conns.map((c) => <Card key={c.key} c={c} />)}</section>;
}
function Limits() {
  const t = useTx();
  return <div className="ig-warn" role="note"><Icon name="shield" /><div><strong>{t.limitsLead}</strong> {t.limitsBody}</div></div>;
}

function SettingsFrame({list, setList}: {list: ListState; setList: (s: ListState) => void}) {
  const t = useTx();
  const page = usePage();
  const keys = CONNECTED[list];
  const need = keys.filter((k) => ATTENTION.includes(C[k].signIn)).length;
  const onboarding = list === 'onboarding';
  return (
    <Section id="s-list" name={t.sections.list} note={t.sectionNotes.list} states={<States prefix="list" all={LIST_STATES} value={list} label={t.listStates} onChange={setList} />}>
      {onboarding ? (
        <div className="un-onb" data-testid="un-onboarding">
          <p className="un-onb-step">{t.onboardingStep}</p>
          <h2 className="un-onb-h">{t.page}</h2>
          <p className="ig-p">{t.onboardingLead}</p>
          <Connected keys={keys} />
          <Available connected={keys} />
          <div className="ig-row"><Button size="page" variant="quiet" onPress={() => page.toast(t.notInRound)}>{t.onboardingSkip}</Button><Button size="page" variant="primary" onPress={() => page.toast(t.notInRound)}>{t.onboardingNext}</Button></div>
        </div>
      ) : (
        <section className="ah-account-settings s-page detail un-frame">
          <nav className="s-nav" aria-label={t.settings}>
            <h1>{t.settings}</h1>
            <label className="un-navsearch"><Icon name="search" /><input type="search" placeholder={t.search} aria-label={t.search} /></label>
            {t.nav.map((n, i) => (
              <button key={n} type="button" className="s-nav-i un-navi" aria-current={i === 4 ? 'page' : undefined} onClick={() => i === 4 || page.toast(t.notInRound)}>
                <span>{n}</span>
                {i === 4 && need ? <span className="un-badge" aria-label={t.navAttention(need)} title={t.navAttention(need)}>{need}</span> : null}
              </button>
            ))}
          </nav>
          <div className="s-main">
            <Button className="s-back" size="row" variant="quiet" presentation="back" onPress={() => page.toast(t.notInRound)}><Icon name="back" />{t.settings}</Button>
            <h2>{t.page}</h2>
            <div className="ig-main un-main">
              <p className="ig-p">{t.pageLead}</p>
              {keys.length ? <Limits /> : (
                <div className="ig-notice" role="status"><Icon name="plug" /><span><strong>{t.emptyLead}</strong> {t.emptyBody}</span></div>
              )}
              <Connected keys={keys} />
              <Available connected={keys} />
              <SiteBlock />
            </div>
          </div>
        </section>
      )}
    </Section>
  );
}

// ---------- Sign-in states ----------
function StatesSection() {
  const t = useTx();
  return (
    <Section id="s-states" name={t.sections.states} note={t.sectionNotes.states}>
      <div className="un-gallery">
        {S.map(({tag, c}) => (
          <div key={c.key} className="un-gitem">
            <code className="un-tag">{tag}</code>
            <Card c={c} />
          </div>
        ))}
      </div>
    </Section>
  );
}

// ---------- Conversation ----------
function ConvoSection() {
  const t = useTx();
  const items = [
    {id: 'u', kind: 'user', content: <UserMessage sourceText={t.convo.ask} time="11.52" onCopy={() => {}}><p>{t.convo.ask}</p></UserMessage>},
    {id: 'a', kind: 'assistant', content: (
      <AssistantMessage time="11.53" streamState="complete" onCopy={() => {}}>
        <p>{t.convo.reply}</p>
        <p><a href="#s-list" data-testid="convo-link" onClick={(e) => { e.preventDefault(); scrollTo('s-list'); }}>{t.convo.link} › IPRally</a></p>
      </AssistantMessage>
    )},
  ];
  return (
    <Section id="s-convo" name={t.sections.convo} note={t.sectionNotes.convo}>
      <div className="un-convo"><ConversationTimeline state="ready" items={items} onJumpToLatest={() => {}} /></div>
    </Section>
  );
}

// ---------- Connect / change access / renew ----------
const SITE: Record<Kind, string> = {atlassian: 'auth.atlassian.com', iprally: 'app.iprally.com', microsoft: 'microsoft.com', imap: '', gitlab: ''};
const KIND_PROVIDER: Record<Kind, P> = {atlassian: 'atlassian', iprally: 'iprally', microsoft: 'microsoft', imap: 'imap', gitlab: 'gitlab'};
const STATE = 'k2Pf9Rw4';
const SAMPLES = {
  none: '',
  good: `http://localhost:41873/callback?code=Xq7mN2pLk9Tb4sRe&state=${STATE}`,
  wrong: 'https://auth.atlassian.com/authorize?audience=api.atlassian.com&client_id=pi-mcp&scope=read%3Ajira-work&state=k2Pf9Rw4',
  old: 'http://localhost:41873/callback?code=Hc0Tz8wQ1mVb3nLe&state=a81Hc0Tz',
  denied: `http://localhost:41873/callback?error=access_denied&state=${STATE}`,
  expired: `http://localhost:41873/callback?code=Xq7mN2pLk9Tb4sRe&state=${STATE}`,
};
type Sample = keyof typeof SAMPLES;
const SAMPLE_KEYS = Object.keys(SAMPLES) as Sample[];

function analyse(v: string, expired: boolean) {
  const value = v.trim();
  const local = value.startsWith('http://localhost:41873/');
  const code = /[?&]code=/.test(value);
  const state = /[?&]state=([^&]+)/.exec(value)?.[1];
  const attempt = state === STATE;
  const denied = /[?&]error=access_denied/.test(value);
  const error = !value ? null : expired ? 'expired' : denied ? 'denied' : !local ? 'wrong' : state && !attempt ? 'old' : null;
  return {local, code, attempt, error, ok: local && code && attempt && !expired && !denied};
}

function Steps({level, at}: {level: boolean; at: 'level' | 'signin' | 'done'}) {
  const t = useTx();
  const all = [...(level ? ['level' as const] : []), 'signin' as const, 'done' as const];
  const i = all.indexOf(at);
  return (
    <ol className="ig-steps">
      {all.map((s, n) => (
        <li key={s} className={n === i ? 'now' : n < i ? 'done' : undefined}>
          {n < i ? <Icon name="check" /> : <span>{n + 1}</span>}{t.dlg.steps[s]}
        </li>
      ))}
    </ol>
  );
}
function Warning() {
  const t = useTx();
  return <div className="ig-warn" role="note"><Icon name="shield" /><div><strong>{t.dlg.warnLead}</strong> {t.dlg.warnBody}</div></div>;
}
function LevelStep({kind, entry, value, setValue}: {kind: Kind; entry: Entry; value: LevelKey; setValue: (l: LevelKey) => void}) {
  const t = useTx();
  const ms = kind === 'microsoft';
  const levels: LevelKey[] = ms ? ['full', 'noSend', 'drafts', 'read'] : ['read', 'full'];
  const current: LevelKey = ms ? 'noSend' : 'full';
  return (
    <>
      {entry === 'change' ? null : <Warning />}
      <p className="ig-h">{t.dlg.chooseLevel}</p>
      <RadioGroup className="ig-levels" aria-label={t.dlg.chooseLevel} value={value} onChange={(v) => setValue(v as LevelKey)}>
        {levels.map((l) => (
          <Radio key={l} value={l} className="ig-level" data-testid={`level-${l}`}>
            <span className="ig-level-dot" aria-hidden="true" />
            <span className="ig-level-body">
              <b className="ig-level-name">
                {t.levels[l]}
                {!ms && l === 'full' ? <span className="ig-lv un-req un-inline"><Icon className="ig-lv-icon" name="question" />{t.dlg.requestTag}</span> : null}
                {ms ? <span className="ig-lv narrow un-inline"><Icon className="ig-lv-icon" name="lock" />{t.dlg.enforcedTag}</span> : null}
                {entry === 'change' && l === current ? <span className="un-now">{t.dlg.current}</span> : null}
              </b>
              <span className="ig-meta">{ms ? t.dlg.msLevels[l as 'full'] : l === 'read' ? t.dlg.levelRead : t.dlg.levelFullRequest}</span>
            </span>
          </Radio>
        ))}
      </RadioGroup>
      {entry === 'change' ? <p className="ig-p">{t.dlg.changeNote}</p> : null}
    </>
  );
}
function PasteStep({kind, onDone, entryNote}: {kind: Kind; onDone: () => void; entryNote?: ReactNode}) {
  const t = useTx();
  const page = usePage();
  const p = t.providers[KIND_PROVIDER[kind]];
  const site = SITE[kind];
  const [opened, setOpened] = useState(false);
  const [value, setValue] = useState('');
  const [expired, setExpired] = useState(false);
  const a = analyse(value, expired);
  const sample = (s: Sample) => { setOpened(true); setExpired(s === 'expired'); setValue(SAMPLES[s]); };
  const errText = a.error === 'wrong' ? t.dlg.errWrong(site) : a.error === 'old' ? t.dlg.errOld : a.error === 'denied' ? t.dlg.errDenied(p) : a.error === 'expired' ? t.dlg.errExpired : null;
  const mark = (on: boolean) => (value ? (on ? 'ok' : 'bad') : 'wait');
  return (
    <form className="ig-flow-form" onSubmit={(e) => { e.preventDefault(); if (a.ok) onDone(); }}>
      {entryNote}
      <div className="un-review-ctl" role="group" aria-label={t.state}>
        {SAMPLE_KEYS.map((s) => <button key={s} type="button" data-testid={`paste-${s}`} onClick={() => sample(s)}>{t.pasteSamples[s]}</button>)}
      </div>
      <ol className="un-paste">
        <li data-done={opened || undefined}>
          <p className="ig-h">{t.dlg.pasteStep1(p)}</p>
          {opened ? (
            <p className="ig-p un-opened"><Icon name="check" />{t.dlg.pasteOpened(site)} <button type="button" className="un-link" onClick={() => { setExpired(false); setValue(''); page.toast(t.wouldOpen(site)); }}>{t.dlg.openAgain}</button></p>
          ) : (
            <div className="ig-row start"><Button data-testid="paste-open" size="page" variant="primary" onPress={() => { setOpened(true); page.toast(t.wouldOpen(site)); }}><Icon name="external" />{t.dlg.pasteOpen(site)}</Button></div>
          )}
        </li>
        <li>
          <p className="ig-h">{t.dlg.pasteStep2}</p>
          <p className="ig-p">{t.dlg.pasteExplain}</p>
          <div className="un-browser" aria-hidden="true">
            <div className="un-browser-bar"><Icon name="info" /><code>localhost:41873/callback?code=…&amp;state=…</code><span className="un-browser-hint"><Icon name="arrowUp" />{t.dlg.pasteCopyHere}</span></div>
            <div className="un-browser-page"><b>{t.dlg.pastePageTitle}</b><span>{t.dlg.pastePageBody}</span></div>
          </div>
          <p className="ig-fine">{t.dlg.pastePhone}</p>
        </li>
        <li>
          <p className="ig-h">{t.dlg.pasteStep3}</p>
          <div className="un-pastefield">
            <input data-testid="paste-input" className="un-input" aria-label={t.dlg.pasteLabel} placeholder="http://localhost:41873/callback?code=…" value={value} onChange={(e) => { setExpired(false); setValue(e.target.value); }} aria-invalid={!!errText || undefined} aria-describedby="un-paste-checks" />
            <Button size="row" variant="secondary" onPress={() => sample('good')}><Icon name="paperclip" />{t.dlg.pasteFromClipboard}</Button>
          </div>
          <ul id="un-paste-checks" className="un-checks" aria-live="polite">
            <li data-m={mark(a.local)}><Icon name={mark(a.local) === 'ok' ? 'check' : mark(a.local) === 'bad' ? 'cross' : 'clock'} />{t.dlg.checks.local}</li>
            <li data-m={mark(a.code)}><Icon name={mark(a.code) === 'ok' ? 'check' : mark(a.code) === 'bad' ? 'cross' : 'clock'} />{t.dlg.checks.code}</li>
            <li data-m={mark(a.attempt && !expired)}><Icon name={mark(a.attempt && !expired) === 'ok' ? 'check' : mark(a.attempt && !expired) === 'bad' ? 'cross' : 'clock'} />{t.dlg.checks.attempt}</li>
          </ul>
          {errText ? <p className="ig-err" role="alert" data-testid="paste-error"><Icon name="warning" /><span>{errText}</span></p> : null}
        </li>
      </ol>
      <p className="ig-wait quiet"><Icon name="clock" /><span>{expired ? t.dlg.errExpired : t.dlg.validLeft(page.lang === 'fi' ? '8 min 40 s' : '8 min 40 s')}</span></p>
      <div className="ig-row"><Button data-testid="paste-submit" size="page" variant="primary" type="submit" isDisabled={!a.ok}>{t.dlg.connectSubmit}</Button></div>
    </form>
  );
}
function DeviceStep({onDone, entryNote}: {onDone: () => void; entryNote?: ReactNode}) {
  const t = useTx();
  const page = usePage();
  return (
    <div className="ig-flow">
      {entryNote}
      <p className="ig-h">{t.dlg.deviceStep}</p>
      <p className="ig-p">{t.dlg.deviceOrg('Kuusikko Oy')}</p>
      <div className="ig-code"><code className="ig-code-v">HBQK-7RDM</code><Button size="row" variant="secondary" onPress={() => page.toast(t.dlg.deviceCopy)}><Icon name="copy" />{t.dlg.deviceCopy}</Button></div>
      <div className="ig-row start"><Button size="page" variant="primary" onPress={() => page.toast(t.wouldOpen('microsoft.com/devicelogin'))}><Icon name="external" />{t.dlg.deviceOpen}</Button></div>
      <p className="ig-wait"><span className="ig-spin" aria-hidden="true" /><span>{t.dlg.deviceWait}</span></p>
      <div className="un-review-ctl"><button type="button" data-testid="device-done" onClick={onDone}>{t.dlg.steps.done}</button></div>
    </div>
  );
}
function FormStep({kind, onDone, entryNote}: {kind: Kind; onDone: () => void; entryNote?: ReactNode}) {
  const t = useTx();
  const imap = kind === 'imap';
  const [a, setA] = useState(imap ? 'aino@posti.example' : 'https://gitlab.example.com');
  const [b, setB] = useState(imap ? 'imap.posti.example' : '');
  const [s, setS] = useState('');
  return (
    <form className="ig-flow-form" onSubmit={(e) => { e.preventDefault(); onDone(); }}>
      {entryNote}
      <p className="ig-p">{imap ? t.dlg.formImapLead : t.dlg.formGitlabLead}</p>
      <TextField label={imap ? t.dlg.formAddress : t.dlg.formGitlabServer} value={a} onChange={setA} mono={!imap} />
      {imap ? <TextField label={t.dlg.formServer} value={b} onChange={setB} mono /> : null}
      <TextField data-testid="form-secret" label={imap ? t.dlg.formPassword : t.dlg.formToken} value={s} onChange={setS} mono hint={imap ? undefined : t.dlg.formTokenHint} />
      <div className="ig-row"><Button data-testid="form-save" size="page" variant="primary" type="submit">{t.dlg.save}</Button></div>
    </form>
  );
}
function DoneStep({kind, entry, level}: {kind: Kind; entry: Entry; level?: LevelKey}) {
  const t = useTx();
  const page = usePage();
  const c = kind === 'atlassian' ? {...C.atlassian, signIn: 'ok' as SignIn, until: 'tänään klo 13.00', level: level ? {k: level, enforced: false} : C.atlassian.level}
    : kind === 'iprally' ? {...C.iprally, signIn: 'ok' as SignIn, until: 'tänään klo 13.00'}
    : kind === 'gitlab' ? {...C.gitlab, signIn: 'ok' as SignIn, until: '1.3.2027'}
    : kind === 'microsoft' ? (level ? {...C.microsoft, level: {k: level, enforced: true}} : C.microsoft) : C.imap;
  const line = signInLine(c, t, page.lang);
  const p = t.providers[KIND_PROVIDER[kind]];
  return (
    <div className="ig-flow" data-testid="dlg-done">
      <p className="ig-result ok"><Icon name="check" /><span><b>{entry === 'renew' ? t.dlg.doneRenewLead : entry === 'change' ? t.dlg.doneChangeLead(t.levels[level ?? 'read']) : t.dlg.doneLead(p)}</b></span></p>
      <p className="un-donesign"><SignInText c={c} line={line} />{c.level ? <LevelPill c={c} /> : null}</p>
      <p className="ig-p">{t.dlg.doneBody}</p>
      <div className="ig-row"><Button size="page" variant="primary" onPress={() => page.toast(t.dlg.done)}>{t.dlg.done}</Button></div>
    </div>
  );
}
function ConnectSection({kind, entry, setKind, setEntry}: {kind: Kind; entry: Entry; setKind: (k: Kind) => void; setEntry: (e: Entry) => void}) {
  const t = useTx();
  const hasLevel = kind === 'atlassian' || kind === 'microsoft';
  const [step, setStep] = useState<'level' | 'signin' | 'done'>(hasLevel && entry !== 'renew' ? 'level' : 'signin');
  const [level, setLevel] = useState<LevelKey>(kind === 'microsoft' ? 'noSend' : entry === 'change' ? 'full' : 'read');
  const p = t.providers[KIND_PROVIDER[kind]];
  const title = entry === 'change' ? t.dlg.changeTitle(p) : entry === 'renew' ? t.dlg.renewTitle(p) : t.dlg.connectTitle(p);
  const entries: Entry[] = hasLevel ? ['connect', 'change', 'renew'] : ['connect', 'renew'];
  const curLevel = kind === 'microsoft' ? t.levels.noSend : `${t.levels.full} · ${t.requested}`;
  const note = entry === 'renew'
    ? <p className="ig-notice"><Icon name="info" /><span>{hasLevel ? t.dlg.renewNote(curLevel) : t.dlg.renewNoLevel}</span></p>
    : entry === 'connect' && !hasLevel ? <Warning /> : undefined;
  const done = () => setStep('done');
  const body = step === 'level' ? (
    <div className="ig-flow">
      <LevelStep kind={kind} entry={entry} value={level} setValue={setLevel} />
      <div className="ig-row"><Button size="page" variant="quiet" onPress={() => usePageToast(t.dlg.cancel)}>{t.dlg.cancel}</Button><Button data-testid="dlg-continue" size="page" variant="primary" onPress={() => setStep('signin')}>{t.dlg.continue(kind === 'microsoft' ? 'Microsoft' : p)}</Button></div>
    </div>
  ) : step === 'done' ? <DoneStep kind={kind} entry={entry} level={hasLevel ? level : undefined} />
    : kind === 'microsoft' ? <DeviceStep onDone={done} entryNote={note} />
    : kind === 'imap' || kind === 'gitlab' ? <FormStep kind={kind} onDone={done} entryNote={note} />
    : <PasteStep kind={kind} onDone={done} entryNote={note} />;
  return (
    <Section id="s-connect" name={t.sections.connect} note={t.sectionNotes.connect} states={
      <>
        <States prefix="kind" all={KINDS} value={kind} label={t.connKinds} onChange={(k) => { setKind(k); if (!(k === 'atlassian' || k === 'microsoft') && entry === 'change') setEntry('connect'); }} />
        <States prefix="entry" all={entries} value={entry} label={t.entries} onChange={setEntry} />
      </>
    }>
      <div className="ah-modal ig-dlg un-dlg">
        <div className="ah-dialog" role="dialog" aria-labelledby="un-dlg-h" data-testid="un-connect-dialog">
          <div className="ig-dh"><Mark p={KIND_PROVIDER[kind]} small /><h2 id="un-dlg-h">{title}</h2></div>
          <Steps level={hasLevel && entry !== 'renew'} at={step} />
          {body}
        </div>
      </div>
    </Section>
  );
}
let usePageToast: (m: string) => void = () => {};

// ---------- Disconnect ----------
function DisconnectSection({disc, setDisc}: {disc: Disc; setDisc: (d: Disc) => void}) {
  const t = useTx();
  const [done, setDone] = useState(false);
  const [folder, setFolder] = useState<'keep' | 'trash'>('keep');
  const provider: P = disc === 'atlassian' ? 'atlassian' : disc === 'imap' ? 'imap' : 'google';
  const p = t.providers[provider];
  const c = C[provider];
  const remote = disc === 'atlassian' ? t.disc.atlassianProvider : disc === 'imap' ? t.disc.imapProvider : t.disc.googleProvider;
  const result = disc === 'google' ? t.disc.resGoogle : disc === 'googleFailed' ? t.disc.resGoogleFailed : disc === 'atlassian' ? t.disc.resAtlassian : t.disc.resImap;
  const google = provider === 'google';
  return (
    <Section id="s-disc" name={t.sections.disconnect} note={t.sectionNotes.disconnect} states={<States prefix="disc" all={DISCS} value={disc} label={t.discStates} onChange={(d) => { setDisc(d); setDone(false); }} />}>
      <div className="ah-modal ig-dlg un-dlg">
        <div className="ah-dialog" role="dialog" aria-labelledby="un-disc-h" data-testid="un-disc-dialog">
          <div className="ig-dh"><Mark p={provider} small /><h2 id="un-disc-h">{t.disc.title(p)}</h2></div>
          <p className="ig-meta un-disc-who">{c.label}</p>
          {done ? (
            <div className="ig-flow" data-testid="disc-result">
              <p className="ig-result ok"><Icon name="check" /><span><b>{t.disc.resLead(p)}</b></span></p>
              <p className={disc === 'google' ? 'ig-p' : 'ig-notice'}>{disc === 'google' ? null : <Icon name="warning" />}<span>{result}</span></p>
              {google ? <p className="ig-p">{folder === 'keep' ? t.disc.resFolderKept('~/cloud/google-drive') : t.disc.resFolderTrash}</p> : null}
              {disc === 'atlassian' ? <div className="ig-row start"><Button size="row" variant="secondary" onPress={() => usePageToast(t.wouldOpen('id.atlassian.com'))}><Icon name="external" />{t.disc.openAt('id.atlassian.com')}</Button></div> : null}
              {disc === 'googleFailed' ? <div className="ig-row start"><Button size="row" variant="secondary" onPress={() => usePageToast(t.wouldOpen('myaccount.google.com'))}><Icon name="external" />{t.disc.openAt('myaccount.google.com')}</Button></div> : null}
              <div className="ig-row"><Button size="row" variant="quiet" onPress={() => setDone(false)}><Icon name="restore" />{t.replay}</Button></div>
            </div>
          ) : (
            <div className="ig-flow">
              <div className="un-twocol">
                <div><p className="ig-h"><Icon name="trash" />{t.disc.removes}</p><p className="ig-p">{t.disc.removeLocal}</p></div>
                <div><p className="ig-h"><Icon name="globe" />{t.disc.keeps}</p><p className="ig-p">{remote}</p>
                  {disc === 'atlassian' ? <Button size="row" variant="quiet" onPress={() => usePageToast(t.wouldOpen('id.atlassian.com'))}><Icon name="external" />{t.disc.openAt('id.atlassian.com')}</Button> : null}
                </div>
              </div>
              {google ? (
                <>
                  <p className="ig-h">{t.disc.folderQ} <code>~/cloud/google-drive</code></p>
                  <RadioGroup className="ig-levels" aria-label={t.disc.folderQ} value={folder} onChange={(v) => setFolder(v as 'keep' | 'trash')}>
                    {(['keep', 'trash'] as const).map((f) => (
                      <Radio key={f} value={f} className="ig-level" data-testid={`folder-${f}`}>
                        <span className="ig-level-dot" aria-hidden="true" />
                        <span className="ig-level-body"><b className="ig-level-name">{f === 'keep' ? t.disc.folderKeep : t.disc.folderTrash}</b></span>
                      </Radio>
                    ))}
                  </RadioGroup>
                  <p className="ig-fine">{t.disc.folderNote}</p>
                </>
              ) : null}
              <div className="ig-row"><Button size="page" variant="quiet" onPress={() => usePageToast(t.dlg.cancel)}>{t.dlg.cancel}</Button><Button data-testid="disc-confirm" size="page" variant="danger" onPress={() => setDone(true)}>{t.disc.confirm}</Button></div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

// ---------- Review chrome ----------
function States<T extends string>({prefix, all, value, label, onChange}: {prefix: string; all: readonly T[]; value: T; label: Record<T, string>; onChange: (v: T) => void}) {
  const t = useTx();
  return (
    <div className="un-states" role="group" aria-label={t.state}>
      {all.map((s) => <button key={s} type="button" data-testid={`${prefix}-${s}`} aria-pressed={value === s} onClick={() => onChange(s)}>{label[s]}</button>)}
    </div>
  );
}
function Section({id, name, note, states, children}: {id: string; name: string; note: string; states?: ReactNode; children: ReactNode}) {
  return (
    <section className="un-section" id={id} aria-labelledby={`${id}-h`}>
      <header className="un-shead">
        <h2 id={`${id}-h`} className="un-h2">{name}</h2>
        <p className="un-note">{note}</p>
        {states}
      </header>
      {children}
    </section>
  );
}

function App({direction}: {direction: number}) {
  const [lang, setLang] = useState<Lang>(store.lang);
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']));
  const [list, setList] = useState<ListState>(store.list);
  const [kind, setKind] = useState<Kind>(store.kind);
  const [entry, setEntry] = useState<Entry>(store.entry);
  const [disc, setDisc] = useState<Disc>(store.disc);
  const [obs, setObs] = useState<Record<string, Obs>>({});
  const [gen, setGen] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  const t = useTx();
  usePageToast = setMessage;
  const all = [...Object.values(C), ...S.map((s) => s.c)];
  // The list is drawn from stored state; checks that are safe start after it.
  useEffect(() => {
    setObs(Object.fromEntries(all.filter((c) => c.safeCheck).map((c) => [c.key, 'checking' as Obs])));
    const id = setTimeout(() => setObs(Object.fromEntries(all.filter((c) => c.safeCheck).map((c) => [c.key, 'live' as Obs]))), 1200);
    return () => clearTimeout(id);
  }, [gen]); // eslint-disable-line react-hooks/exhaustive-deps
  const page: Page = {
    direction, lang,
    obs: (c) => obs[c.key] ?? 'stored',
    check: (c) => {
      if (!c.safeCheck) { setMessage(t.observed.storedWhy); return; }
      setObs((o) => ({...o, [c.key]: 'checking'}));
      setTimeout(() => setObs((o) => ({...o, [c.key]: 'live'})), 900);
    },
    dialog: (k, e) => { setKind(k); setEntry(e); requestAnimationFrame(() => scrollTo('s-connect')); },
    disconnect: (d) => { setDisc(d); requestAnimationFrame(() => scrollTo('s-disc')); },
    toast: setMessage,
  };
  useEffect(() => { Object.assign(store, {lang, list, kind, entry, disc}); }, [lang, list, kind, entry, disc]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { setPersonalLanguage(lang); document.documentElement.lang = lang; }, [lang]);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 3500); return () => clearTimeout(id); }, [message]);
  const reset = () => { setList('full'); setKind('atlassian'); setEntry('connect'); setDisc('google'); setGen((g) => g + 1); };
  return (
    <PageCtx.Provider value={page}>
      <div className="un-review" data-direction={direction}>
        <header className="un-bar" ref={bar}>
          <strong className="un-title">{t.title}</strong>
          <label>{t.language} <select data-testid="un-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="fi">Suomi</option><option value="en">English</option></select></label>
          <label>{t.theme} <select data-testid="un-theme" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="light">{t.light}</option><option value="dark">{t.dark}</option></select></label>
          <button type="button" data-testid="un-reset" onClick={reset}>{t.reset}</button>
          <ol className="un-lines" data-testid="direction-lines">
            {t.lines.map((l, i) => <li key={l} data-current={i === direction || undefined}>{l}</li>)}
          </ol>
        </header>
        <main className="un-stage" key={gen}>
          <SettingsFrame list={list} setList={setList} />
          <StatesSection />
          <ConvoSection />
          <ConnectSection key={`${kind}-${entry}`} kind={kind} entry={entry} setKind={setKind} setEntry={setEntry} />
          <DisconnectSection disc={disc} setDisc={setDisc} />
        </main>
        {message ? <p className="un-toast" role="status">{message}</p> : null}
      </div>
    </PageCtx.Provider>
  );
}

const root = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => root.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === 0) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
