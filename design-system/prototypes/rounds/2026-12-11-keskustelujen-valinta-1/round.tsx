import {type ReactNode, useEffect, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Checkbox, Radio, RadioGroup} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/Integrations.css';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {SearchField} from '../../../../web/src/components/Primitives';
import {Surface} from '../../../../web/src/components/Surface';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {byId, type Chat, CHATS, CONTACTS, GROUPS, NOTE, PRIVACY, PRIVACY_MORE, RECENT, search, when} from './text';
import './round.css';

export const title = 'Signal: keskustelujen valinta · kierros 1';
export const check = {
  ready: '[data-testid="d-stage"]',
  clicks: [
    ['[data-testid="d-more"]', '[data-testid="d-pick-mikko"]', '[data-testid="d-pick-aino-v"]', '[data-testid="d-show-all"]', '[data-testid="d-try"]', '[data-testid="d-pick-aino-m"]', '[data-testid="d-chip-aino-m"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-try"]', '[data-testid="d-pick-aino-v"]', '[data-testid="d-try-2"]', '[data-testid="d-pick-mikko"]', '[data-testid="d-more"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-ask-mikko-mikko-s"]', '[data-testid="d-ask-mikko-mikko"]', '[data-testid="d-more"]', '[data-testid="d-ask-other"]', '[data-testid="d-try"]', '[data-testid="d-pick-liisa"]', '[data-testid="d-allow"]', '[data-testid="d-tab-settings"]', '[data-testid="d-remove-liisa"]'],
  ],
};

// signal-chat-picker-numbers-no-names, round 1. After linking Signal the
// person chooses which chats the agent reads. The axis: how the person finds
// the chat they mean among 200+ contacts, and so how much is listed at all.
//   1 · Viimeisimmät  recent conversations first, a search above them and
//                     the whole list A–Ö only on request.
//   2 · Haku          nothing listed: one search field, results recent
//                     first, chosen chats as chips.
//   3 · Keskustelusta no list in Settings: you name the people to the agent
//                     in a conversation and approve the host's matches in a
//                     card; Settings only shows and removes what is allowed.
// Same in all three: names first (phone contact, else Signal profile name,
// else the number), groups visible but not selectable, the privacy note as
// one line with the rest behind "Lisää", no message text anywhere.
// Production: ControlButton, Icon, LetterMark, Surface, SearchField,
// react-aria Checkbox/Radio, ig-* and ah-dialog classes, all tokens.

setPersonalLanguage('fi');
const NAMES = ['1 · Viimeisimmät', '2 · Haku', '3 · Keskustelusta'];
const LINES = [
  '1 · Viimeisimmät: dialogi näyttää kymmenen viimeisintä keskustelua ja haun niiden yllä. Koko lista A–Ö vasta pyynnöstä.',
  '2 · Haku: listaa ei ole. Yksi hakukenttä; osumat viimeisin ensin, valitut siruina.',
  '3 · Keskustelusta: Asetuksissa ei valita mitään. Kerrot agentille kenen viestit, ja hyväksyt osumat kortilla.',
];
const RECOMMEND = 'Suositus: 1 · Viimeisimmät. Etsitty keskustelu on lähes aina kymmenen viimeisimmän joukossa, joten useimmiten riittää yksi rasti ilman kirjoittamista; haku hoitaa loput.';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get('v') ?? 1) - 1));
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';

const tone = (c: Chat) => ((c.name.codePointAt(0) ?? 0) % 4) as 0 | 1 | 2 | 3;
const initial = (c: Chat) => (c.source === 'number' ? '#' : c.group ? c.name[0] : c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)).toLocaleUpperCase('fi');
const list = (ids: string[]) => { const n = ids.map((id) => byId(id).name); return n.length > 1 ? `${n.slice(0, -1).join(', ')} ja ${n[n.length - 1]}` : n[0]; };

/** One quiet line under the name: when, and only what is needed to tell rows apart. */
function meta(c: Chat): string {
  const bits = [when(c.ago)];
  if (c.group) bits.push(`ryhmä, ${c.group} jäsentä · ei vielä valittavissa`);
  if (c.source === 'profile') bits.push('nimi Signal-profiilista');
  if (c.source === 'number') bits.push('ei nimeä puhelimessa');
  if (c.number) bits.push(c.number);
  return bits.join(' · ');
}

const Avatar = ({c}: {c: Chat}) => <span className={`kv-av${c.group ? ' group' : ''}`}><LetterMark mark={initial(c)} tone={tone(c)} small /></span>;

