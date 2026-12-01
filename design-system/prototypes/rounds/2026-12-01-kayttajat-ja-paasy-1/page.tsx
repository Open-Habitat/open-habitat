import {type ReactNode, useState} from 'react';
import {Dialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import {type AccessEntry, type AccessTeam, type GitHubAccount, confirmsLogin} from '../../../../web/src/app/serverAccess';
import {ControlButton, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Menu} from '../../../../web/src/components/Overlays';
import {RadioGroup, TextField} from '../../../../web/src/components/Primitives';
// Private parts of production's ServerAccess, exported for this round only
// by build.mjs (access-parts); production is unchanged.
// @ts-expect-error see build.mjs
import {AddLogin, GrantDialog, Reasons, StateMark, TeamLine} from '../../../../web/src/components/ServerAccess';
import {PeopleList, PeopleRow, SectionCard, SectionSubhead} from '../../../../web/src/components/ServerSection';
import {getDirection, toast} from './store';

// Stands in for app/ServerAccessSettings (build.mjs resolves that import
// here), so production's settings frame, the section lead and the shared
// links row stay as they ship. What every direction shares: production's
// GitHub/team field and team line in the first card, production's filter,
// the same eleven people, one set of actions per state in one order, and one
// remove dialog that asks whether the access or the whole person goes. What
// differs is only how the people list is laid out (see round.tsx).

type P = AccessEntry & {name?: string; home?: string};
type Kind = 'admin' | 'user' | 'allowed' | 'removed';
type Filter = 'all' | 'joined' | 'allowed' | 'withdrawn';

const iso = (md: string) => `2026-${md}T10:00:00Z`;
const TODAY = '2026-12-01';
const day = (s?: string) => {
  if (!s) return '';
  if (s.startsWith(TODAY)) return 'tänään';
  const d = new Date(s);
  return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
};
const SELF = '7100001';
const TEAM: AccessTeam = {org_id: '880001', org: 'pohjoistuuli', slug: 'kehitys', pinned: true, actor: 'aino-virtanen', at: iso('11-08')};
const NO_ACCESS = [
  'pohjoistuuli-tutkimus/kenttamittausten-raakadata-2024',
  'pohjoistuuli-tutkimus/kenttamittausten-raakadata-2025',
  'pohjoistuuli-tutkimus/tuulimallin-kalibrointi-ja-validointi',
  'pohjoistuuli-tutkimus/sensoriverkon-laiteohjelmisto',
  'pohjoistuuli/asiakasportaali-taustapalvelu',
  'pohjoistuuli/asiakasportaali-kayttoliittyma',
  'pohjoistuuli/sisainen-laskutus-ja-raportointi',
  'pohjoistuuli/infrastruktuuri-terraform-moduulit',
  'pohjoistuuli/vanha-mittausdata-arkisto-2019-2022',
];
const DEFAULTS = ['pohjoistuuli/kasikirja', 'pohjoistuuli/kotisivu', 'pohjoistuuli/agentti-ohjeet'];
const queued = (names: string[]) => names.map((repository) => ({repository, outcome: 'queued' as const}));

export const SEED: P[] = [
  {id: SELF, source: 'operator', state: 'joined', username: 'aino', login_hint: 'aino-virtanen', name: 'Aino Virtanen', home: '6,1 GiB',
    last_seen: iso('12-01'), administrator: true, denied: false, administrator_role: {source: 'operator', state: 'granted'}},
  {id: '7100002', source: 'site_admin', state: 'joined', username: 'mikko', login_hint: 'mikko', name: 'Mikko Laine', home: '2,4 GiB',
    at: iso('10-02'), last_seen: iso('11-30'), administrator: true, denied: false, administrator_role: {source: 'site_admin', state: 'granted', at: iso('11-12')},
    onboarding: {at: iso('10-03'), mode: 'auto', defaults: queued(DEFAULTS), ai_key: 'seeded'}},
  {id: '7100003', source: 'site_admin', state: 'joined', username: 'sanna', login_hint: 'sanna-lehtinen-dev', name: 'Sanna Lehtinen', home: '11,8 GiB',
    at: iso('10-05'), last_seen: iso('11-28'), administrator: true, denied: false, administrator_role: {source: 'site_admin', state: 'granted', at: iso('11-03')},
    onboarding: {at: iso('10-06'), mode: 'auto', defaults: queued(DEFAULTS), ai_key: 'already_present'}},
  {id: '7100004', source: 'site_admin', state: 'joined', username: 'jukkapekka', login_hint: 'jukka-pekka-hamalainen', name: 'Jukka-Pekka Hämäläinen', home: '840 MiB',
    at: iso('11-18'), last_seen: iso('11-30'), administrator: false, denied: false,
    onboarding: {at: iso('11-20'), mode: 'auto', ai_key: 'seeded',
      defaults: [...queued(DEFAULTS), ...NO_ACCESS.map((repository) => ({repository, outcome: 'no_access' as const}))]}},
  {id: '7100005', source: 'site_admin', state: 'joined', username: 'li', login_hint: 'li', name: 'Li Wei', home: '1,3 GiB',
    at: iso('11-02'), last_seen: iso('11-27'), administrator: false, denied: false,
    onboarding: {at: iso('11-02'), mode: 'auto', defaults: queued(DEFAULTS), ai_key: 'seeded'}},
  {id: '7100006', source: 'team', state: 'joined', username: 'tuomas', login_hint: 'tuomas-k', name: 'Tuomas Kivelä', home: '3,7 GiB',
    team_state: 'member', teams: ['pohjoistuuli/kehitys'], at: iso('11-10'), last_seen: iso('11-29'), administrator: false, denied: false,
    onboarding: {at: iso('11-10'), mode: 'auto', defaults: queued(DEFAULTS), ai_key: 'seeded'}},
  {id: '7100007', source: 'site_admin', state: 'allowed', login_hint: 'eeva-maria-korhonen-lab', at: iso('11-28'), administrator: false, denied: false},
  {id: '7100008', source: 'site_admin', state: 'allowed', login_hint: 'ottoh', at: iso('11-25'), administrator: false, denied: false},
  {id: '7100009', source: 'site_admin', state: 'allowed', login_hint: 'kirsi-aaltonen', at: iso('11-30'), administrator: false, denied: false},
  {id: '7100010', source: 'site_admin', state: 'allowed', login_hint: 'v-nieminen', at: iso('11-21'), administrator: false, denied: false},
  {id: '7100011', source: 'site_admin', state: 'withdrawn', username: 'markus', login_hint: 'markus-salo', name: 'Markus Salo', home: '5,0 GiB',
    at: iso('11-15'), last_seen: iso('11-14'), administrator: false, denied: true},
];

const kind = (r: P): Kind =>
  r.state === 'withdrawn' || r.removal ? 'removed' : r.state === 'allowed' ? 'allowed' : r.administrator ? 'admin' : 'user';
const stage = (r: P): Exclude<Filter, 'all'> => kind(r) === 'removed' ? 'withdrawn' : kind(r) === 'allowed' ? 'allowed' : 'joined';
const who = (r: P) => `@${r.login_hint}`;
const missing = (r: P) => r.onboarding?.defaults.filter((d) => d.outcome === 'no_access').map((d) => d.repository) ?? [];
const due14 = () => '15.12.';

// ---------- One line, details and actions, shared by every direction ----------

/** The one fact the status line adds beside the state mark. */
function fact(r: P): string {
  if (r.id === SELF) return `Sinä · viimeksi ${day(r.last_seen)}`;
  if (r.removal) return `kotihakemisto poistetaan ${day(r.removal.due)}`;
  if (r.state === 'withdrawn') return `pääsy poistettu ${day(r.at)}`;
  if (r.state === 'allowed') return `sallittu ${day(r.at)}`;
  return `viimeksi ${day(r.last_seen)}`;
}

function Login({r}: {r: P}) {
  return <span className="ka-login" data-testid={`login-${r.id}`} title={`GitHub-id ${r.id}`}>@{r.login_hint}</span>;
}

/** The repositories the onboarding could not clone, as a count; the names
 * open on demand. */
function ReposCount({r, onOpen, open}: {r: P; onOpen: () => void; open?: boolean}) {
  const n = missing(r).length;
  if (!n) return null;
  return (
    <button type="button" className="ka-repos-count" data-testid={`repos-count-${r.id}`} aria-expanded={open}
      onClick={(e) => { e.stopPropagation(); onOpen(); }} title="Näytä repot, joihin henkilöllä ei ollut pääsyä">
      <Icon name="warning" />{n} oletusrepoa ilman pääsyä
    </button>
  );
}

function ReposList({r}: {r: P}) {
  const names = missing(r);
  return (
    <div className="ka-repos" data-testid={`repos-list-${r.id}`}>
      <p>Käyttöönotossa {day(r.onboarding?.at)} näihin oletusrepoihin ei ollut pääsyä, joten niitä ei kloonattu. Anna pääsy GitHubissa; henkilö voi kloonata ne itse.</p>
      <ul>{names.map((n) => <li key={n}><code>{n}</code></li>)}</ul>
    </div>
  );
}

function roleText(r: P) {
  const role = r.administrator_role;
  if (role?.source === 'operator') return 'Ylläpitäjä palvelimen asetuksista';
  if (role?.state === 'pending') return `Ylläpitäjä ensimmäisestä kirjautumisesta (nimetty ${day(role.at)})`;
  if (role) return `Ylläpitäjä ${day(role.at)} alkaen`;
  return r.state === 'allowed' ? 'Ei vielä kirjautunut' : 'Käyttäjä';
}

function onboardingText(r: P) {
  const o = r.onboarding;
  if (!o) return '';
  const done = o.defaults.filter((d) => d.outcome === 'queued' || d.outcome === 'already_present').length;
  const ai = o.ai_key === 'seeded' ? 'AI-avain annettu' : o.ai_key === 'already_present' ? 'oma AI-avain' : '';
  return [`${day(o.at)}`, `${done}/${o.defaults.length} oletusrepoa kloonattiin`, ai].filter(Boolean).join(' · ');
}

/** Everything production stacked in the person column, as labelled rows. */
function Details({r, reposOpen, onRepos}: {r: P; reposOpen: boolean; onRepos: () => void}) {
  const rows: [string, ReactNode][] = [];
  if (r.name) rows.push(['Nimi', r.name]);
  rows.push(['GitHub', <><Login r={r} /> <span className="ka-muted">· id {r.id}</span></>]);
  if (r.username) rows.push(['Unix-tili', <code>{r.username}</code>]);
  rows.push(['Rooli', roleText(r)]);
  rows.push(['Pääsy', <span className="ka-reason">{r.source === 'operator' ? 'palvelimen asetuksista' : r.source === 'team' ? <Reasons r={r} /> : r.state === 'withdrawn' ? `poistettu ${day(r.at)}` : `henkilönä ${day(r.at)}`}</span>]);
  if (r.last_seen) rows.push(['Viimeksi', day(r.last_seen)]);
  if (r.onboarding) rows.push(['Käyttöönotto', <span className="ka-onb">{onboardingText(r)}{missing(r).length ? <> <ReposCount r={r} open={reposOpen} onOpen={onRepos} /></> : null}</span>]);
  if (r.home) rows.push(['Kotihakemisto', r.home]);
  return (
    <div className="ka-details-wrap">
      <dl className="ka-details" data-testid={`details-${r.id}`}>
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {reposOpen ? <ReposList r={r} /> : null}
    </div>
  );
}

type ActionId = 'grant' | 'revoke' | 'restore' | 'cancel' | 'remove';
type Action = {id: ActionId; label: string; named: string; icon: IconName; danger?: boolean};

/** The row's actions, in one order everywhere: role, restore, remove last. */
function actions(r: P): Action[] {
  if (r.id === SELF || r.source === 'operator') return [];
  if (r.removal) return [{id: 'cancel', label: 'Peru poisto', named: `Peru henkilön ${who(r)} poisto`, icon: 'restore'}];
  const list: Action[] = [];
  if (r.administrator_role?.source === 'site_admin') list.push({id: 'revoke', label: 'Poista ylläpitäjyys', named: `Poista ${who(r)} ylläpitäjyys`, icon: 'user'});
  else if (r.state === 'allowed' || r.state === 'joined') list.push({id: 'grant', label: 'Tee ylläpitäjäksi', named: `Tee ${who(r)} ylläpitäjäksi`, icon: 'shield'});
  if (r.state === 'withdrawn') list.push({id: 'restore', label: 'Palauta pääsy', named: `Palauta ${who(r)} pääsy`, icon: 'restore'});
  list.push({id: 'remove', label: 'Poista…', named: `Poista ${who(r)}…`, icon: 'trash', danger: true});
  return list;
}

const SELF_NOTE = 'Oma tilisi. Rooli ja pääsy tulevat palvelimen asetuksista, eikä niitä muuteta täältä.';

function ActionButtons({r, act, icons}: {r: P; act: (r: P, a: ActionId) => void; icons?: boolean}) {
  const list = actions(r);
  if (!list.length) return icons ? <span className="ka-note" title={SELF_NOTE}><Icon name="lock" />Palvelimen asetuksista</span> : <p className="ka-note">{SELF_NOTE}</p>;
  return (
    // biome-ignore lint/a11y/useSemanticElements: action group is not a form fieldset.
    <div className={icons ? 'ka-actions ka-actions-icons' : 'ka-actions'} role="group" aria-label={`Henkilön ${who(r)} toiminnot`}>
      {list.map((a) => (
        <span key={a.id} className={a.danger ? 'ka-delete-slot' : undefined}>
          <ControlButton data-testid={`action-${a.id}-${r.id}`} size="row" variant="secondary"
            className={a.danger ? 'ka-delete' : undefined} presentation={icons ? 'icon' : undefined}
            aria-label={a.named} tooltip={icons ? a.named : undefined} onPress={() => act(r, a.id)}>
            <Icon name={a.icon} />{icons ? null : a.label}
          </ControlButton>
        </span>
      ))}
    </div>
  );
}

// ---------- The one remove dialog ----------

function RemoveDialog({r, onAccess, onPerson, onClose}: {
  r: P; onAccess: () => void; onPerson: (when: 'grace' | 'now') => void; onClose: () => void;
}) {
  // Someone allowed but never signed in has no account here: only the
  // admission can go. A withdrawn person has only the person left to remove.
  const choice = !!r.username && r.state === 'joined';
  const [what, setWhat] = useState<'access' | 'person'>(r.state === 'withdrawn' ? 'person' : 'access');
  const [when, setWhen] = useState<'grace' | 'now'>('grace');
  const [typed, setTyped] = useState('');
  const person = what === 'person';
  const ready = !person || confirmsLogin(typed, r.login_hint);
  const home = r.home ? ` (${r.home})` : '';
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(open) => !open && onClose()}>
      <Modal className="ah-modal">
        <Dialog className="ah-dialog sa-dialog ka-remove" data-testid="remove-dialog">
          <Heading slot="title">{!r.username ? `Poista ${who(r)} sallituista?` : r.state === 'withdrawn' ? `Poista henkilö ${who(r)}?` : `Poista ${who(r)}?`}</Heading>
          {!r.username ? (
            <ul className="sa-consequences">
              <li><Icon name="cross" /><span>{who(r)} ei voi kirjautua. Hän ei ole vielä kirjautunut, joten tällä palvelimella ei ole hänen tiliään eikä tiedostojaan.</span></li>
            </ul>
          ) : null}
          {choice ? (
            <RadioGroup label="Mitä poistetaan" value={what} onChange={setWhat} options={[
              {value: 'access', label: 'Vain pääsy', description: `Ei voi enää kirjautua; avoimet istunnot päättyvät. Unix-tili ${r.username} ja tiedostot jäävät, ja pääsyn voi palauttaa.`},
              {value: 'person', label: 'Henkilö kokonaan', description: `Pääsy, yhdistetyt palvelut ja jaetut linkit loppuvat nyt, ja kotihakemisto${home} poistetaan pysyvästi.`},
            ]} />
          ) : null}
          {person ? (
            <>
              <ul className="sa-consequences" data-testid="remove-person-consequences">
                <li><Icon name="cross" /><span>{r.state === 'withdrawn' ? 'Pääsy on jo poistettu. Henkilö kirjataan ulos kaikkialta.' : 'Pääsy loppuu nyt, ja henkilö kirjataan ulos kaikkialta.'}</span></li>
                <li><Icon name="plug" /><span>Yhdistetyt palvelut irrotetaan nyt.</span></li>
                <li><Icon name="link" /><span>Henkilön jakamat linkit lakkaavat toimimasta nyt.</span></li>
                <li><Icon name="trash" /><span>{when === 'now' ? `Kotihakemisto${home} poistetaan pysyvästi heti.` : `${due14()} kotihakemisto${home} poistetaan pysyvästi. Siihen asti poiston voi perua.`}</span></li>
              </ul>
              <RadioGroup label="Milloin" value={when} onChange={setWhen} options={[
                {value: 'grace', label: `14 päivän päästä, ${due14()} – voit perua siihen asti`},
                {value: 'now', label: 'Heti – tilaa tarvitaan nyt'},
              ]} />
              <TextField data-testid="remove-login" label={`Vahvista kirjoittamalla ${r.login_hint}`} value={typed} onChange={setTyped} mono />
            </>
          ) : null}
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>Peruuta</ControlButton>
            <ControlButton data-testid="remove-confirm" size="page" variant="danger" isDisabled={!ready}
              onPress={() => { if (person) onPerson(when); else onAccess(); onClose(); }}>
              {!person ? (r.username ? 'Poista pääsy' : 'Poista sallituista') : when === 'now' ? 'Poista heti' : `Poista ${due14()}`}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function DetailsDialog({r, onClose, act}: {r: P; onClose: () => void; act: (r: P, a: ActionId) => void}) {
  const [repos, setRepos] = useState(false);
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(open) => !open && onClose()}>
      <Modal className="ah-modal">
        <Dialog className="ah-dialog sa-dialog ka-details-dialog" data-testid="details-dialog">
          <Heading slot="title">{who(r)}</Heading>
          <p className="ka-dialog-state"><StateMark r={r} /></p>
          <Details r={r} reposOpen={repos} onRepos={() => setRepos((v) => !v)} />
          <ActionButtons r={r} act={(x, a) => { onClose(); act(x, a); }} />
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>Sulje</ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function ReposDialog({r, onClose}: {r: P; onClose: () => void}) {
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(open) => !open && onClose()}>
      <Modal className="ah-modal">
        <Dialog className="ah-dialog sa-dialog" data-testid="repos-dialog">
          <Heading slot="title">{missing(r).length} oletusrepoa ilman pääsyä</Heading>
          <ReposList r={r} />
          <div className="ah-dialog-actions">
            <ControlButton size="page" variant="secondary" onPress={onClose}>Sulje</ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- The three lists ----------

type ListProps = {rows: P[]; act: (r: P, a: ActionId) => void};

/** 1 · Rivit: a row is the login and one status line; the row opens its
 * details and actions in place. */
function Rows({rows, act}: ListProps) {
  const [open, setOpen] = useState<string>();
  const [repos, setRepos] = useState<string>();
  return (
    <SectionCard>
      <ul className="ka-rows" data-testid="people-list">
        {rows.map((r) => {
          const o = open === r.id;
          return (
            <li key={r.id} className="ka-row" data-testid={`row-${r.id}`} data-kind={kind(r)} data-open={o || undefined}>
              <button type="button" className="ka-row-head" aria-expanded={o} data-testid={`open-${r.id}`}
                aria-label={`${who(r)}: ${o ? 'sulje tiedot' : 'näytä tiedot ja toiminnot'}`}
                onClick={() => setOpen(o ? undefined : r.id)}>
                <span className="ka-row-who">
                  <Login r={r} />
                  {r.name ? <span className="ka-name">{r.name}</span> : null}
                </span>
                <span className="ka-line" data-testid={`line-${r.id}`}>
                  <StateMark r={r} />
                  <span className="ka-fact">{fact(r)}</span>
                  {missing(r).length ? <span className="ka-warn"><Icon name="warning" />{missing(r).length} repoa ilman pääsyä</span> : null}
                </span>
                <Icon name="forward" className={o ? 'ka-chev ah-icon-expanded' : 'ka-chev'} />
              </button>
              {o ? (
                <div className="ka-row-body" data-testid={`body-${r.id}`}>
                  <Details r={r} reposOpen={repos === r.id} onRepos={() => setRepos(repos === r.id ? undefined : r.id)} />
                  <ActionButtons r={r} act={act} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}

const GROUPS: [Kind, string, string][] = [
  ['admin', 'Ylläpitäjät', 'Viimeksi'],
  ['user', 'Käyttäjät', 'Viimeksi'],
  ['allowed', 'Ei vielä kirjautuneet', 'Sallittu'],
  ['removed', 'Poistetut', 'Poistettu'],
];

const date = (r: P, k: Kind) => day(k === 'allowed' || k === 'removed' ? (r.removal?.due ?? r.at) : r.last_seen);

/** 2 · Ryhmät: one card per state under its own heading; inside, a row is
 * one line with the same icon actions in the same places. */
function Groups({rows, act}: ListProps) {
  const [repos, setRepos] = useState<string>();
  return (
    <div className="ka-groups" data-testid="people-list">
      {GROUPS.map(([k, title, col]) => {
        const list = rows.filter((r) => kind(r) === k);
        if (!list.length) return null;
        return (
          <section key={k} className="ka-group" data-testid={`group-${k}`}>
            <h4 className="ka-group-h">{title} <span className="s-count">{list.length}</span></h4>
            <SectionCard>
              <PeopleList columns={['Henkilö', col]} actions>
                {list.map((r) => (
                  <PeopleRow key={r.id} testId={`row-${r.id}`} data-kind={kind(r)}
                    name={<><Login r={r} />{r.name ? <span className="ka-name">{r.name}</span> : null}</>}
                    detail={<>
                      <span className="ka-line" data-testid={`line-${r.id}`}>
                        {r.id === SELF ? <span className="ka-fact">Sinä</span> : null}
                        {k === 'removed' ? <StateMark r={r} /> : null}
                        {r.administrator_role?.state === 'pending' ? <StateMark r={r} /> : null}
                        {r.username && r.id !== SELF ? <span className="ka-fact">Unix <code>{r.username}</code></span> : null}
                        {r.team_state ? <span className="ka-fact"><Icon name="github" />{r.teams?.join(', ')}</span> : null}
                        <span className="ka-fact ka-date-inline">{col.toLowerCase()} {date(r, k)}</span>
                        <ReposCount r={r} open={repos === r.id} onOpen={() => setRepos(repos === r.id ? undefined : r.id)} />
                      </span>
                      {repos === r.id ? <ReposList r={r} /> : null}
                    </>}
                    cells={[<span key="d" className="ka-date">{date(r, k)}</span>]}
                    end={<ActionButtons r={r} act={act} icons />} />
                ))}
              </PeopleList>
            </SectionCard>
          </section>
        );
      })}
    </div>
  );
}

/** 3 · Taulukko: a table whose person column takes the room; state and last
 * seen in narrow columns, every action in the row's ⋯ menu. */
function Table({rows, act}: ListProps) {
  const [details, setDetails] = useState<P>();
  const [repos, setRepos] = useState<P>();
  return (
    <SectionCard>
      <table className="ka-table" data-testid="people-list">
        <thead><tr><th>Henkilö</th><th>Tila</th><th>Viimeksi</th><th><span className="ka-sr">Toiminnot</span></th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} data-testid={`row-${r.id}`} data-kind={kind(r)}>
              <td className="ka-td-who">
                <Login r={r} />
                <span className="ka-sub" data-testid={`line-${r.id}`}>
                  {[r.id === SELF ? 'Sinä' : '', r.name ?? '', r.username ? `Unix ${r.username}` : '', r.team_state ? r.teams?.join(', ') : '', r.state === 'allowed' ? `sallittu ${day(r.at)}` : '', r.state === 'withdrawn' && !r.removal ? `poistettu ${day(r.at)}` : ''].filter(Boolean).join(' · ')}
                  {missing(r).length ? <>{r.name || r.username ? ' · ' : ''}<ReposCount r={r} onOpen={() => setRepos(r)} /></> : null}
                </span>
              </td>
              <td className="ka-td-state"><StateMark r={r} /></td>
              <td className="ka-td-date">{r.removal ? '' : day(r.last_seen) || '–'}</td>
              <td className="ka-td-menu">
                <Menu label={`Henkilön ${who(r)} toiminnot`} trigger={<Icon name="more" />} triggerPresentation="icon"
                  triggerClassName="ah-rewind-more" triggerTestId={`menu-${r.id}`} placement="bottom end"
                  items={[
                    {id: 'details', label: 'Tiedot…'},
                    ...actions(r).map((a) => ({id: a.id, label: a.label, danger: a.danger})),
                  ]}
                  onAction={(k) => setTimeout(() => k === 'details' ? setDetails(r) : act(r, k as ActionId))} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {details ? <DetailsDialog r={details} act={act} onClose={() => setDetails(undefined)} /> : null}
      {repos ? <ReposDialog r={repos} onClose={() => setRepos(undefined)} /> : null}
    </SectionCard>
  );
}

// ---------- The page ----------

const lookup = async (login: string) => {
  await new Promise((r) => setTimeout(r, 150));
  return {kind: 'found' as const, user: {id: String(7200000 + login.length * 37), login, name: ''}};
};

// children is production's shared-links row (ViewLinkAdministration). It
// draws nothing on a server where links are off and none exist, which is
// the case here, so the round leaves it out rather than stubbing its API.
export function ServerAccessSettings(_: {csrf?: string; children?: ReactNode}) {
  const direction = getDirection();
  const [rows, setRows] = useState<P[]>(SEED);
  const [teams, setTeams] = useState<AccessTeam[]>([TEAM]);
  const [filter, setFilter] = useState<Filter>('all');
  const [removing, setRemoving] = useState<P>();
  const [granting, setGranting] = useState<P>();
  const set = (id: string, f: (r: P) => P | null) =>
    setRows((list) => list.flatMap((r) => r.id === id ? (f(r) ?? []) : [r]));
  const act = (r: P, a: ActionId) => {
    if (a === 'remove') setRemoving(r);
    else if (a === 'grant') setGranting(r);
    else if (a === 'revoke') {
      set(r.id, (x) => ({...x, administrator: false, administrator_role: undefined}));
      toast(`${who(r)} ei ole enää ylläpitäjä.`);
    } else if (a === 'restore') {
      set(r.id, (x) => ({...x, state: 'joined', denied: false, at: iso('12-01')}));
      toast(`${who(r)} pääsy palautettu. Hän palaa samalle Unix-tilille.`);
    } else if (a === 'cancel') {
      set(r.id, (x) => ({...x, removal: undefined}));
      toast(`Henkilön ${who(r)} poisto peruttu. Pääsy pysyy poistettuna.`);
    }
  };
  const count = (f: Filter) => rows.filter((r) => stage(r) === f).length;
  const shown = rows.filter((r) => filter === 'all' || stage(r) === filter);
  const List = [Rows, Groups, Table][direction];
  return (
    <div className="sa s-stack ka-page" data-testid="server-access" data-direction={direction}>
      <SectionCard>
        <div className="s-row" data-settings-row="access-add">
          <AddLogin rows={rows} teams={teams} disabled={false} lookup={lookup}
            onAdd={async (user: GitHubAccount) => {
              setRows((list) => [...list, {id: user.id, source: 'site_admin', state: 'allowed', login_hint: user.login, at: iso('12-01'), administrator: false, denied: false}]);
              return {kind: 'changed'};
            }}
            onAddTeam={async (name: string) => {
              const [org, slug] = name.split('/');
              setTeams((t) => [...t, {org_id: '880002', org, slug, pinned: false, actor: 'aino-virtanen', at: iso('12-01')}]);
              return {kind: 'changed'};
            }} />
          {teams.map((t) => (
            <TeamLine key={t.slug} team={t} locked={false} onDetach={() => toast('Tiimin irrotus ei ole tämän kierroksen aihe.')}
              members={rows.filter((r) => r.team_state === 'member' && r.teams?.includes(`${t.org}/${t.slug}`)).length} />
          ))}
        </div>
      </SectionCard>
      <SectionSubhead aside={
        <Segmented data-testid="access-filter" label="Näytä" size="row" value={filter} onChange={setFilter} options={[
          {id: 'all', label: 'Kaikki'},
          {id: 'joined', label: `Liittyneet ${count('joined')}`},
          {id: 'allowed', label: `Ei kirjautuneet ${count('allowed')}`},
          {id: 'withdrawn', label: `Poistetut ${count('withdrawn')}`},
        ]} />
      }>
        Henkilöt <span className="s-count">{rows.length}</span>
      </SectionSubhead>
      {shown.length ? <List rows={shown} act={act} /> : <SectionCard><p className="s-row sa-muted">Ei henkilöitä.</p></SectionCard>}
      {removing ? (
        <RemoveDialog r={removing} onClose={() => setRemoving(undefined)}
          onAccess={() => {
            if (!removing.username) { set(removing.id, () => null); toast(`${who(removing)} poistettu sallituista.`); }
            else { set(removing.id, (x) => ({...x, state: 'withdrawn', denied: true, at: iso('12-01'), administrator: false})); toast(`${who(removing)} pääsy poistettu. Unix-tili ${removing.username} ja tiedostot jäivät.`); }
          }}
          onPerson={(when) => {
            if (when === 'now') { set(removing.id, () => null); toast(`Henkilö ${who(removing)} poistettu.`); }
            else {
              set(removing.id, (x) => ({...x, state: 'withdrawn', denied: true, administrator: false,
                removal: {stage: 'scheduled', due: iso('12-15'), actor: 'aino-virtanen', at: iso('12-01')}}));
              toast(`Henkilö ${who(removing)} poistetaan ${due14()}. Voit perua siihen asti.`);
            }
          }} />
      ) : null}
      {granting ? (
        <GrantDialog r={granting} onClose={() => setGranting(undefined)} onConfirm={() => {
          const r = granting;
          set(r.id, (x) => ({...x, administrator: x.state === 'joined', administrator_role: {source: 'site_admin', state: x.state === 'joined' ? 'granted' : 'pending', at: iso('12-01')}}));
          toast(`${who(r)} on nyt ylläpitäjä${r.state === 'joined' ? '' : ' ensimmäisestä kirjautumisestaan'}.`);
        }} />
      ) : null}
    </div>
  );
}
