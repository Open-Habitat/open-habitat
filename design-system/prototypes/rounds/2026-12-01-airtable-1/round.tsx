import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Radio, RadioGroup} from 'react-aria-components';

export const title = 'Airtable-integraatio · kierros 1';
export const check = {
  ready: '.at-bar',
  clicks: [
    ['[data-testid="card-wider"]', '[data-testid="conv-multi"]', '[data-testid="permission-allow"]'],
    ['[data-testid="card-two"]', '[data-testid="at-preview-more"]', '[data-testid="conn-paste"]'],
    ['[data-testid="card-unknown"]', '[data-testid="bases-duplicates"]', '[data-testid="rec-remove"]'],
  ],
};

import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/ExplainMode.css';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {AgentWarning, GrantLimits, LetterMark, ProviderMark, providerCopy} from '../../../../web/src/components/Integrations';
import {type Permission, PermissionLine, PermissionQuestion} from '../../../../web/src/components/PermissionQuestion';
import {TextField} from '../../../../web/src/components/Primitives';
import {setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {integrationsText} from '../../../../web/src/text/integrations';
import {roundText} from './text';
import './round.css';

// Airtable integration, round 1 (issue airtable-integration, design.md §8).
// The design is chosen: official MCP + OAuth, Vain luku by default with
// separate record and schema levels, bases chosen in Airtable, a question
// for every write and workers that return a proposal. The page shows all six
// surfaces at once. The picker varies only the two elements the design
// leaves open, on one axis (how much of the truth is spelled out inline):
//   1 · Rinnakkain  the card: requested and granted scopes side by side;
//                   the multi-record question: a table of records × fields.
//   2 · Poikkeus    the card: only the agent's level, a notice only when
//                   Airtable's grant differs, scopes behind a disclosure;
//                   the question: one summary line, three examples, Show all.
//   3 · Kyvyt       the card: three abilities with a state each;
//                   the question: records grouped by the change they get.
// The two elements are independent; Jari may take one from each.
// Production, unchanged: GrantLimits, AgentWarning, LetterMark, ProviderMark,
// ControlButton, Icon, TextField, the ig-* card/tile/dialog styles,
// PermissionQuestion and PermissionLine, ConversationTimeline, UserMessage,
// AssistantMessage, the Explain card styles. The multi-record preview is put
// into the production question under its consequence line through a portal:
// production has no slot for it, so the preview is a proposed addition
// (a typed target list in the question), not a change made here.
// Every base, record, user ID and client ID is synthetic.

type Lang = 'fi' | 'en';
type Level = 'read' | 'records' | 'schema';
type Observed = Level | 'unknown';
type CardState = 'none' | 'read' | 'two' | 'wider' | 'unknown';
type ConnState = 'level' | 'open' | 'paste' | 'denied' | 'bad' | 'expired' | 'wider' | 'done' | 'change';
type BaseState = 'list' | 'loading' | 'pages' | 'empty' | 'duplicates' | 'revoked' | 'unavailable';
type RecState = 'stale' | 'rejected' | 'org' | 'throttled' | 'monthly' | 'relogin' | 'remove';
type ConvState = 'single' | 'multi' | 'deleteRecords' | 'deleteTable' | 'field' | 'stale' | 'unknown' | 'worker' | 'viewer';

const params = new URLSearchParams(location.search);
const NAMES = ['Rinnakkain', 'Poikkeus', 'Kyvyt'];
const pick = <T extends string>(key: string, all: readonly T[], fallback: T): T => (all.includes(params.get(key) as T) ? (params.get(key) as T) : fallback);
const CARD_STATES = ['none', 'read', 'two', 'wider', 'unknown'] as const;
const CONN_STATES = ['level', 'open', 'paste', 'denied', 'bad', 'expired', 'wider', 'done', 'change'] as const;
const BASE_STATES = ['list', 'loading', 'pages', 'empty', 'duplicates', 'revoked', 'unavailable'] as const;
const REC_STATES = ['stale', 'rejected', 'org', 'throttled', 'monthly', 'relogin', 'remove'] as const;
const CONV_STATES = ['single', 'multi', 'deleteRecords', 'deleteTable', 'field', 'stale', 'unknown', 'worker', 'viewer'] as const;

// Survives the picker's re-mount, so switching direction keeps the states.
const store = {
  lang: pick<Lang>('lang', ['fi', 'en'], 'fi'),
  card: pick<CardState>('card', CARD_STATES, 'two'),
  conn: pick<ConnState>('conn', CONN_STATES, 'level'),
  bases: pick<BaseState>('bases', BASE_STATES, 'list'),
  rec: pick<RecState>('rec', REC_STATES, 'stale'),
  conv: pick<ConvState>('conv', CONV_STATES, 'multi'),
};
setPersonalLanguage(store.lang);

// ---------- Synthetic Airtable ----------
const READ = ['data.records:read', 'schema.bases:read', 'data.recordComments:read', 'workspacesAndBases:read'];
const SCOPES: Record<Level, string[]> = {
  read: READ,
  records: [...READ, 'data.records:write'],
  schema: [...READ, 'data.records:write', 'schema.bases:write'],
};
const ALL_SCOPES = SCOPES.schema;
const RANK: Record<Level, number> = {read: 0, records: 1, schema: 2};
type Conn = {id: string; user?: string; requested: Level; observed: Observed; bases: number};
const CONNS: Record<CardState, Conn[]> = {
  none: [],
  read: [{id: 'air1', user: 'usr8fK2mQ4nT6pVb', requested: 'read', observed: 'read', bases: 3}],
  two: [
    {id: 'air1', user: 'usr8fK2mQ4nT6pVb', requested: 'read', observed: 'read', bases: 3},
    {id: 'air2', user: 'usr3HcW9xLp1RzQe', requested: 'records', observed: 'schema', bases: 1},
  ],
  wider: [{id: 'air1', user: 'usr8fK2mQ4nT6pVb', requested: 'read', observed: 'records', bases: 3}],
  unknown: [{id: 'air1', requested: 'read', observed: 'unknown', bases: 3}],
};
type Base = {name: string; id: string; role: string; interfaceOnly?: boolean; revoked?: boolean};
const BASES: Base[] = [
  {name: 'Projektit', id: 'appQ7m2Xk9LbT4sNe', role: 'edit'},
  {name: 'Toimittajat', id: 'appW3nR8vC1hJ6dYa', role: 'edit'},
  {name: 'Rekrytointi', id: 'appH5tK2pZ9xM4qLb', role: 'read'},
];
const MORE_BASES: Base[] = [
  {name: 'Markkinointikalenteri', id: 'appR2bN7wQ4kX8mTe', role: 'comment'},
  {name: 'Laitteet', id: 'appF9cL3sV6hJ1pZa', role: 'edit'},
  {name: 'Asiakaspalaute', id: 'appK4dM8tY2nB7qWc', role: 'read'},
  {name: 'Tapahtumat 2026', id: 'appT6eP1uX9mC3rLd', role: 'create'},
  {name: 'Tarjouspyynnöt', id: 'appB8fQ5vZ3kD6sNf', role: 'edit'},
];
const PAGE2: Base[] = [
  {name: 'Koulutukset', id: 'appN1gR7wA4lE9tPg', role: 'read'},
  {name: 'Sopimusarkisto', id: 'appM3hS9xB6mF2uQh', role: 'comment'},
];
const DUPLICATES: Base[] = [
  {name: 'Projektit', id: 'appQ7m2Xk9LbT4sNe', role: 'edit'},
  {name: 'Projektit', id: 'appD2kV6nP8rG1wYz', role: 'comment'},
  {name: 'Toimittajat', id: 'appW3nR8vC1hJ6dYa', role: 'edit'},
  {name: 'Asiakaspalaute', id: 'appK4dM8tY2nB7qWc', role: 'read', interfaceOnly: true},
];
const CLIENT_ID = '7c1e4a92-5b3d-4f08-9e61-2d8a0b7f3c45';
type Task = {name: string; id: string; from: string};
const TASKS: Task[] = [
  ['Asiakasportaalin uudistus', 'recA1kT8mQ2xN5pLb', 'Käynnissä'],
  ['Hinnaston päivitys', 'recB2lU9nR3yO6qMc', 'Käynnissä'],
  ['Toimistomuutto', 'recC3mV1oS4zP7rNd', 'Odottaa'],
  ['Tietosuojakoulutus', 'recD4nW2pT5aQ8sOe', 'Käynnissä'],
  ['Laskutusjärjestelmän vaihto', 'recE5oX3qU6bR9tPf', 'Käynnissä'],
  ['Henkilöstökysely', 'recF6pY4rV7cS1uQg', 'Odottaa'],
  ['Verkkosivujen saavutettavuus', 'recG7qZ5sW8dT2vRh', 'Käynnissä'],
  ['Joulujuhlan järjestelyt', 'recH8rA6tX9eU3wSi', 'Käynnissä'],
  ['Varmuuskopioiden testaus', 'recI9sB7uY1fV4xTj', 'Odottaa'],
  ['Sopimusten uusinta', 'recJ1tC8vZ2gW5yUk', 'Käynnissä'],
  ['Toimittaja-arviointi', 'recK2uD9wA3hX6zVl', 'Käynnissä'],
  ['Budjetin seuranta Q4', 'recL3vE1xB4iY7aWm', 'Käynnissä'],
].map(([name, id, from]) => ({name, id, from}));
const DONE_ON = '1.12.2026';

const ARGS: Record<string, string> = {
  single: JSON.stringify({baseId: BASES[0].id, tableId: 'tblT4sk2Lm8Qw1Xe', records: [{id: TASKS[0].id, fields: {Tila: 'Valmis'}}]}, null, 1),
  multi: JSON.stringify({baseId: BASES[0].id, tableId: 'tblT4sk2Lm8Qw1Xe', records: TASKS.map((t) => ({id: t.id, fields: {Tila: 'Valmis', Valmistunut: '2026-12-01'}}))}, null, 1),
  deleteRecords: JSON.stringify({baseId: BASES[1].id, tableId: 'tblS9pl4Rk2Vn7Ya', recordIds: ['recT1aF4gH7jK2lMn', 'recT2bG5hJ8kL3mNo', 'recT3cH6jK9lM4nOp']}, null, 1),
  deleteTable: JSON.stringify({baseId: BASES[0].id, tableId: 'tblOld23Xv5Nk8Qe'}, null, 1),
  field: JSON.stringify({baseId: BASES[1].id, tableId: 'tblS9pl4Rk2Vn7Ya', field: {name: 'Sopimus päättyy', type: 'date', options: {dateFormat: {name: 'european'}}}}, null, 1),
  worker: JSON.stringify({baseId: BASES[1].id, tableId: 'tblS9pl4Rk2Vn7Ya', records: [['recW1', 'Aino Lehto'], ['recW2', 'Eero Salo'], ['recW3', 'Mira Koski'], ['recW4', 'Juho Niemi']].map(([id, n]) => ({id: `${id}aB3cD4eF5gH`, fields: {Yhteyshenkilö: n}}))}, null, 1),
};
const TOOL: Record<string, [string, string]> = {
  single: ['air1-records', 'update_records_for_table'],
  multi: ['air1-records', 'update_records_for_table'],
  deleteRecords: ['air1-records', 'delete_records_for_table'],
  deleteTable: ['air1-schema', 'delete_table'],
  field: ['air1-schema', 'create_field'],
  worker: ['air1-records', 'update_records_for_table'],
};

let toast: (m: string) => void = () => {};
/** Moves the connect dialog to a stage and scrolls to it. */
let goConnect: (s: ConnState) => void = () => {};
const Tx = () => useText(roundText);
const clock = (lang: Lang) => (lang === 'fi' ? '11.58' : '11:58 AM');

// ---------- Small pieces ----------
function States<T extends string>({prefix, all, value, label, onChange}: {prefix: string; all: readonly T[]; value: T; label: Record<T, string>; onChange: (v: T) => void}) {
  const t = Tx();
  return (
    <div className="at-states" role="group" aria-label={t.state}>
      {all.map((s) => (
        <button key={s} type="button" data-testid={`${prefix}-${s}`} aria-pressed={value === s} onClick={() => onChange(s)}>{label[s]}</button>
      ))}
    </div>
  );
}
function Section({id, name, note, states, children}: {id: string; name: string; note: string; states?: ReactNode; children: ReactNode}) {
  return (
    <section className="at-section" id={id} aria-labelledby={`${id}-h`}>
      <header className="at-shead">
        <h2 id={`${id}-h`} className="at-h2">{name}</h2>
        <p className="at-note">{note}</p>
        {states}
      </header>
      {children}
    </section>
  );
}
const Mark = ({small}: {small?: boolean}) => <LetterMark mark="At" tone={3} small={small} />;
function LevelPill({level}: {level: Level}) {
  const t = Tx();
  const wide = level !== 'read';
  return (
    <span className={`ig-lv ${wide ? 'full' : 'narrow'}`} data-testid="airtable-level" data-level={level}>
      <Icon className="ig-lv-icon" name={wide ? 'key' : 'lock'} />{t.levels[level]}
    </span>
  );
}
function ExternalAction({children, testId}: {children: ReactNode; testId?: string}) {
  return (
    <Button data-testid={testId} size="row" variant="secondary" onPress={() => toast('Avaisi Airtablen sivun uuteen välilehteen.')}>
      <Icon name="external" />{children}
    </Button>
  );
}
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});