function Row({c, px, on, set}: {c: Chat; px: string; on: boolean; set: (on: boolean) => void}) {
  return (
    <Checkbox className="kv-row" isDisabled={Boolean(c.group)} isSelected={on} onChange={set} data-testid={`${px}-pick-${c.id}`}>
      <span className="kv-box" aria-hidden="true"><Icon name="check" /></span>
      <Avatar c={c} />
      <span className="kv-who"><b>{c.name}</b><small>{meta(c)}</small></span>
    </Checkbox>
  );
}

function Privacy({px}: {px: string}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="kv-privacy">
      <p><Icon name="shield" /><span>{PRIVACY}{' '}
        <Button size="inline" variant="quiet" aria-expanded={open} data-testid={`${px}-more`} onPress={() => setOpen(!open)}>{open ? 'Vähemmän' : 'Lisää'}</Button></span></p>
      {open ? <ul data-testid={`${px}-more-panel`}>{PRIVACY_MORE.map((l) => <li key={l}>{l}</li>)}</ul> : null}
    </div>
  );
}

function Chips({px, chosen, drop}: {px: string; chosen: string[]; drop: (id: string) => void}) {
  if (!chosen.length) return null;
  return (
    <div className="kv-chips" aria-label="Valitut">
      {chosen.map((id) => (
        <Button key={id} size="inline" presentation="pill" variant="secondary" data-testid={`${px}-chip-${id}`} aria-label={`Poista ${byId(id).name}`} onPress={() => drop(id)}>
          {byId(id).name}<Icon name="cross" />
        </Button>
      ))}
    </div>
  );
}

/** Dashed simulation buttons stand in for typing, so the check can drive search. */
const Try = ({px, q, n, set}: {px: string; q: string; n?: number; set: (q: string) => void}) => (
  <button type="button" className="kv-sim" data-testid={`${px}-try${n ? `-${n}` : ''}`} onClick={() => set(q)}>Kokeile: kirjoita «{q}»</button>
);

// ---------- Directions 1 and 2: the dialog right after linking ----------

function Picker({dir, px, chosen, setChosen}: {dir: 0 | 1; px: string; chosen: string[]; setChosen: (c: string[]) => void}) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const hits = search(q);
  const toggle = (id: string) => (on: boolean) => setChosen(on ? [...chosen, id] : chosen.filter((x) => x !== id));
  const rows = (list: Chat[]) => list.map((c) => <Row key={c.id} c={c} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} />);
  const limit = dir === 1 ? 8 : Infinity;
  return (
    <>
      <div className="kv-searchrow">
        <SearchField data-testid={`${px}-search`} label={dir === 1 ? 'Kenen viestit agentti saa lukea?' : 'Hae'} placeholder="Nimi, ryhmä tai numero" value={q} onChange={setQ} onClear={() => setQ('')}
          resultSummary={q ? (hits.length ? `${hits.length} osumaa` : 'Ei osumia') : ''} />
        <div className="kv-trys"><Try px={px} q="ai" set={setQ} />{dir === 1 ? <Try px={px} q="mik" n={2} set={setQ} /> : null}</div>
      </div>
      <Chips px={px} chosen={chosen} drop={(id) => setChosen(chosen.filter((x) => x !== id))} />
      <div className="kv-list" role="group" aria-label="Keskustelut" data-testid={`${px}-list`}>
        {q ? (
          hits.length ? <>{rows(hits.slice(0, limit))}{hits.length > limit ? <p className="kv-quiet">{hits.length - limit} muuta osumaa. Tarkenna hakua.</p> : null}</>
            : <p className="kv-quiet">Ei osumia. Keskustelu tulee näkyviin, kun siihen tulee viesti.</p>
        ) : dir === 1 ? (
          <p className="kv-empty"><Icon name="search" /><span>Kirjoita nimi. Signalissa on {CONTACTS} yhteystietoa ja {GROUPS} ryhmää.</span></p>
        ) : (
          <>
            <p className="kv-h">Viimeisimmät</p>
            {rows(CHATS.slice(0, RECENT))}
            {all ? (
              <><p className="kv-h">Kaikki A–Ö</p>{rows(CHATS.slice(RECENT).sort((a, b) => a.name.localeCompare(b.name, 'fi')))}</>
            ) : (
              <Button size="row" variant="quiet" data-testid={`${px}-show-all`} onPress={() => setAll(true)}>Näytä kaikki {CHATS.length} keskustelua</Button>
            )}
          </>
        )}
      </div>
    </>
  );
}

const summary = (chosen: string[]) => (chosen.length ? `Agentti lukee: ${chosen.map((id) => byId(id).name).join(', ')}` : 'Agentti ei lue mitään');

