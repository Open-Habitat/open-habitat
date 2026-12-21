import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Menu as AriaMenu, Modal, ModalOverlay, Radio, RadioGroup} from 'react-aria-components';

export const title = 'Integraatiot yhdeksi · kierros 3';
export const check = {
  // The journey frames are drawn for the picker's direction on first paint.
  ready: '[data-testid="un-path"]:has([data-testid="un-path-reply"]):has([data-testid="path-after"] .ah-callout, [data-testid="path-after"] [data-convo="resumed"])',
  clicks: [
    // 1 · Asetuksissa: the reply's link goes to the card; renew there; nothing comes back.
    ['[data-testid="convo-link"]', '#s-list [data-testid^="un-primary-iprally"]:visible', '.ah-overlay [data-testid="paste-good"]', '.ah-overlay [data-testid="paste-submit"]', '.ah-overlay [data-testid="dlg-finish"]', '[data-testid="acct-trigger"]', '[data-testid="menu-integrations"]', '[data-testid="convo-renewed"]', '[data-testid="acct-expiring"]'],
    // 2 · Paluulinkki: the link remembers the conversation; the card shows it waiting; the dialog returns.
    ['[data-testid="convo-link"]', '#s-list [data-testid="un-waiting-iprally"]', '#s-list [data-testid^="un-primary-iprally"]:visible', '.ah-overlay [data-testid="paste-good"]', '.ah-overlay [data-testid="paste-submit"]', '.ah-overlay [data-testid="dlg-return"]', '[data-testid="convo-ended"]', '[data-testid="acct-expiring"]', '[data-testid="acct-trigger"]'],
    // 3 · Keskustelussa: the conversation itself renews and says it is back.
    ['[data-testid="convo-renew"]', '.ah-overlay [data-testid="paste-good"]', '.ah-overlay [data-testid="paste-submit"]', '.ah-overlay [data-testid="dlg-finish"]', '[data-testid="convo-resume"]', '[data-testid="convo-ended"]', '[data-testid="acct-expiring"]', '[data-testid="kind-gitlab"]', '[data-testid="entry-renew"]', '[data-testid="form-save"]', '[data-testid="disc-googleFailed"]', '[data-testid="disc-confirm"]'],
  ],
};