// ---------- 1 · The card: requested vs granted (the open element) ----------
function grantDiff(c: Conn) {
  if (c.observed === 'unknown') return 'unknown' as const;
  return RANK[c.observed] > RANK[c.requested] ? 'wider' as const : RANK[c.observed] < RANK[c.requested] ? 'narrower' as const : 'same' as const;
}
// 1 · Rinnakkain: every scope, requested beside granted.
function GrantSide({c}: {c: Conn}) {
  const t = Tx();
  const req = SCOPES[c.requested];
  const got = c.observed === 'unknown' ? undefined : SCOPES[c.observed];
  return (
    <div className="at-grant-side" data-testid="grant-side">
      <table>
        <thead><tr><th scope="col">{t.scopesTitle(ALL_SCOPES.length)}</th><th scope="col">{t.requested}</th><th scope="col">{t.observed}</th></tr></thead>
        <tbody>
          {ALL_SCOPES.map((s) => {
            const r = req.includes(s);
            const g = got ? got.includes(s) : undefined;
            const odd = g !== undefined && r !== g;
            return (
              <tr key={s} data-odd={odd || undefined}>
                <th scope="row"><span>{t.scopeNames[s]}</span><code>{s}</code></th>
                <td><Yes on={r} /></td>
                <td>{g === undefined ? <span className="at-unk"><Icon name="question" />{t.unknownWord}</span> : <Yes on={g} odd={odd} />}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {grantDiff(c) === 'wider' ? <p className="at-gnote"><Icon name="warning" /><span>{t.widerBody}</span></p> : null}
      {grantDiff(c) === 'unknown' ? <p className="at-gnote"><Icon name="question" /><span>{t.unknownBody}</span></p> : null}
    </div>
  );
}
function Yes({on, odd}: {on: boolean; odd?: boolean}) {
  const t = Tx();
  return <span className={`at-yes${on ? ' on' : ''}${odd ? ' odd' : ''}`}><Icon name={on ? 'check' : 'slash'} />{on ? t.yes : t.no}</span>;
}
// 2 · Poikkeus: nothing unless the grant differs; scopes behind a disclosure.
function GrantException({c}: {c: Conn}) {
  const t = Tx();
  const d = grantDiff(c);
  const got = c.observed === 'unknown' ? [] : SCOPES[c.observed];
  return (
    <>
      {d === 'wider' ? (
        <div className="ig-warn at-exc" role="status" data-testid="grant-exception">
          <Icon name="warning" />
          <div><strong>{t.widerLead}</strong> {t.widerBody}<div className="at-exc-act"><ExternalAction>{t.changeInAirtable}</ExternalAction></div></div>
        </div>
      ) : null}
      {d === 'unknown' ? (
        <p className="ig-notice at-exc" role="status" data-testid="grant-exception"><Icon name="question" /><span><strong>{t.unknownLead}</strong> {t.unknownBody}</span></p>
      ) : null}
      {got.length ? (
        <details className="ig-grant at-grant-list" data-testid="grant-list">
          <summary>{t.scopesTitle(got.length)}</summary>
          <ul>{got.map((s) => <li key={s}><Icon name="check" /><code title={s}>{s}</code><span className="at-scope-name">{t.scopeNames[s]}</span></li>)}</ul>
        </details>
      ) : null}
    </>
  );
}
// 3 · Kyvyt: three abilities, each with its state.
function GrantAbilities({c}: {c: Conn}) {
  const t = Tx();
  const rows: Level[] = ['read', 'records', 'schema'];
  return (
    <ul className="at-abilities" data-testid="grant-abilities">
      {rows.map((l) => {
        const r = RANK[c.requested] >= RANK[l];
        const g = c.observed === 'unknown' ? undefined : RANK[c.observed] >= RANK[l];
        const st = g === undefined ? 'unknown' : r && g ? 'on' : !r && g ? 'extra' : r && !g ? 'missing' : 'off';
        const icon: IconName = st === 'on' ? 'check' : st === 'extra' || st === 'missing' ? 'warning' : st === 'unknown' ? 'question' : 'slash';
        return (
          <li key={l} data-state={st}>
            <Icon name={l === 'read' ? 'eye' : l === 'records' ? 'pencil' : 'grid'} />
            <span className="at-ab-name">{t.abilities[l]}</span>
            <span className="at-ab-state"><Icon name={icon} />{t.abilityState[st]}</span>
          </li>
        );
      })}
      {grantDiff(c) === 'wider' ? <li className="at-ab-note"><span>{t.widerBody}</span><ExternalAction>{t.changeInAirtable}</ExternalAction></li> : null}
      {grantDiff(c) === 'unknown' ? <li className="at-ab-note"><span>{t.unknownBody}</span></li> : null}
    </ul>
  );
}
const GRANTS = [GrantSide, GrantException, GrantAbilities];

function AirtableCard({c, direction, lang}: {c: Conn; direction: number; lang: Lang}) {
  const t = Tx();
  const it = useText(integrationsText);
  const Grant = GRANTS[direction];
  const writes = (l: Level) => RANK[c.requested] >= RANK[l];
  const unknown = c.observed === 'unknown';
  const status = (
    <div className="ig-sv">
      <span className={`ig-st ${unknown ? 'warn' : 'ok'}`}><Icon name={unknown ? 'question' : 'check'} />{unknown ? t.unknownState : t.works}</span>
      <span className="ig-meta">{it.checkedAt(clock(lang))}</span>
    </div>
  );
  return (
    <article className="ig-card" data-testid={`airtable-card-${c.id}`} aria-label={`${t.airtable} · ${c.id}`}>
      <div className="ig-acc">
        <Mark />
        <div>
          <span className="ig-rn">{t.airtable}</span>
          <span className="ig-meta">{t.conn(c.id)} · {c.user ? <>{t.userId('')}<code>{c.user}</code></> : t.userUnknown}</span>
        </div>
        <LevelPill level={c.requested} />
        <Button data-testid="airtable-change-level" size="row" variant="secondary" onPress={() => { goConnect('change'); }}>{it.changeLevel}</Button>
        <Button size="row" variant="quiet" onPress={() => toast(it.checkedAt(clock(lang)))}><Icon name="refresh" />{it.check}</Button>
        <Button size="row" variant="quiet" onPress={() => scrollTo('s-recovery')}>{it.remove}</Button>
      </div>
      <div className="at-grant" data-direction={direction}><Grant c={c} /></div>
      <div className="ig-svc">
        <span className="ig-ic sm"><Icon name="table" /></span>
        <div><span className="ig-rn">{t.svcRecords} <code className="at-ns">{c.id}-records</code></span><span className="ig-meta">{writes('records') ? t.svcRecordsGets.write : t.svcRecordsGets.read}</span></div>
        {status}
      </div>
      <div className="ig-svc">
        <span className="ig-ic sm"><Icon name="grid" /></span>
        <div><span className="ig-rn">{t.svcSchema} <code className="at-ns">{c.id}-schema</code></span><span className="ig-meta">{writes('schema') ? t.svcSchemaGets.write : t.svcSchemaGets.read}</span></div>
        {status}
      </div>
      <div className="ig-svc">
        <span className="ig-ic sm"><Icon name="folder" /></span>
        <div><span className="ig-rn">{t.basesRow}</span><span className="ig-meta">{t.basesCount(c.bases)}</span></div>
        <div className="ig-sv"><Button size="row" variant="quiet" data-testid={`bases-open-${c.id}`} onPress={() => scrollTo('s-bases')}>{t.basesShow}</Button></div>
      </div>
    </article>
  );
}
function CardSection({direction, lang, state, setState}: {direction: number; lang: Lang; state: CardState; setState: (s: CardState) => void}) {
  const t = Tx();
  const it = useText(integrationsText);
  const conns = CONNS[state];
  const tile = (id: 'airtable' | 'atlassian' | 'dropbox') => (
    <div className="ig-tile" key={id} data-testid={`integration-tile-${id}`}>
      {id === 'airtable' ? <Mark /> : <ProviderMark provider={id} />}
      <div>
        <span className="ig-rn">{id === 'airtable' ? t.airtable : providerCopy[id].name}</span>
        <span className="ig-meta">{id === 'airtable' ? t.tileServices : id === 'atlassian' ? 'Jira · Confluence' : 'Dropbox'}</span>
      </div>
      <Button data-testid={id === 'airtable' ? 'airtable-connect-open' : undefined} size="row" variant="secondary" onPress={() => { if (id === 'airtable') goConnect('level'); else toast('Ei tällä kierroksella.'); }}>{it.connect}</Button>
    </div>
  );
  return (
    <Section id="s-card" name={t.sections.card} note={t.sectionNotes.card} states={<States prefix="card" all={CARD_STATES} value={state} label={t.cardStates} onChange={setState} />}>
      <div className="ig-main at-ig">
        <GrantLimits />
        {conns.length ? (
          <section className="ig-provider" aria-label={t.airtable}>
            {conns.map((c) => <AirtableCard key={c.id} c={c} direction={direction} lang={lang} />)}
            <div className="ig-another"><Button size="row" variant="quiet" onPress={() => goConnect('level')}><Icon name="plus" />{t.addAnother}</Button></div>
          </section>
        ) : null}
        <h3 className="at-h3">{t.otherTiles}</h3>
        <div className="ig-tiles">
          {conns.length ? null : tile('airtable')}
          {tile('atlassian')}
          {tile('dropbox')}
        </div>
      </div>
    </Section>
  );
}

// ---------- 2 · Connect / change level ----------
function Levels({value, onChange}: {value: Level; onChange: (l: Level) => void}) {
  const t = Tx();
  return (
    <RadioGroup className="ig-levels" aria-label={t.chooseLevel} value={value} onChange={(v) => onChange(v as Level)}>
      {(['read', 'records', 'schema'] as Level[]).map((l) => (
        <Radio key={l} value={l} className="ig-level" data-testid={`airtable-level-${l}`}>
          <span className="ig-level-dot" aria-hidden="true" />
          <span className="ig-level-body">
            <b className="ig-level-name">{t.levels[l]}</b>
            <span className="ig-meta">{t.levelSum[l]} {t.levelNote[l]}</span>
          </span>
        </Radio>
      ))}
    </RadioGroup>
  );
}
function Expect() {
  const it = useText(integrationsText);
  const t = Tx();
  return (
    <div className="ig-expect" role="note">
      <Icon name="info" />
      <div><strong>{it.errorPageLead}</strong> {it.errorPageBody('airtable.com', <code>{t.redirectPrefix}</code>)}</div>
    </div>
  );
}
function ConnectBody({state, setState}: {state: ConnState; setState: (s: ConnState) => void}) {
  const t = Tx();
  const it = useText(integrationsText);
  const [level, setLevel] = useState<Level>(state === 'change' ? 'records' : 'read');
  const [value, setValue] = useState(state === 'bad' ? 'https://airtable.com/oauth2/v1/authorize?client_id=…' : '');
  const cancel = <Button data-testid="cancel" size="page" variant="secondary" onPress={() => toast('Peruuta sulkisi ikkunan; aiempi yhteys säilyy.')}>{it.cancel}</Button>;
  switch (state) {
    case 'level':
    case 'change':
      return (
        <div className="ig-flow">
          {state === 'change' ? (
            <p className="ig-p at-from">{t.changeFrom}: <LevelPill level="read" /></p>
          ) : <AgentWarning />}
          <p className="ig-h">{t.chooseLevel}</p>
          <Levels value={level} onChange={setLevel} />
          <p className="ig-p">{state === 'change' ? t.changeKeeps : t.basesNext}</p>
          {state === 'change' ? <p className="ig-p">{t.sameUser}</p> : null}
          <div className="ig-row">{cancel}<Button data-testid="conn-continue" size="page" variant="primary" onPress={() => setState('open')}>{t.continueAirtable}</Button></div>
        </div>
      );
    case 'open':
      return (
        <div className="ig-flow">
          <p className="ig-h">{it.signInAt('airtable.com')}</p>
          <p className="ig-p">{t.siteAsks}</p>
          <p className="ig-notice"><Icon name="info" /><span>{t.pickBases}</span></p>
          <Expect />
          <div className="ig-row start"><Button size="page" variant="primary" onPress={() => setState('paste')}><Icon name="external" />{it.open('airtable.com')}</Button></div>
          <div className="ig-row">{cancel}</div>
        </div>
      );
    case 'paste':
    case 'bad':
      return (
        <form className="ig-flow-form" onSubmit={(e) => { e.preventDefault(); setState(value.startsWith(t.redirectPrefix) ? 'done' : 'bad'); }}>
          <p className="ig-h">{it.pasteWhere('airtable.com')}</p>
          <Expect />
          <ol className="ig-how"><li>{it.approveTab}</li><li>{it.copyAddress}</li></ol>
          <TextField data-testid="integration-redirect-input" label={it.returnAddress} value={value} onChange={setValue} mono />
          {state === 'bad' ? <p className="ig-err" role="alert"><Icon name="warning" /><span>{it.notThatAddress(t.redirectPrefix)}</span></p> : null}
          <p className="ig-wait quiet"><Icon name="clock" /><span>{it.validFor} <b>9 min</b>. <span className="ig-link">{it.openAgain('airtable.com')}</span></span></p>
          <div className="ig-row">{cancel}<Button data-testid="integration-connect" size="page" variant="primary" type="submit">{it.connectSubmit}</Button></div>
        </form>
      );
    case 'denied':
    case 'expired':
      return (
        <div className="ig-flow">
          <p className="ig-err" role="alert"><Icon name="warning" /><span><b>{state === 'denied' ? t.deniedLead : t.expiredLead}</b> {state === 'denied' ? t.deniedBody : t.expiredBody}</span></p>
          <div className="ig-row">{cancel}<Button size="page" variant="primary" onPress={() => setState('level')}>{state === 'denied' ? t.tryAgain : t.startOver}</Button></div>
        </div>
      );
    case 'wider':
      return (
        <div className="ig-flow">
          <p className="ig-result"><Icon name="check" /><span><b>{t.doneLead}</b></span></p>
          <div className="ig-warn" role="status"><Icon name="warning" /><div><strong>{t.widerLead}</strong> {t.widerResultBody}</div></div>
          <div className="ig-row"><ExternalAction>{t.changeInAirtable}</ExternalAction><Button size="page" variant="primary" onPress={() => toast(t.done)}>{t.done}</Button></div>
        </div>
      );
    case 'done':
      return (
        <div className="ig-flow">
          <p className="ig-result"><Icon name="check" /><span><b>{t.doneLead}</b></span></p>
          <p className="ig-p">{t.doneBody(3)}</p>
          <div className="ig-row"><Button size="page" variant="primary" onPress={() => toast(t.done)}>{t.done}</Button></div>
        </div>
      );
  }
}
function ConnectSection({state, setState}: {state: ConnState; setState: (s: ConnState) => void}) {
  const t = Tx();
  return (
    <Section id="s-connect" name={t.sections.connect} note={t.sectionNotes.connect} states={<States prefix="conn" all={CONN_STATES} value={state} label={t.connStates} onChange={setState} />}>
      <div className="ah-modal ig-dlg at-dlg">
        <div className="ah-dialog" role="dialog" aria-labelledby="at-dlg-h" data-testid="airtable-connect-dialog">
          <div className="ig-dh"><Mark small /><h2 id="at-dlg-h">{state === 'change' ? t.changeTitle : t.connectTitle}</h2></div>
          <ConnectBody key={state} state={state} setState={setState} />
        </div>
      </div>
    </Section>
  );
}

// ---------- 3 · Bases ----------
function BasesSection({state, setState, lang}: {state: BaseState; setState: (s: BaseState) => void; lang: Lang}) {
  const t = Tx();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [state]);
  const list = state === 'pages' ? [...BASES, ...MORE_BASES, ...(more ? PAGE2 : [])] : state === 'duplicates' ? DUPLICATES : state === 'revoked' ? BASES.map((b) => (b.name === 'Rekrytointi' ? {...b, revoked: true} : b)) : BASES;
  const row = (b: Base) => (
    <li key={b.id} className="at-base" data-revoked={b.revoked || undefined} data-testid="airtable-base">
      <span className="ig-ic sm"><Icon name={b.revoked ? 'slash' : 'table'} /></span>
      <div>
        <span className="ig-rn">{b.name}</span>
        <code className="at-id">{b.id}</code>
        {b.interfaceOnly ? <span className="ig-meta at-warnline"><Icon name="info" />{t.interfaceOnly}</span> : null}
        {b.revoked ? <span className="ig-meta">{t.revokedNote}</span> : null}
      </div>
      <span className="ig-meta at-role">{b.revoked ? t.revokedRow : t.roleLabel(t.role[b.role])}</span>
    </li>
  );
  return (
    <Section id="s-bases" name={t.sections.bases} note={t.sectionNotes.bases} states={<States prefix="bases" all={BASE_STATES} value={state} label={t.baseStates} onChange={setState} />}>
      <article className="ig-card at-bases" data-testid="airtable-bases">
        <div className="ig-acc">
          <Mark small />
          <div><span className="ig-rn">{t.basesRow} · <code>air1</code></span><span className="ig-meta">{t.basesLead}</span></div>
        </div>
        <div className="at-bases-actions">
          <Button size="row" variant="secondary" presentation="icon" aria-label={t.refresh} title={t.refresh} onPress={() => toast(t.loading)}><Icon name="refresh" /></Button>
          <ExternalAction testId="bases-change">{t.changeInAirtable}</ExternalAction>
          {state !== 'loading' && state !== 'unavailable' ? <span className="ig-meta">{t.checked(clock(lang))}</span> : null}
        </div>
        {state === 'loading' ? <p className="ig-st at-pad"><span className="ig-spin" aria-hidden="true" />{t.loading}</p> : null}
        {state === 'unavailable' ? (
          <div className="at-pad"><p className="ig-notice" role="status"><Icon name="warning" /><span><strong>{t.unavailableLead}</strong> {t.unavailableBody}</span></p></div>
        ) : null}
        {state === 'empty' ? (
          <div className="at-pad"><p className="ig-notice" role="status"><Icon name="info" /><span><strong>{t.emptyLead}</strong> {t.emptyBody}</span></p></div>
        ) : null}
        {state === 'duplicates' ? <p className="ig-meta at-pad at-dupnote"><Icon name="info" />{t.dupNote}</p> : null}
        {['list', 'pages', 'duplicates', 'revoked'].includes(state) ? <ul className="at-baselist">{list.map(row)}</ul> : null}
        {state === 'pages' && !more ? (
          <div className="at-more"><span className="ig-meta">{t.pageOf(list.length)}</span><Button data-testid="bases-more" size="row" variant="secondary" onPress={() => setMore(true)}>{t.loadMore}</Button></div>
        ) : null}
      </article>
    </Section>
  );
}

// ---------- 4 · Recovery and removal ----------
function RecoverySection({state, setState}: {state: RecState; setState: (s: RecState) => void}) {
  const t = Tx();
  const it = useText(integrationsText);
  const [copied, setCopied] = useState(false);
  const body: Record<Exclude<RecState, 'remove'>, {lead: string; text: string; tone: 'warn' | 'notice'; icon: IconName; act?: ReactNode; level: string}> = {
    stale: {lead: t.staleLead, text: t.staleBody, tone: 'notice', icon: 'clock', level: t.unknownState, act: <Button size="row" variant="secondary" onPress={() => toast(t.works)}><Icon name="refresh" />{it.check}</Button>},
    rejected: {lead: t.rejectedLead, text: t.rejectedBody, tone: 'warn', icon: 'warning', level: it.signInAgain, act: <Button data-testid="integration-reauth" size="row" variant="primary" onPress={() => goConnect('open')}>{it.signInAgain}</Button>},
    org: {lead: t.orgLead, text: t.orgBody, tone: 'warn', icon: 'users', level: '', act: (
      <span className="at-client"><span className="ig-meta">{t.clientId}</span><code>{CLIENT_ID}</code>
        <Button size="row" variant="secondary" presentation="icon" aria-label={t.copyClient} title={t.copyClient} onPress={() => setCopied(true)}><Icon name={copied ? 'check' : 'copy'} /></Button></span>
    )},
    throttled: {lead: t.throttledLead, text: t.throttledBody, tone: 'notice', icon: 'clock', level: ''},
    monthly: {lead: t.monthlyLead, text: t.monthlyBody, tone: 'warn', icon: 'warning', level: ''},
    relogin: {lead: t.reloginLead, text: t.reloginBody, tone: 'notice', icon: 'info', level: '', act: <Button size="row" variant="secondary" onPress={() => goConnect('paste')}>{t.continueSignIn}</Button>},
  };
  return (
    <Section id="s-recovery" name={t.sections.recovery} note={t.sectionNotes.recovery} states={<States prefix="rec" all={REC_STATES} value={state} label={t.recStates} onChange={setState} />}>
      {state === 'remove' ? (
        <div className="ah-modal ig-dlg at-dlg">
          <div className="ah-dialog" role="alertdialog" aria-labelledby="at-rm-h" data-testid="airtable-remove">
            <div className="ig-dh"><Mark small /><h2 id="at-rm-h">{t.removeTitle}</h2></div>
            <div className="ig-flow">
              <ul className="at-rm">{t.removeItems.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="ig-row start"><ExternalAction>{t.openAirtableSettings}</ExternalAction></div>
              <div className="ig-row">
                <Button size="page" variant="secondary" onPress={() => setState('stale')}>{it.cancel}</Button>
                <Button data-testid="airtable-remove-confirm" size="page" variant="danger" onPress={() => toast(t.removeConfirm)}>{t.removeConfirm}</Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <article className="ig-card" data-testid="airtable-recovery" data-state={state}>
          <div className="ig-acc">
            <Mark />
            <div><span className="ig-rn">{t.airtable}</span><span className="ig-meta">{t.conn('air1')} · {t.userId('')}<code>usr8fK2mQ4nT6pVb</code></span></div>
            <LevelPill level="read" />
            <Button size="row" variant="quiet" onPress={() => setState('remove')}>{it.remove}</Button>
          </div>
          <div className="at-pad">
            <div className={body[state].tone === 'warn' ? 'ig-warn' : 'ig-notice'} role="status" data-testid="airtable-problem">
              <Icon name={body[state].icon} />
              <div><strong>{body[state].lead}</strong> {body[state].text}{body[state].act ? <div className="at-exc-act">{body[state].act}</div> : null}</div>
            </div>
          </div>
        </article>
      )}
    </Section>
  );
}

// ---------- 5 · The conversation's permission question ----------
// The multi-record preview, the second open element.
function PreviewTable() {
  const t = Tx();
  return (
    <div className="at-pv-table" data-testid="preview-table">
      <table>
        <thead><tr><th scope="col">{t.record}</th><th scope="col">{t.fieldTila}</th><th scope="col">{t.fieldDue}</th></tr></thead>
        <tbody>{TASKS.map((r) => (
          <tr key={r.id}><th scope="row">{r.name}</th><td><s>{r.from}</s> → <b>Valmis</b></td><td>— → <b>{DONE_ON}</b></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
function PreviewSummary() {
  const t = Tx();
  const [all, setAll] = useState(false);
  const shown = all ? TASKS : TASKS.slice(0, 3);
  return (
    <div className="at-pv-sum" data-testid="preview-summary">
      <p><b>{t.summary(TASKS.length)}</b>, {t.fieldDue} → {DONE_ON}</p>
      <ul>{shown.map((r) => <li key={r.id}>{r.name} <span className="ig-meta">({r.from})</span></li>)}</ul>
      <button type="button" className="at-link" data-testid="at-preview-more" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? t.previewLess : `${t.andMore(TASKS.length - 3)} · ${t.previewMore(TASKS.length)}`}
      </button>
    </div>
  );
}
function PreviewGroups() {
  const t = Tx();
  const groups = ['Käynnissä', 'Odottaa'].map((from) => ({from, rows: TASKS.filter((r) => r.from === from)}));
  return (
    <div className="at-pv-groups" data-testid="preview-groups">
      {groups.map((g) => (
        <div key={g.from} className="at-pv-group">
          <p><b>{t.fieldTila}: <s>{g.from}</s> → Valmis</b> · {t.fieldDue}: — → {DONE_ON} <span className="ig-meta">· {t.records(g.rows.length)}</span></p>
          <ul>{g.rows.map((r) => <li key={r.id}>{r.name}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
const PREVIEWS = [PreviewTable, PreviewSummary, PreviewGroups];

/** Production's question, with a preview placed under its consequence. */
function Question({permission, preview, requestId, available, onAnswer}: {permission: Permission; preview?: ReactNode; requestId: string; available: boolean; onAnswer: (d: 'allow' | 'deny') => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!preview) { setHost(null); return; }
    const stake = ref.current?.querySelector('.ah-permission-stake');
    if (!stake) return;
    const el = document.createElement('div');
    el.className = 'at-preview';
    stake.after(el);
    setHost(el);
    return () => { el.remove(); };
  }, [requestId, Boolean(preview)]);
  return (
    <div ref={ref}>
      <PermissionQuestion requestId={requestId} permission={permission} available={available} onAnswer={onAnswer} onStop={() => toast('Pysäyttäisi agentin.')} />
      {host && preview ? createPortal(preview, host) : null}
    </div>
  );
}
function ConversationSection({direction, state, setState}: {direction: number; state: ConvState; setState: (s: ConvState) => void}) {
  const t = Tx();
  const [answer, setAnswer] = useState<'allow' | 'deny'>();
  const [round, setRound] = useState(0);
  useEffect(() => setAnswer(undefined), [state]);
  const base = state === 'stale' ? 'single' : state === 'unknown' ? 'multi' : state === 'viewer' ? 'single' : state;
  const Preview = PREVIEWS[direction];
  const permission: Permission = {
    action: t.action[base],
    consequence: t.consequence[base],
    account: {provider: 'Airtable', address: base === 'deleteRecords' || base === 'field' || base === 'worker' ? 'air1 · Toimittajat' : 'air1 · Projektit'},
    call: {area: TOOL[base][0], tool: TOOL[base][1], arguments: ARGS[base]},
  };
  const after = (() => {
    if (answer !== 'allow') return null;
    if (state === 'stale') return <p className="ig-notice at-after" role="status" data-testid="outcome-stale"><Icon name="info" /><span>{t.staleAfter}</span></p>;
    if (state === 'unknown') return <div className="ig-warn at-after" role="status" data-testid="outcome-unknown"><Icon name="warning" /><div><strong>{t.unknownAfterLead}</strong> {t.unknownAfter}</div></div>;
    return null;
  })();
  const items = [
    {id: 'u', kind: 'user', content: <UserMessage sourceText={t.ask[base]} time="11.52" onCopy={() => {}}><p>{t.ask[base]}</p></UserMessage>},
    ...(base === 'worker' ? [{id: 'w', kind: 'system', content: (
      <div className="ig-notice at-worker" data-testid="worker-proposal">
        <Icon name="bots" />
        <div><strong>{t.workerLead}</strong> {t.workerBody} <code>{t.workerName}</code>
          <ul>{['Aino Lehto', 'Eero Salo', 'Mira Koski', 'Juho Niemi'].map((n, i) => <li key={n}>{['Kuljetus Virtanen Oy', 'Painotalo Aalto', 'Siivous Kide Oy', 'Kahvila Paahto'][i]}: <code>Yhteyshenkilö</code> → {n}</li>)}</ul>
        </div>
      </div>
    )}] : []),
    {id: 'a', kind: 'assistant', content: <AssistantMessage time="11.53" streamState="complete" onCopy={() => {}}><p>{t.agent[base]}</p></AssistantMessage>},
    {id: 'p', kind: 'system', content: <PermissionLine action={permission.action} decision={answer} />},
    ...(after ? [{id: 'o', kind: 'system', content: after}] : []),
  ];
  return (
    <Section id="s-question" name={t.sections.question} note={t.sectionNotes.question} states={<States prefix="conv" all={CONV_STATES} value={state} label={t.convStates} onChange={setState} />}>
      <div className="at-convo" data-testid="airtable-conversation">
        <ConversationTimeline state="ready" items={items} onJumpToLatest={() => {}} />
        {state === 'viewer' ? <p className="ig-notice at-viewer"><Icon name="eye" /><span>{t.viewerNote}</span></p> : null}
        {answer ? (
          <div className="at-replay"><Button size="row" variant="quiet" onPress={() => { setAnswer(undefined); setRound((r) => r + 1); }}><Icon name="restore" />{t.replay}</Button></div>
        ) : (
          <Question
            requestId={`${state}-${direction}-${round}`}
            permission={permission}
            preview={base === 'multi' ? <Preview /> : undefined}
            available={state !== 'viewer'}
            onAnswer={setAnswer}
          />
        )}
      </div>
    </Section>
  );
}

// ---------- 6 · Agent guide and Explain cards ----------
function ExplainSection() {
  const t = Tx();
  return (
    <Section id="s-explain" name={t.sections.explain} note={t.sectionNotes.explain}>
      <div className="at-explain-grid">
        <article className="ig-card at-guide" data-testid="agent-guide">
          <div className="ig-acc"><span className="ig-ic sm"><Icon name="agent" /></span><div><span className="ig-rn">{t.guideTitle}</span><span className="ig-meta">{t.guideLead}</span></div></div>
          <ol>{t.guide.map((g) => <li key={g}>{g}</li>)}</ol>
        </article>
        <div className="at-cards">
          {t.cards.map((c) => (
            <div key={c.id} className="ah-explain-card at-explain" data-testid={`explain-${c.id}`}>
              <div className="ah-explain-top"><span className="ah-explain-kind">{c.kind}</span><span>{c.id}</span></div>
              <h2>{c.name}</h2>
              <p>{c.lead}</p>
              <p className="ah-explain-know">{c.know}</p>
              {'try' in c && c.try ? <div className="ah-explain-foot"><Icon name="explain" />{c.try}</div> : null}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ---------- Page and chrome ----------
function App({direction}: {direction: number}) {
  const [lang, setLang] = useState<Lang>(store.lang);
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']));
  const [card, setCard] = useState<CardState>(store.card);
  const [conn, setConn] = useState<ConnState>(store.conn);
  const [bases, setBases] = useState<BaseState>(store.bases);
  const [rec, setRec] = useState<RecState>(store.rec);
  const [conv, setConv] = useState<ConvState>(store.conv);
  const [gen, setGen] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  const t = Tx();
  toast = setMessage;
  goConnect = (s) => { setConn(s); requestAnimationFrame(() => scrollTo('s-connect')); };
  useEffect(() => { Object.assign(store, {lang, card, conn, bases, rec, conv}); }, [lang, card, conn, bases, rec, conv]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { setPersonalLanguage(lang); document.documentElement.lang = lang; }, [lang]);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 3500); return () => clearTimeout(id); }, [message]);
  const reset = () => { setCard('two'); setConn('level'); setBases('list'); setRec('stale'); setConv('multi'); setGen((g) => g + 1); };
  return (
    <div className="at-review" data-direction={direction}>
      <header className="at-bar" ref={bar}>
        <strong className="at-title">{t.title}</strong>
        <label>{t.language} <select data-testid="at-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="fi">Suomi</option><option value="en">English</option></select></label>
        <label>{t.theme} <select data-testid="at-theme" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="light">{t.light}</option><option value="dark">{t.dark}</option></select></label>
        <button type="button" data-testid="at-reset" onClick={reset}>{t.reset}</button>
        <ol className="at-lines" data-testid="direction-lines">
          {t.lines.map((l, i) => <li key={l} data-current={i === direction || undefined}>{l}</li>)}
        </ol>
      </header>
      <main className="at-stage" key={gen}>
        <CardSection direction={direction} lang={lang} state={card} setState={setCard} />
        <ConversationSection direction={direction} state={conv} setState={setConv} />
        <ConnectSection state={conn} setState={setConn} />
        <BasesSection state={bases} setState={setBases} lang={lang} />
        <RecoverySection state={rec} setState={setRec} />
        <ExplainSection />
      </main>
      {message ? <p className="at-toast" role="status">{message}</p> : null}
    </div>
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