function SettingsBehind({px, chosen, open, change, children}: {px: string; chosen: string[] | null; open: boolean; change?: () => void; children?: ReactNode}) {
  return (
    <div className="kv-settings-page" aria-hidden={open || undefined}>
      <p className="kv-crumb">Asetukset › Tiedot agenteille</p>
      <h3 className="ig-h3">Viestisovellukset</h3>
      <Surface as="article" pad="none" className="ig-card" data-testid={`${px}-card`}>
        <div className="ig-acc">
          <LetterMark mark="S" tone={0} />
          <div><span className="ig-rn">Signal</span><span className="ig-meta">{chosen ? summary(chosen) : 'Linkitetty'}</span></div>
          {change ? <Button size="row" variant="secondary" data-testid={`${px}-change`} onPress={change}>Muuta</Button> : null}
        </div>
        {children}
      </Surface>
    </div>
  );
}

function DialogFlow({dir, px}: {dir: 0 | 1; px: string}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [open, setOpen] = useState(true);
  const reopen = () => { setChosen(saved ?? []); setOpen(true); };
  return (
    <div className={`kv-settings${open ? ' dimmed' : ''}`}>
      <SettingsBehind px={px} chosen={saved} open={open} change={reopen} />
      {open ? (
        <div className="kv-scrim">
          <div className="ah-dialog kv-dlg" role="dialog" aria-label="Signal: valitse keskustelut" data-testid={`${px}-dialog`}>
            <div className="ig-dh">
              <LetterMark mark="S" tone={0} small />
              <h2>{saved ? 'Muuta valittuja keskusteluja' : 'Mitkä keskustelut agentti lukee?'}</h2>
              <Button size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={() => setOpen(false)}><Icon name="cross" /></Button>
            </div>
            {saved ? null : <p className="kv-linked"><Icon name="check" /><span>Signal linkitetty. Agentti ei lue vielä mitään.</span></p>}
            <Privacy px={px} />
            <Picker dir={dir} px={px} chosen={chosen} setChosen={setChosen} />
            <div className="kv-foot">
              <Button size="page" variant="secondary" onPress={() => setOpen(false)}>{saved ? 'Peruuta' : 'Myöhemmin'}</Button>
              <Button size="page" variant="primary" data-testid={`${px}-save`} isDisabled={!chosen.length && !saved} onPress={() => { setSaved(chosen); setOpen(false); }}>
                {chosen.length ? `Tallenna (${chosen.length})` : saved ? 'Tallenna' : 'Valitse keskustelu'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------- Direction 3: choose in a conversation ----------

const ASKS = [
  {who: 'Mikko', ids: ['mikko', 'mikko-s']},
  {who: 'Aino', ids: ['aino-v', 'aino-m']},
];

function Ask({px, decided, decide}: {px: string; decided: string[] | null; decide: (ids: string[]) => void}) {
  const [pick, setPick] = useState<Record<string, string>>({Mikko: 'mikko', Aino: 'aino-v'});
  const [extra, setExtra] = useState<string[]>([]);
  const [other, setOther] = useState(false);
  const [q, setQ] = useState('');
  const ids = [...ASKS.map((a) => pick[a.who]).filter((id) => id !== 'none'), ...extra];
  if (decided) {
    return (
      <p className="kv-receipt" data-testid={`${px}-receipt`}><Icon name={decided.length ? 'check' : 'cross'} />
        <span>{decided.length ? `Sallit: ${list(decided)}. Näet ja poistat ne Asetuksissa.` : 'Et sallinut. Agentti ei lue mitään.'}</span></p>
    );
  }
  const hits = search(q).slice(0, 5);
  return (
    <Surface pad="card" className="kv-ask" data-testid={`${px}-ask`}>
      <p className="kv-ask-h"><LetterMark mark="S" tone={0} small /><b>Anna agentin lukea Signalissa</b></p>
      {ASKS.map((a) => (
        <RadioGroup key={a.who} className="kv-choose" aria-label={`${a.who}: kuka`} value={pick[a.who]} onChange={(v) => setPick({...pick, [a.who]: v})}>
          <span className="kv-choose-h">«{a.who}» – {a.ids.length} osumaa</span>
          {[...a.ids, 'none'].map((id) => (
            <Radio key={id} value={id} className="kv-row radio" data-testid={`${px}-ask-${a.who.toLowerCase()}-${id}`}>
              <span className="kv-dot" aria-hidden="true" />
              {id === 'none' ? <span className="kv-who"><b>Ei kumpikaan</b></span> : <><Avatar c={byId(id)} /><span className="kv-who"><b>{byId(id).name}</b><small>{meta(byId(id))}</small></span></>}
            </Radio>
          ))}
        </RadioGroup>
      ))}
      {extra.length ? <Chips px={px} chosen={extra} drop={(id) => setExtra(extra.filter((x) => x !== id))} /> : null}
      {other ? (
        <div className="kv-other">
          <SearchField data-testid={`${px}-search`} label="Lisää joku muu" placeholder="Nimi, ryhmä tai numero" value={q} onChange={setQ} onClear={() => setQ('')} resultSummary={q ? `${search(q).length} osumaa` : ''} />
          <Try px={px} q="lii" set={setQ} />
          <div className="kv-list short">{hits.map((c) => <Row key={c.id} c={c} px={px} on={extra.includes(c.id)} set={(on) => setExtra(on ? [...extra, c.id] : extra.filter((x) => x !== c.id))} />)}</div>
        </div>
      ) : (
        <Button size="inline" variant="quiet" data-testid={`${px}-ask-other`} onPress={() => setOther(true)}><Icon name="plus" />Joku muu</Button>
      )}
      <Privacy px={px} />
      <div className="kv-foot">
        <Button size="row" variant="secondary" data-testid={`${px}-deny`} onPress={() => decide([])}>Älä salli</Button>
        <Button size="row" variant="primary" data-testid={`${px}-allow`} isDisabled={!ids.length} onPress={() => decide(ids)}>{ids.length ? `Salli ${ids.length} keskustelua` : 'Valitse keskustelu'}</Button>
      </div>
    </Surface>
  );
}

function ConversationFlow({px}: {px: string}) {
  const [tab, setTab] = useState<'chat' | 'settings'>('chat');
  const [allowed, setAllowed] = useState<string[] | null>(null);
  const kept = allowed ?? [];
  return (
    <div className="kv-settings conv">
      <div className="kv-tabs" role="tablist" aria-label="Näkymä">
        <button type="button" role="tab" aria-selected={tab === 'chat'} data-testid={`${px}-tab-chat`} onClick={() => setTab('chat')}>Keskustelussa</button>
        <button type="button" role="tab" aria-selected={tab === 'settings'} data-testid={`${px}-tab-settings`} onClick={() => setTab('settings')}>Asetuksissa</button>
      </div>
      {tab === 'chat' ? (
        <div className="kv-conv">
          <p className="kv-convh"><b>Lauantain palaveri</b><span className="ig-meta">Pi · koti</span></p>
          <div className="kv-scroll">
            <p className="kv-user">Seuraa Mikon ja Ainon Signal-viestejä ja kerro, jos he kysyvät lauantain palaverista.</p>
            <p className="kv-agent">Tarvitsen luvan lukea heidän keskustelunsa. Kumpikin nimi löytyi kahdesti, joten tarkista valinta.</p>
            <Ask px={px} decided={allowed} decide={setAllowed} />
            {allowed?.length ? <p className="kv-agent">Seuraan nyt näitä keskusteluja: {list(allowed)}. Kerron täällä, jos palaveri mainitaan.</p> : null}
          </div>
          <p className="kv-composer"><span>Kirjoita agentille…</span><Icon name="forward" /></p>
        </div>
      ) : (
        <SettingsBehind px={px} chosen={allowed ? kept : []} open={false}>
          <div className="kv-allowed">
            {kept.length ? kept.map((id) => (
              <div key={id} className="kv-allowed-row"><Avatar c={byId(id)} /><span className="kv-who"><b>{byId(id).name}</b><small>sallittu tänään 10.00 keskustelussa Lauantain palaveri</small></span>
                <Button size="row" variant="quiet" data-testid={`${px}-remove-${id}`} onPress={() => setAllowed(kept.filter((x) => x !== id))}>Poista</Button></div>
            )) : <p className="kv-quiet">Kerro agentille keskustelussa, kenen Signal-viestit se saa lukea. Hyväksyt jokaisen erikseen.</p>}
          </div>
        </SettingsBehind>
      )}
    </div>
  );
}

const Flow = ({dir, px}: {dir: number; px: string}) => (dir === 2 ? <ConversationFlow px={px} /> : <DialogFlow dir={dir as 0 | 1} px={px} />);

function Page({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  return (
    <div className="kv-review" data-direction={direction + 1}>
      <header className="kv-bar">
        <strong>{title}</strong>
        <label>Teema <select value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="kv-note">{NOTE}</span>
        <ol className="kv-lines" data-testid="direction-lines">{LINES.map((l, i) => <li key={l} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}</ol>
        <p className="kv-recommend">{RECOMMEND}</p>
      </header>
      <main className="kv-stage" data-testid="d-stage">
        <section className="kv-desk" aria-label="Työpöytä"><Flow key={direction} dir={direction} px="d" /></section>
        <figure className="kv-phone" aria-label="Puhelin">
          <div className="kv-phone-screen"><Flow key={direction} dir={direction} px="p" /></div>
          <figcaption>Puhelimella</figcaption>
        </figure>
      </main>
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <Page key={direction} direction={direction} />);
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