import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/AccountSheet.css';
import {AccountIdentity} from '../../../../web/src/components/Account';
import {Callout} from '../../../../web/src/components/Callout';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ControlButton as Button, ControlMenuItem} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Menu} from '../../../../web/src/components/Overlays';
import {TextField} from '../../../../web/src/components/Primitives';
import {setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {roundText} from './text';
import './round.css';

// Integrations as one (issue integrations-unification, design.md §3), round 3.
// Jari chose round 1's Otsikossa card with the "needs attention" group first,
// one Integraatiot section, the request-only pill, no repeated agent warning,
// the Kokeellinen mark, and from round 2 the ⋯ dropdown also on a phone
// (Valikko). Those are fixed here. Round 2 left open how an ended sign-in
// reaches the person outside Settings and how the waiting conversation gets
// going again. The picker varies exactly that, along one axis: how close to
// the conversation the renewal happens.
//   1 · Asetuksissa    the agent's reply links to the card; renewal happens
//                      in Settings; nothing comes back to the conversation.
//                      One filled dot in the account menu for ended and
//                      expiring alike.
//   2 · Paluulinkki    the same link remembers the conversation: the card
//                      says it is waiting, and the renew dialog ends in
//                      "Palaa ja jatka", which sends the person's own
//                      "continue" message. Filled dot for ended, ring for
//                      expiring. Browser only.
//   3 · Keskustelussa  Habitat marks the failed call in the conversation with
//                      a renew button; the dialog opens over it, and a line
//                      "IPRally on taas käytössä" with Jatka follows. Dot only
//                      when something has ended. Needs a host event.
// The page opens with the journey drawn for the picked direction (reply,
// account menu, end of renewal, the conversation after it), so the
// difference shows at once. Everything below it is round 2's surfaces as
// chosen. Production, unchanged: ControlButton, ControlMenuItem, Icon,
// LetterMark, Menu, TextField, Callout, AccountIdentity, ConversationTimeline,
// UserMessage, AssistantMessage, the Settings frame classes, the account
// trigger and menu classes, the ig-* card and dialog styles and the
// ah-modal / ah-overlay frame. The unified card is drawn from those parts.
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
type Acct = 'ended' | 'expiring' | 'none';
type Act = 'renew' | 'check' | 'change' | 'disconnect';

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

// ---------- Synthetic connections (the same eight as round 1) ----------
const ME = 'aino.virtanen@examplestudio.example';
const C: Record<string, Conn> = {
  microsoft: {
    key: 'microsoft', provider: 'microsoft', label: ME, org: 'Example Studio Oy', level: {k: 'noSend', enforced: true}, signIn: 'ok', method: 'oauth', safeCheck: true,
    services: [
      {name: 'mail', gets: 'msMail', icon: 'mail', reach: 'ok'},
      {name: 'calendar', gets: 'msCal', icon: 'calendar', reach: 'ok'},
      {name: 'contacts', gets: 'msContacts', icon: 'contacts', reach: 'ok'},
      {name: 'onedrive', gets: 'msFiles', icon: 'folder', reach: 'ok'},
      {name: 'sharepoint', gets: 'msFiles', icon: 'folder', reach: 'ok'},
      {name: 'teams', gets: 'msTeams', icon: 'message', reach: 'ok'},
    ],
    id: 'microsoft:aino.virtanen@examplestudio.example~3f2a', grants: ['Mail.ReadWrite', 'Calendars.ReadWrite', 'Contacts.ReadWrite', 'Files.ReadWrite.All', 'Sites.ReadWrite.All', 'Chat.Read', 'offline_access'],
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
    key: 'atlassian', provider: 'atlassian', label: 'examplestudio.atlassian.net', level: {k: 'full', enforced: false}, signIn: 'renews', method: 'oauth', safeCheck: false,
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
    key: 'gitea', provider: 'gitea', label: 'aino · git.examplestudio.example', signIn: 'ok', method: 'token', safeCheck: true, helper: true,
    services: [{name: 'git', gets: 'git', icon: 'branch', reach: 'ok'}, {name: 'api', gets: 'giteaApi', icon: 'repo', reach: 'ok'}],
    id: 'gitea:7c1e4a92', grants: ['read:repository', 'write:repository', 'read:issue', 'write:issue'], manage: 'git.examplestudio.example', kind: 'gitlab', disc: 'imap',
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
  {tag: 'expiring · 14 pv ennen', c: {...C.gitlab, key: 'gitlab-s14', date: '15.12.2026', days: 14}},
  {tag: 'expiring', c: {...C.gitlab, key: 'gitlab-s'}},
  {tag: 'sign_in_required · expired', c: {...C.iprally, key: 'iprally-s'}},
  {tag: 'sign_in_required · rejected', c: {...C.imap, key: 'imap-s', label: 'info@examplestudio.example · imap.examplestudio.example', signIn: 'sign_in_required', reason: 'rejected', services: [{name: 'mail', gets: 'imapMail', icon: 'mail', reach: 'unknown'}]}},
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
// Attention order: what stopped working first, then what will, then the rest.
const RANK: Record<SignIn, number> = {sign_in_required: 0, expiring: 1, unknown: 2, blocked: 3, renews: 4, ok: 5};

// ---------- Page state shared by the cards ----------
const params = new URLSearchParams(location.search);
const pick = <T extends string>(key: string, all: readonly T[], fallback: T): T => (all.includes(params.get(key) as T) ? (params.get(key) as T) : fallback);
const LIST_STATES = ['full', 'three', 'empty', 'onboarding'] as const;
const KINDS = ['atlassian', 'iprally', 'microsoft', 'imap', 'gitlab'] as const;
const ENTRIES = ['connect', 'change', 'renew'] as const;
const DISCS = ['google', 'googleFailed', 'atlassian', 'imap'] as const;
const ACCTS = ['ended', 'expiring', 'none'] as const;
const CONVOS = ['ended', 'renewed', 'resumed'] as const;
const NAMES = ['Asetuksissa', 'Paluulinkki', 'Keskustelussa'];
// Survives the picker's re-mount, so switching direction keeps the states.
const store = {
  lang: pick<Lang>('lang', ['fi', 'en'], 'fi'),
  list: pick<ListState>('list', LIST_STATES, 'full'),
  kind: pick<Kind>('kind', KINDS, 'atlassian'),
  entry: pick<Entry>('entry', ENTRIES, 'connect'),
  disc: pick<Disc>('disc', DISCS, 'google'),
  acct: pick<Acct>('acct', ACCTS, 'ended'),
  convo: pick<'ended' | 'renewed' | 'resumed'>('convo', CONVOS, 'ended'),
};
setPersonalLanguage(store.lang);

type Obs = 'stored' | 'checking' | 'live';
type Modal = {type: 'connect'; kind: Kind; entry: Entry} | {type: 'disc'; disc: Disc} | null;
type Page = {
  direction: number;
  lang: Lang;
  obs: (c: Conn) => Obs;
  check: (c: Conn) => void;
  dialog: (kind: Kind, entry: Entry) => void;
  disconnect: (d: Disc) => void;
  toast: (m: string) => void;
  // The journey (round 3): the conversation's state, and whether Settings was
  // opened from the reply's link (Paluulinkki remembers the conversation).
  convo: Convo;
  setConvo: (c: Convo) => void;
  waiting: boolean;
  openFromReply: () => void;
};
type Convo = 'ended' | 'renewed' | 'resumed';
const PageCtx = createContext<Page>(null as unknown as Page);
const usePage = () => useContext(PageCtx);
const clock = (lang: Lang) => (lang === 'fi' ? '12.00' : '12:00 PM');
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});
const here = (lang: Lang, s?: string) => (lang === 'en' && s ? s.replace('tänään klo', 'today').replace(' klo ', ', ') : s ?? '');

// ---------- Sign-in vocabulary ----------
type Line = {tone: 'ok' | 'quiet' | 'warn' | 'bad' | 'neutral'; icon: IconName; text: string; action?: {label: string; act: 'renew' | 'check'; variant: 'primary' | 'secondary' | 'quiet'}};
const renewLabelOf = (c: Conn, t: Tx) => (c.method === 'password' ? t.actions.replacePassword : c.method === 'token' ? t.actions.replaceToken : t.actions.signInAgain);
function signInLine(c: Conn, t: Tx, lang: Lang): Line {
  const p = t.providers[c.provider];
  const renewLabel = renewLabelOf(c, t);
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
function useRun(c: Conn) {
  const page = usePage();
  return (act: Act) => {
    if (act === 'check') page.check(c);
    else if (act === 'disconnect') page.disconnect(c.disc);
    else page.dialog(c.kind, act === 'change' ? 'change' : 'renew');
  };
}
// The card's actions, in menu order. The primary action (when there is one)
// is also shown as a button; the menu keeps it so its place never moves.
function actionItems(c: Conn, t: Tx) {
  const renew = c.signIn === 'renews' ? t.actions.renewNow : renewLabelOf(c, t);
  return [
    {id: 'check', label: t.actions.check, icon: 'refresh' as IconName, description: c.safeCheck ? t.actionWhy.check : t.actionWhy.checkStored},
    ...(c.level ? [{id: 'change', label: t.actions.changeAccess, icon: 'shield' as IconName, description: t.actionWhy.change}] : []),
    ...(c.signIn === 'blocked' ? [] : [{id: 'renew', label: renew, icon: 'key' as IconName, description: c.method === 'oauth' ? t.actionWhy.renewOauth : c.method === 'token' ? t.actionWhy.renewToken : t.actionWhy.renewPassword}]),
    {id: 'disconnect', label: t.actions.disconnectLong, icon: 'trash' as IconName, description: t.actionWhy.disconnect, danger: true},
  ];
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
  const page = usePage();
  const run = useRun(c);
  const items = actionItems(c, t).map((i) => ({...i, icon: <Icon name={i.icon} />, description: undefined}));
  return (
    <Menu
      label={t.actions.more(t.providers[c.provider])}
      trigger={<Icon name="more" />}
      triggerPresentation="icon"
      triggerClassName="un-more"
      triggerTestId={`un-more-${c.key}`}
      placement="bottom end"
      popoverClassName="un-conn-menu"
      items={items}
      // Let the sheet or popover close before a dialog takes focus.
      onAction={(id) => requestAnimationFrame(() => run(id as Act))}
    />
  );
}
function PrimaryAction({c, line, suffix = ''}: {c: Conn; line: Line; suffix?: string}) {
  const run = useRun(c);
  if (!line.action || line.action.variant === 'quiet') return null;
  return <Button data-testid={`un-primary-${c.key}${suffix}`} size="row" variant={line.action.variant} onPress={() => run(line.action!.act)}>{line.action.label}</Button>;
}
// ---------- Rows ----------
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
            <Icon name={reach === 'ok' ? 'check' : reach === 'unreachable' ? 'warning' : reach === 'none' ? 'plus' : 'question'} />{t.reach[reach]}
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

// 2 · Paluulinkki: the card names the conversation that is waiting for it.
// Known only because the person came here through the reply's link.
function WaitingRow({c}: {c: Conn}) {
  const t = useTx();
  return (
    <div className="ig-svc un-waiting" data-testid={`un-waiting-${c.key}`}>
      <span className="ig-ic sm"><Icon name="message" /></span>
      <div><span className="ig-rn">{t.path.waitingTitle}</span><span className="ig-meta">{t.path.waitingMeta}</span></div>
      <div className="ig-sv"><span className="ig-st warn"><Icon name="clock" />{t.path.waitingState}</span></div>
    </div>
  );
}

// ---------- The card (round 1's Otsikossa) ----------
function Card({c, open}: {c: Conn; open?: ReactNode}) {
  const t = useTx();
  const page = usePage();
  const line = signInLine(c, t, page.lang);
  return (
    <article className="ig-card un-card" data-testid={`un-card-${c.key}`} data-sign={c.signIn} data-direction={page.direction} aria-label={`${t.providers[c.provider]} · ${c.label}`}>
      <div className="ig-acc">
        <Mark p={c.provider} />
        <div>
          <span className="ig-rn">{t.providers[c.provider]}{EXPERIMENTAL.includes(c.provider) ? <span className="un-exp">{t.experimental}</span> : null}</span>
          <span className="ig-meta">{c.label}{c.org ? ` · ${c.org}` : ''}</span>
          <span className="un-signline">
            <SignInText c={c} line={line} />
            {line.action?.variant === 'quiet' ? <Button size="inline" variant="quiet" onPress={() => page.dialog(c.kind, 'renew')}>{line.action.label}</Button> : null}
            <Observed c={c} />
          </span>
        </div>
        <LevelPill c={c} />
        <span className="un-acts">
          <span className="un-desk-primary"><PrimaryAction c={c} line={line} /></span>
          <span className="un-menu-slot">{open ?? <MoreMenu c={c} />}</span>
        </span>
      </div>
      {line.action && line.action.variant !== 'quiet' ? <div className="un-phone-primary"><PrimaryAction c={c} line={line} suffix="-phone" /></div> : null}
      {c.level ? <div className="un-phone-level"><LevelPill c={c} /></div> : null}
      {page.direction === 1 && page.waiting && c.provider === 'iprally' && c.signIn === 'sign_in_required' ? <WaitingRow c={c} /> : null}
      {c.services.map((s) => <ServiceRow key={s.name} c={c} s={s} />)}
      <HelperRow c={c} />
      <Details c={c} />
    </article>
  );
}

// ---------- The list ----------
function Tile({p, compact}: {p: P; compact?: boolean}) {
  const t = useTx();
  const page = usePage();
  const kind: Kind | undefined = p === 'atlassian' || p === 'iprally' || p === 'microsoft' || p === 'imap' || p === 'gitlab' ? p : undefined;
  const connect = () => (kind ? page.dialog(kind, 'connect') : page.toast(t.notInRound));
  const exp = EXPERIMENTAL.includes(p) ? <span className="un-exp">{t.experimental}</span> : null;
  return (
    <div className={`ig-tile${compact ? ' un-tile-compact' : ''}`} data-testid={`un-tile-${p}`}>
      <Mark p={p} small={compact} />
      <div><span className="ig-rn">{t.providers[p]}{exp}</span><span className="ig-meta">{t.tileServices[p]}</span></div>
      <Button size="row" variant="secondary" aria-label={`${t.connect}: ${t.providers[p]}`} onPress={connect}>{t.connect}</Button>
    </div>
  );
}
function Available({connected, compact}: {connected: string[]; compact?: boolean}) {
  const t = useTx();
  const taken = new Set(connected.map((k) => C[k].provider));
  const rest = (ps: P[]) => ps.filter((p) => !taken.has(p));
  return (
    <section className="un-avail" aria-labelledby="un-add-h">
      <h3 id="un-add-h" className="ig-h3">{t.add}</h3>
      {(Object.keys(AVAILABLE) as (keyof typeof AVAILABLE)[]).map((g) => rest(AVAILABLE[g]).length ? (
        <div key={g} className="un-group">
          <h4 className="un-h4">{t.groups[g]}</h4>
          <div className="ig-tiles">{rest(AVAILABLE[g]).map((p) => <Tile key={p} p={p} compact={compact} />)}</div>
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
// Once IPRally is renewed (from any entry), the list shows it working again.
const current = (c: Conn, convo: Convo): Conn => (c.key === 'iprally' && convo !== 'ended' ? {...c, signIn: 'ok', until: 'tänään klo 13.00'} : c);
function Connected({keys}: {keys: string[]}) {
  const t = useTx();
  const page = usePage();
  const conns = keys.map((k) => current(C[k], page.convo));
  if (!conns.length) return null;
  const need = conns.filter((c) => ATTENTION.includes(c.signIn)).sort((a, b) => RANK[a.signIn] - RANK[b.signIn]);
  const rest = conns.filter((c) => !ATTENTION.includes(c.signIn));
  return (
    <>
      {need.length ? (
        <section className="ig-provider un-attention" aria-labelledby="un-att-h" data-testid="un-attention">
          <h3 id="un-att-h" className="ig-h3">{t.attention} · {need.length}</h3>
          {need.map((c) => <Card key={c.key} c={c} />)}
        </section>
      ) : null}
      {rest.length ? (
        <section className="ig-provider" aria-labelledby="un-ok-h">
          <h3 id="un-ok-h" className="ig-h3">{need.length ? t.otherConnected : t.connected} · {rest.length}</h3>
          {rest.map((c) => <Card key={c.key} c={c} />)}
        </section>
      ) : null}
    </>
  );
}
function Limits() {
  const t = useTx();
  return <div className="ig-warn" role="note"><Icon name="shield" /><div><strong>{t.limitsLead}</strong> {t.limitsBody}</div></div>;
}

function SettingsFrame({list, setList}: {list: ListState; setList: (s: ListState) => void}) {
  const t = useTx();
  const page = usePage();
  const keys = CONNECTED[list];
  const need = keys.filter((k) => ATTENTION.includes(current(C[k], page.convo).signIn)).length;
  return (
    <Section id="s-list" name={t.sections.list} note={t.sectionNotes.list} states={<States prefix="list" all={LIST_STATES} value={list} label={t.listStates} onChange={setList} />}>
      {list === 'onboarding' ? (
        <div className="un-onb" data-testid="un-onboarding">
          <p className="un-onb-step">{t.onboardingStep}</p>
          <h2 className="un-onb-h">{t.page}</h2>
          <p className="ig-p">{t.onboardingLead}</p>
          <Connected keys={keys} />
          <Available connected={keys} compact />
          <div className="ig-row"><Button size="page" variant="quiet" onPress={() => page.toast(t.notInRound)}>{t.onboardingSkip}</Button><Button size="page" variant="primary" onPress={() => page.toast(t.notInRound)}>{t.onboardingNext}</Button></div>
        </div>
      ) : (
        <section className="ah-account-settings s-page detail un-frame">
          <nav className="s-nav" aria-label={t.settings}>
            <h1>{t.settings}</h1>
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

// ---------- Account menu dot ----------
// Which dot the account picture carries, by direction:
//   Asetuksissa   one filled dot for ended and expiring alike: Settings is the
//                 only way back, so the menu has to call for both.
//   Paluulinkki   filled when something has ended, a ring when it only expires.
//   Keskustelussa a dot only when something has ended; the conversation meets
//                 the failure itself, and expiring stays a row in the menu.
type Dot = 'filled' | 'ring' | null;
function dotOf(direction: number, acct: Acct): Dot {
  if (acct === 'none') return null;
  if (direction === 0) return 'filled';
  if (direction === 1) return acct === 'ended' ? 'filled' : 'ring';
  return acct === 'ended' ? 'filled' : null;
}
function useAccount(acct: Acct) {
  const t = useTx();
  const page = usePage();
  // Renewing IPRally clears what had ended; GitLab still expires.
  const eff: Acct = acct === 'ended' && page.convo !== 'ended' ? 'expiring' : acct;
  const dot = dotOf(page.direction, eff);
  const summary = eff === 'ended' ? t.acct.summaryEnded : eff === 'expiring' ? t.acct.summaryExpiring : '';
  const profile = {name: 'Aino Virtanen', email: ME, avatar_url: ''};
  const items = [
    ...(eff === 'none' ? [] : [{id: 'integrations', label: t.acct.integrations, icon: dot ? <span className="un-item-dot" data-tone={dot} aria-hidden="true" /> : <Icon name="clock" />, description: summary, section: 'att'}]),
    {id: 'settings', label: t.acct.settings, icon: <Icon name="gear" />, section: 'pages'},
    {id: 'feedback', label: t.acct.feedback, icon: <Icon name="message" />, section: 'help'},
    {id: 'logout', label: t.acct.logout, icon: <Icon name="logout" />, section: 'end'},
  ];
  return {eff, dot, summary, profile, items};
}
function AccountPicture({acct}: {acct: Acct}) {
  const t = useTx();
  const {dot, profile, items} = useAccount(acct);
  return (
    <div className="un-acct-pic">
      <span className="ah-account-trigger un-trigger-pic"><AccountIdentity profile={profile} compact />{dot ? <span className="un-dot" data-tone={dot} /> : null}</span>
      <div className="ah-popover ah-account-menu un-static-acct" inert aria-hidden="true">
        <div className="ah-menu-heading"><AccountIdentity profile={profile} /></div>
        <AriaMenu aria-label={t.acct.menu}>
          {items.map((i) => <ControlMenuItem key={i.id} id={i.id} textValue={i.label}>{i.icon}<span>{i.label}</span>{i.description ? <small>{i.description}</small> : null}</ControlMenuItem>)}
        </AriaMenu>
      </div>
    </div>
  );
}
// Just the account picture with its dot, for comparing the two cases.
function DotPicture({acct}: {acct: Acct}) {
  const t = useTx();
  const page = usePage();
  const dot = dotOf(page.direction, acct);
  return (
    <span className="un-dotpic" data-testid={`dotpic-${acct}`}>
      <span className="ah-account-trigger un-trigger-pic"><AccountIdentity profile={{name: 'Aino Virtanen', email: ME, avatar_url: ''}} compact />{dot ? <span className="un-dot" data-tone={dot} /> : null}</span>
      <span className="ig-meta">{t.path.dotCase[acct === 'ended' ? 0 : 1]}{dot ? '' : ` · ${t.path.noDot}`}</span>
    </span>
  );
}
function AccountSection({acct}: {acct: Acct}) {
  const t = useTx();
  const page = usePage();
  const {eff, dot, summary, profile, items} = useAccount(acct);
  return (
    <Section id="s-acct" name={t.sections.account} note={t.sectionNotes.account[page.direction]}>
      <div className="un-acct">
        <div className="un-rail">
          <p className="ig-meta">{t.acct.railNote}</p>
          <div className="ah-account-shelf">
            <Menu
              label={t.acct.menu}
              triggerLabel={eff === 'none' ? t.acct.menuOf('Aino') : `${t.acct.menuOf('Aino')}. ${summary}`}
              triggerPresentation="account"
              triggerTestId="acct-trigger"
              trigger={<span className="ah-account-trigger"><AccountIdentity profile={profile} compact />{dot ? <span className="un-dot" data-tone={dot} data-testid="acct-dot" /> : null}</span>}
              heading={<AccountIdentity profile={profile} />}
              popoverClassName="ah-account-menu"
              placement="top start"
              items={items}
              onAction={(id) => (id === 'integrations' ? requestAnimationFrame(() => scrollTo('s-list')) : page.toast(t.notInRound))}
            />
          </div>
        </div>
        <AccountPicture acct={acct} />
      </div>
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

// ---------- The journey: an ended sign-in met in a conversation ----------
// One thread, drawn in the state asked for. `live` wires the buttons; the
// pictures beside it are the same thread, inert.
function Thread({state, live, tail}: {state: Convo; live?: boolean; tail?: boolean}) {
  const t = useTx();
  const page = usePage();
  const d = page.direction;
  const tid = (id: string) => (live ? id : undefined);
  const toCard = (e: {preventDefault: () => void}) => {
    e.preventDefault();
    if (!live) return;
    page.openFromReply();
    requestAnimationFrame(() => scrollTo('s-list'));
  };
  const resume = () => live && page.setConvo('resumed');
  const items: {id: string; kind: string; content: ReactNode}[] = [
    {id: 'u', kind: 'user', content: <UserMessage sourceText={t.convo.ask} time="11.52" onCopy={() => {}}><p>{t.convo.ask}</p></UserMessage>},
    {id: 'a', kind: 'assistant', content: (
      <AssistantMessage time="11.53" streamState="complete" onCopy={() => {}}>
        <p data-testid={tid('un-path-reply')}>{d === 2 ? t.convo.replyShort : t.convo.reply}</p>
        {d === 2 ? null : <p><a href="#s-list" data-testid={tid('convo-link')} onClick={toCard}>{t.convo.link}</a></p>}
      </AssistantMessage>
    )},
  ];
  // 3 · Keskustelussa: Habitat's own mark under the reply, not agent text.
  if (d === 2) items.push({id: 'mark', kind: 'notice', content: state === 'ended' ? (
    <Callout tone="danger" title={t.path.calloutTitle} data-testid={tid('convo-callout')}
      action={<Button data-testid={tid('convo-renew')} size="row" variant="primary" onPress={() => live && page.dialog('iprally', 'renew')}>{t.actions.signInAgain}</Button>}>
      {t.path.calloutBody}
    </Callout>
  ) : (
    <Callout tone="ok" title={t.path.backTitle('12.04')} data-testid={tid('convo-back')}
      action={state === 'renewed' ? <Button data-testid={tid('convo-resume')} size="row" variant="secondary" onPress={resume}>{t.path.resume}</Button> : undefined}>
      {t.path.backBody}
    </Callout>
  )});
  // 1 · Asetuksissa: the person writes again; 2 · Paluulinkki: the dialog sent
  // it; 3 · Keskustelussa: the Jatka button sent it.
  if (state === 'resumed') {
    const text = d === 0 ? t.path.ownAsk : t.path.autoAsk;
    items.push({id: 'u2', kind: 'user', content: <UserMessage sourceText={text} time="12.05" onCopy={() => {}}><p>{text}</p></UserMessage>});
    items.push({id: 'a2', kind: 'assistant', content: <AssistantMessage time="12.05" streamState="complete" onCopy={() => {}}><p>{t.path.working}</p></AssistantMessage>});
  }
  return <div className="un-convo" data-convo={state}><ConversationTimeline state="ready" items={tail ? items.slice(1) : items} onJumpToLatest={() => {}} /></div>;
}
// The renew dialog's last step, as it ends in each direction.
function DoneEnd({live, onClose}: {live?: boolean; onClose: () => void}) {
  const t = useTx();
  const page = usePage();
  const d = page.direction;
  const tid = (id: string) => (live ? id : undefined);
  return (
    <>
      {d === 0 ? <p className="ig-p">{t.path.done0}</p> : null}
      {d === 1 ? <p className="ig-notice"><Icon name="message" /><span>{t.path.done1}</span></p> : null}
      {d === 2 ? <p className="ig-p">{t.path.done2}</p> : null}
      <div className="ig-row">
        {d === 1 ? (
          <>
            <Button data-testid={tid('dlg-finish')} size="page" variant="quiet" onPress={() => { onClose(); if (live) page.setConvo('renewed'); }}>{t.path.stayHere}</Button>
            <Button data-testid={tid('dlg-return')} size="page" variant="primary" onPress={() => { onClose(); if (live) { page.setConvo('resumed'); requestAnimationFrame(() => scrollTo('s-path')); } }}>{t.path.returnAndGo}</Button>
          </>
        ) : <Button data-testid={tid('dlg-finish')} size="page" variant="primary" onPress={() => { onClose(); if (live) page.setConvo('renewed'); }}>{t.dlg.done}</Button>}
      </div>
    </>
  );
}
function PathFrame({n, title, note, children, testId}: {n: number; title: string; note: string; children: ReactNode; testId: string}) {
  return (
    <figure className="un-pframe" data-testid={testId}>
      <figcaption><span className="un-pnum">{n}</span><span><b>{title}</b><span className="un-pnote">{note}</span></span></figcaption>
      <div className="un-pbody">{children}</div>
    </figure>
  );
}
function PathSection({acct}: {acct: Acct}) {
  const t = useTx();
  const page = usePage();
  const d = page.direction;
  const c = {...C.iprally, key: 'iprally-path', signIn: 'ok' as SignIn, until: 'tänään klo 13.00'};
  const line = signInLine(c, t, page.lang);
  return (
    <Section id="s-path" name={t.sections.path} note={t.sectionNotes.path}>
      <p className="un-axis" data-testid="un-axis"><b>{NAMES[d]}:</b> {t.path.axis[d]}</p>
      <div className="un-path" data-testid="un-path" data-direction={d}>
        <PathFrame n={1} testId="path-convo" title={t.path.f1} note={t.path.f1n[d]}>
          <Thread state={page.convo} live />
        </PathFrame>
        <PathFrame n={2} testId="path-acct" title={t.path.f2} note={t.path.f2n[d]}>
          <div className="un-dots" aria-hidden="true">
            {(['ended', 'expiring'] as const).map((a) => <DotPicture key={a} acct={a} />)}
          </div>
          <AccountPicture acct={acct === 'none' ? 'ended' : acct} />
        </PathFrame>
        <PathFrame n={3} testId="path-done" title={t.path.f3} note={t.path.f3n[d]}>
          <div className="ah-modal ig-dlg un-dlg un-dlg-pic" inert>
            <div className="ah-dialog">
              <div className="ig-dh"><Mark p="iprally" small /><h3 className="un-dh">{t.dlg.renewTitle(t.providers.iprally)}</h3></div>
              <div className="ig-flow">
                <p className="ig-result ok"><Icon name="check" /><span><b>{t.dlg.doneRenewLead}</b></span></p>
                <p className="un-donesign"><SignInText c={c} line={line} /></p>
                <DoneEnd onClose={() => {}} />
              </div>
            </div>
          </div>
        </PathFrame>
        <PathFrame n={4} testId="path-after" title={t.path.f4} note={t.path.f4n[d]}>
          <div inert><Thread state={d === 2 ? 'renewed' : 'resumed'} tail /></div>
        </PathFrame>
      </div>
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
                {!ms && l === 'full' ? <span className="ig-lv un-req un-inline"><Icon className="ig-lv-icon" name="question" />{t.requested}</span> : null}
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
  const markIcon = (on: boolean): IconName => (mark(on) === 'ok' ? 'check' : mark(on) === 'bad' ? 'cross' : 'clock');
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
            <input data-testid="paste-input" className="un-input" aria-label={t.dlg.pasteLabel} placeholder="http://localhost:41873/callback?code=…" value={value} onChange={(e) => { setExpired(false); setValue(e.target.value); }} aria-invalid={!!errText || undefined} />
            <Button size="row" variant="secondary" onPress={() => sample('good')}><Icon name="paperclip" />{t.dlg.pasteFromClipboard}</Button>
          </div>
          <ul className="un-checks" aria-live="polite">
            <li data-m={mark(a.local)}><Icon name={markIcon(a.local)} />{t.dlg.checks.local}</li>
            <li data-m={mark(a.code)}><Icon name={markIcon(a.code)} />{t.dlg.checks.code}</li>
            <li data-m={mark(a.attempt && !expired)}><Icon name={markIcon(a.attempt && !expired)} />{t.dlg.checks.attempt}</li>
          </ul>
          {errText ? <p className="ig-err" role="alert" data-testid="paste-error"><Icon name="warning" /><span>{errText}</span></p> : null}
        </li>
      </ol>
      <p className="ig-wait quiet"><Icon name="clock" /><span>{expired ? t.dlg.errExpired : t.dlg.validLeft('8 min 40 s')}</span></p>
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
      <p className="ig-p">{t.dlg.deviceOrg('Example Studio Oy')}</p>
      <div className="ig-code"><code className="ig-code-v">HBQK-7RDM</code><Button size="row" variant="secondary" onPress={() => page.toast(t.dlg.deviceCopy)}><Icon name="copy" />{t.dlg.deviceCopy}</Button></div>
      <div className="ig-row start"><Button size="page" variant="primary" onPress={() => page.toast(t.wouldOpen('microsoft.com/devicelogin'))}><Icon name="external" />{t.dlg.deviceOpen}</Button></div>
      <p className="ig-wait"><span className="ig-spin" aria-hidden="true" /><span>{t.dlg.deviceWait}</span></p>
      <div className="un-review-ctl"><button type="button" data-testid="device-done" onClick={onDone}>{t.dlg.deviceSimulate}</button></div>
    </div>
  );
}
function FormStep({kind, entry, onDone, entryNote}: {kind: Kind; entry: Entry; onDone: () => void; entryNote?: ReactNode}) {
  const t = useTx();
  const imap = kind === 'imap';
  const [a, setA] = useState(imap ? 'aino@posti.example' : 'https://gitlab.example.com');
  const [b, setB] = useState(imap ? 'imap.posti.example' : '');
  const [s, setS] = useState('');
  return (
    <form className="ig-flow-form" onSubmit={(e) => { e.preventDefault(); onDone(); }}>
      {entryNote}
      <p className="ig-p">{imap ? t.dlg.formImapLead : t.dlg.formGitlabLead}</p>
      {entry === 'renew' ? null : <TextField label={imap ? t.dlg.formAddress : t.dlg.formGitlabServer} value={a} onChange={setA} mono={!imap} />}
      {imap && entry !== 'renew' ? <TextField label={t.dlg.formServer} value={b} onChange={setB} mono /> : null}
      <TextField data-testid="form-secret" label={imap ? t.dlg.formPassword : t.dlg.formToken} value={s} onChange={setS} mono hint={imap ? undefined : t.dlg.formTokenHint} />
      <div className="ig-row"><Button data-testid="form-save" size="page" variant="primary" type="submit">{t.dlg.save}</Button></div>
    </form>
  );
}
function DoneStep({kind, entry, level, onClose}: {kind: Kind; entry: Entry; level?: LevelKey; onClose: () => void}) {
  const t = useTx();
  const page = usePage();
  const c: Conn = kind === 'atlassian' ? {...C.atlassian, signIn: 'ok', until: 'tänään klo 13.00', level: level ? {k: level, enforced: false} : C.atlassian.level}
    : kind === 'iprally' ? {...C.iprally, signIn: 'ok', until: 'tänään klo 13.00'}
    : kind === 'gitlab' ? {...C.gitlab, signIn: 'ok', until: '1.3.2027'}
    : kind === 'microsoft' ? (level ? {...C.microsoft, level: {k: level, enforced: true}} : C.microsoft) : C.imap;
  const line = signInLine(c, t, page.lang);
  const p = t.providers[KIND_PROVIDER[kind]];
  return (
    <div className="ig-flow" data-testid="dlg-done">
      <p className="ig-result ok"><Icon name="check" /><span><b>{entry === 'renew' ? t.dlg.doneRenewLead : entry === 'change' ? t.dlg.doneChangeLead(t.levels[level ?? 'read']) : t.dlg.doneLead(p)}</b></span></p>
      <p className="un-donesign"><SignInText c={c} line={line} />{c.level ? <LevelPill c={c} /> : null}</p>
      {entry === 'renew' && kind === 'iprally' ? <DoneEnd live onClose={onClose} /> : (
        <>
          <p className="ig-p">{entry === 'renew' ? t.dlg.doneRenewBody : t.dlg.doneBody}</p>
          <div className="ig-row"><Button data-testid="dlg-finish" size="page" variant="primary" onPress={onClose}>{t.dlg.done}</Button></div>
        </>
      )}
    </div>
  );
}
function DialogHead({p, id, title, onClose}: {p: P; id: string; title: string; onClose: () => void}) {
  const t = useTx();
  return (
    <div className="ig-dh">
      <Mark p={p} small />
      <Heading slot="title" id={id} tabIndex={-1}>{title}</Heading>
      <Button data-testid="dialog-close" size="row" variant="quiet" presentation="icon" aria-label={t.dlg.close} onPress={onClose}><Icon name="cross" /></Button>
    </div>
  );
}
function ConnectDialog({kind, entry, onClose}: {kind: Kind; entry: Entry; onClose: () => void}) {
  const t = useTx();
  const hasLevel = kind === 'atlassian' || kind === 'microsoft';
  const [step, setStep] = useState<'level' | 'signin' | 'done'>(hasLevel && entry !== 'renew' ? 'level' : 'signin');
  const [level, setLevel] = useState<LevelKey>(kind === 'microsoft' ? 'noSend' : entry === 'change' ? 'full' : 'read');
  const p = t.providers[KIND_PROVIDER[kind]];
  const title = entry === 'change' ? t.dlg.changeTitle(p) : entry === 'renew' ? t.dlg.renewTitle(p) : t.dlg.connectTitle(p);
  const curLevel = kind === 'microsoft' ? t.levels.noSend : `${t.levels.full} · ${t.requested}`;
  const note = entry === 'renew'
    ? <p className="ig-notice"><Icon name="info" /><span>{hasLevel ? t.dlg.renewNote(curLevel) : kind === 'gitlab' ? t.dlg.renewToken : kind === 'imap' ? t.dlg.renewPassword : t.dlg.renewNoLevel}</span></p>
    : entry === 'connect' && !hasLevel ? <Warning /> : undefined;
  const done = () => setStep('done');
  const body = step === 'level' ? (
    <div className="ig-flow">
      <LevelStep kind={kind} entry={entry} value={level} setValue={setLevel} />
      <div className="ig-row"><Button size="page" variant="quiet" onPress={onClose}>{t.dlg.cancel}</Button><Button data-testid="dlg-continue" size="page" variant="primary" onPress={() => setStep('signin')}>{t.dlg.continue(kind === 'microsoft' ? 'Microsoft' : p)}</Button></div>
    </div>
  ) : step === 'done' ? <DoneStep kind={kind} entry={entry} level={hasLevel ? level : undefined} onClose={onClose} />
    : kind === 'microsoft' ? <DeviceStep onDone={done} entryNote={note} />
    : kind === 'imap' || kind === 'gitlab' ? <FormStep kind={kind} entry={entry} onDone={done} entryNote={note} />
    : <PasteStep kind={kind} onDone={done} entryNote={note} />;
  return (
    <>
      <DialogHead p={KIND_PROVIDER[kind]} id={`dlg-h-${kind}`} title={title} onClose={onClose} />
      <Steps level={hasLevel && entry !== 'renew'} at={step} />
      {body}
    </>
  );
}
// In place for review: the same dialog body without the overlay.
function InPlace({testId, children}: {testId: string; children: ReactNode}) {
  return (
    <div className="ah-modal ig-dlg un-dlg">
      <AriaDialog className="ah-dialog" data-testid={testId}>{children}</AriaDialog>
    </div>
  );
}
function ConnectSection({kind, entry, setKind, setEntry, reset}: {kind: Kind; entry: Entry; setKind: (k: Kind) => void; setEntry: (e: Entry) => void; reset: () => void}) {
  const t = useTx();
  const hasLevel = kind === 'atlassian' || kind === 'microsoft';
  const entries: Entry[] = hasLevel ? ['connect', 'change', 'renew'] : ['connect', 'renew'];
  return (
    <Section id="s-connect" name={t.sections.connect} note={t.sectionNotes.connect} states={
      <>
        <States prefix="kind" all={KINDS} value={kind} label={t.connKinds} onChange={(k) => { setKind(k); if (!(k === 'atlassian' || k === 'microsoft') && entry === 'change') setEntry('connect'); }} />
        <States prefix="entry" all={entries} value={entry} label={t.entries} onChange={setEntry} />
      </>
    }>
      <InPlace testId="un-connect-dialog"><ConnectDialog key={`${kind}-${entry}`} kind={kind} entry={entry} onClose={reset} /></InPlace>
    </Section>
  );
}

// ---------- Disconnect ----------
function DisconnectDialog({disc, onClose}: {disc: Disc; onClose: () => void}) {
  const t = useTx();
  const page = usePage();
  const [done, setDone] = useState(false);
  const [folder, setFolder] = useState<'keep' | 'trash'>('keep');
  const provider: P = disc === 'atlassian' ? 'atlassian' : disc === 'imap' ? 'imap' : 'google';
  const p = t.providers[provider];
  const c = C[provider];
  const remote = disc === 'atlassian' ? t.disc.atlassianProvider : disc === 'imap' ? t.disc.imapProvider : t.disc.googleProvider;
  const result = disc === 'google' ? t.disc.resGoogle : disc === 'googleFailed' ? t.disc.resGoogleFailed : disc === 'atlassian' ? t.disc.resAtlassian : t.disc.resImap;
  const google = provider === 'google';
  const open = (site: string) => page.toast(t.wouldOpen(site));
  return (
    <>
      <DialogHead p={provider} id={`disc-h-${disc}`} title={t.disc.title(p)} onClose={onClose} />
      <p className="ig-meta un-disc-who">{c.label}</p>
      {done ? (
        <div className="ig-flow" data-testid="disc-result">
          <p className="ig-result ok"><Icon name="check" /><span><b>{t.disc.resLead(p)}</b></span></p>
          <p className={disc === 'google' ? 'ig-p' : 'ig-notice'}>{disc === 'google' ? null : <Icon name="warning" />}<span>{result}</span></p>
          {google ? <p className="ig-p">{folder === 'keep' ? t.disc.resFolderKept('~/cloud/google-drive') : t.disc.resFolderTrash}</p> : null}
          {disc === 'atlassian' ? <div className="ig-row start"><Button size="row" variant="secondary" onPress={() => open('id.atlassian.com')}><Icon name="external" />{t.disc.openAt('id.atlassian.com')}</Button></div> : null}
          {disc === 'googleFailed' ? <div className="ig-row start"><Button size="row" variant="secondary" onPress={() => open('myaccount.google.com')}><Icon name="external" />{t.disc.openAt('myaccount.google.com')}</Button></div> : null}
          <div className="ig-row"><Button data-testid="disc-finish" size="page" variant="primary" onPress={onClose}>{t.dlg.done}</Button></div>
        </div>
      ) : (
        <div className="ig-flow">
          <div className="un-twocol">
            <div><p className="ig-h"><Icon name="trash" />{t.disc.removes}</p><p className="ig-p">{t.disc.removeLocal}</p></div>
            <div><p className="ig-h"><Icon name="globe" />{t.disc.keeps}</p><p className="ig-p">{remote}</p>
              {disc === 'atlassian' ? <Button size="row" variant="quiet" onPress={() => open('id.atlassian.com')}><Icon name="external" />{t.disc.openAt('id.atlassian.com')}</Button> : null}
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
          <div className="ig-row"><Button size="page" variant="quiet" onPress={onClose}>{t.dlg.cancel}</Button><Button data-testid="disc-confirm" size="page" variant="danger" onPress={() => setDone(true)}>{t.disc.confirm}</Button></div>
        </div>
      )}
    </>
  );
}
function DisconnectSection({disc, setDisc, reset}: {disc: Disc; setDisc: (d: Disc) => void; reset: () => void}) {
  const t = useTx();
  const [gen, setGen] = useState(0);
  return (
    <Section id="s-disc" name={t.sections.disconnect} note={t.sectionNotes.disconnect} states={<States prefix="disc" all={DISCS} value={disc} label={t.discStates} onChange={(d) => { setDisc(d); setGen((g) => g + 1); }} />}>
      <InPlace testId="un-disc-dialog"><DisconnectDialog key={`${disc}-${gen}`} disc={disc} onClose={() => { reset(); setGen((g) => g + 1); }} /></InPlace>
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
  const [acct, setAcct] = useState<Acct>(store.acct);
  const [modal, setModal] = useState<Modal>(null);
  const [convo, setConvo] = useState<Convo>(store.convo);
  const [waiting, setWaiting] = useState(false);
  const [obs, setObs] = useState<Record<string, Obs>>({});
  const [gen, setGen] = useState(0);
  const [inPlace, setInPlace] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  const t = useTx();
  const all = [...Object.values(C), ...S.map((s) => s.c)];
  // The list is drawn from stored state; checks that are safe start after it.
  useEffect(() => {
    setObs(Object.fromEntries(all.filter((c) => c.safeCheck).map((c) => [c.key, 'checking' as Obs])));
    const id = setTimeout(() => setObs(Object.fromEntries(all.filter((c) => c.safeCheck).map((c) => [c.key, 'live' as Obs]))), 1200);
    return () => clearTimeout(id);
  }, [gen]); // eslint-disable-line react-hooks/exhaustive-deps
  const page: Page = {
    direction, lang,
    obs: (c) => obs[c.key.replace(/-ph\d$/, '')] ?? 'stored',
    check: (c) => {
      if (!c.safeCheck) { setMessage(t.observed.storedWhy); return; }
      setObs((o) => ({...o, [c.key]: 'checking'}));
      setTimeout(() => setObs((o) => ({...o, [c.key]: 'live'})), 900);
    },
    dialog: (k, e) => setModal({type: 'connect', kind: k, entry: e}),
    disconnect: (d) => setModal({type: 'disc', disc: d}),
    toast: setMessage,
    convo, setConvo,
    // Only Paluulinkki carries the conversation along with the link.
    waiting: waiting && convo === 'ended',
    openFromReply: () => setWaiting(direction === 1),
  };
  useEffect(() => { Object.assign(store, {lang, list, kind, entry, disc, acct, convo}); }, [lang, list, kind, entry, disc, acct, convo]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { setPersonalLanguage(lang); document.documentElement.lang = lang; }, [lang]);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 3500); return () => clearTimeout(id); }, [message]);
  const reset = () => { setConvo('ended'); setWaiting(false); setList('full'); setKind('atlassian'); setEntry('connect'); setDisc('google'); setAcct('ended'); setModal(null); setGen((g) => g + 1); };
  const close = () => setModal(null);
  return (
    <PageCtx.Provider value={page}>
      <div className="un-review" data-direction={direction}>
        <header className="un-bar" ref={bar}>
          <strong className="un-title">{t.title}</strong>
          <label>{t.language} <select data-testid="un-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="fi">Suomi</option><option value="en">English</option></select></label>
          <label>{t.theme} <select data-testid="un-theme" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="light">{t.light}</option><option value="dark">{t.dark}</option></select></label>
          <span className="un-barstates">{t.convoLabel} <States prefix="convo" all={CONVOS} value={convo} label={t.convoStates} onChange={(v) => { setConvo(v); setWaiting(false); }} /></span>
          <span className="un-barstates">{t.acctLabel} <States prefix="acct" all={ACCTS} value={acct} label={t.acctStates} onChange={setAcct} /></span>
          <button type="button" data-testid="un-reset" onClick={reset}>{t.reset}</button>
          <ol className="un-lines" data-testid="direction-lines">
            <li className="un-lead">{t.lines[0]}</li>
            {t.lines.slice(1).map((l, i) => <li key={l} data-current={i === direction || undefined}>{l}</li>)}
          </ol>
        </header>
        <main className="un-stage" key={gen}>
          <PathSection acct={acct} />
          <SettingsFrame list={list} setList={setList} />
          <AccountSection acct={acct} />
          <StatesSection />
          <ConnectSection key={inPlace} kind={kind} entry={entry} setKind={setKind} setEntry={setEntry} reset={() => setInPlace((n) => n + 1)} />
          <DisconnectSection disc={disc} setDisc={setDisc} reset={() => setInPlace((n) => n + 1)} />
        </main>
        {modal ? (
          <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) close(); }}>
            <Modal className="ah-modal ig-dlg">
              <AriaDialog className="ah-dialog" data-testid="un-modal" aria-labelledby={modal.type === 'connect' ? `dlg-h-${modal.kind}` : `disc-h-${modal.disc}`}>
                {modal.type === 'connect' ? <ConnectDialog kind={modal.kind} entry={modal.entry} onClose={close} /> : <DisconnectDialog disc={modal.disc} onClose={close} />}
              </AriaDialog>
            </Modal>
          </ModalOverlay>
        ) : null}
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
