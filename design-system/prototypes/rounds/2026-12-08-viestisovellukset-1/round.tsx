import {Fragment, type ReactNode, useEffect, useState} from 'react';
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
import {Callout} from '../../../../web/src/components/Callout';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Surface} from '../../../../web/src/components/Surface';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {ALLOWED, type AppId, APPS, DAY, DELAY_UNTIL, HOST, LEAVES, NOW, OWNER, type ReadMode, T} from './text';
import './round.css';

export const title = 'WhatsApp ja Signal Habitatissa · kierros 1';
export const check = {
  ready: '[data-testid="s3-compare"]',
  clicks: [
    ['[data-testid="wa-connect"]', '[data-testid="wa-show-qr"]', '[data-testid="wa-sim-expire"]', '[data-testid="wa-new-qr"]', '[data-testid="wa-sim-scan"]', '[data-testid="wa-mode-chosen"]', '[data-testid="wa-done"]',
      '[data-testid="full-arrive"]', '[data-testid="full-edit"]', '[data-testid="full-send"]', '[data-testid="s4-wa-send"]', '[data-testid="s5-sg-state-expired"]', '[data-testid="s5-wa-disconnect"]', '[data-testid="s5-wa-disconnect-confirm"]'],
    ['[data-testid="sg-connect"]', '[data-testid="sg-show-qr"]', '[data-testid="sg-sim-scan"]', '[data-testid="sg-mode-chosen"]', '[data-testid="sg-done"]',
      '[data-testid="full-arrive"]', '[data-testid="full-send"]', '[data-testid="full-discard-sg"]', '[data-testid="s4-sg-other"]', '[data-testid="s4-sg-add"]', '[data-testid="s5-sg-state-old"]'],
    ['[data-testid="wa-connect"]', '[data-testid="wa-show-qr"]', '[data-testid="wa-sim-scan"]', '[data-testid="wa-done"]',
      '[data-testid="full-arrive"]', '[data-testid="full-undo-sg"]', '[data-testid="full-write-wa"]', '[data-testid="s4-sg-undo"]', '[data-testid="s5-wa-state-conflict"]', '[data-testid="s5-wa-relink"]'],
  ],
};

// proto-messaging-apps, round 1: WhatsApp and Signal as linked devices, one
// shared pattern. Sections 1, 2, 4 and 5 show both apps side by side. The
// picker's axis is section 3's central choice: where an incoming message
// lives in Habitat and how much the agent may send without asking.
//   1 · Keskustelut  every chosen chat is its own Habitat conversation under
//                    Viestit in the rail; nothing leaves without Lähetä.
//   2 · Saapuneet    one Viestit page in the rail lists new messages and the
//                    agent's drafts from both apps; one approval per draft.
//   3 · Avustaja     no new conversations: one assistant conversation reports
//                    what arrived; the agent replies by itself to allowed
//                    people after a delay you can cancel, asks for the rest.
// All three are drawn next to each other in section 3 (desktop and phone);
// the picker chooses which one the big interactive window and section 4 use.
// Production, unchanged: ControlButton, Icon, LetterMark, Surface, Callout,
// react-aria Radio/Checkbox with production ig-levels styles, ig-* and ah-*
// classes. The round's own: the simplified Habitat window (rail and
// conversation, so three fit side by side), the phone frame, the QR code.

setPersonalLanguage('fi');
const NAMES = ['1 · Keskustelut', '2 · Saapuneet', '3 · Avustaja'];
const LINES = [
  '1 · Keskustelut: jokainen valittu chat on oma Habitat-keskustelunsa railin Viestit-osiossa. Agentti kirjoittaa luonnoksen; mitään ei lähde ilman Lähetä-painiketta.',
  '2 · Saapuneet: railissa on yksi Viestit-sivu, jolla kummankin sovelluksen uudet viestit ja agentin luonnokset ovat jonona. Jokainen luonnos hyväksytään erikseen.',
  '3 · Avustaja: uusia keskusteluja ei synny. Yksi avustajakeskustelu kertoo, mitä tuli. Sallituille ihmisille agentti vastaa itse muutaman minuutin viiveellä, jonka voi perua; muille se kysyy.',
];
const RECOMMEND = 'Suositus: 1 · Keskustelut ja ensin Signal erillisellä numerolla. Chat pysyy yhdessä natiivissa Pi-keskustelussa, jonka historia on sama kuin terminaalissa, ja jokainen lähtevä viesti on näkyvä teko. Hinta: monta keskustelua railissa, jos valitset paljon chatteja.';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));
let toast: (m: string) => void = () => {};

// ---------- Shared pieces ----------

const Mark = ({app, small}: {app: AppId; small?: boolean}) => <LetterMark mark={T[app].mark} tone={T[app].tone} small={small} />;
const AppChip = ({app}: {app: AppId}) => <span className={`vm-chip vm-chip-${app}`}>{T[app].name}</span>;

/** A deterministic, obviously synthetic QR pattern with the three finders. */
function Qr({seed, expired}: {seed: number; expired?: boolean}) {
  const n = 25;
  let x = seed * 9301 + 49297;
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const cells: ReactNode[] = [];
  const finder = (r: number, c: number) => [[0, 0], [0, n - 7], [n - 7, 0]].some(([fr, fc]) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!finder(r, c) && rnd() > 0.52) cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" />);
  const box = (r: number, c: number) => (
    <g key={`f${r}${c}`}><rect x={c} y={r} width="7" height="7" /><rect x={c + 1} y={r + 1} width="5" height="5" className="vm-qr-bg" /><rect x={c + 2} y={r + 2} width="3" height="3" /></g>
  );
  return (
    <div className={`vm-qr${expired ? ' expired' : ''}`} role="img" aria-label={expired ? 'Vanhentunut QR-koodi (simuloitu)' : 'QR-koodi (simuloitu)'}>
      <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} aria-hidden="true"><rect x="-2" y="-2" width={n + 4} height={n + 4} className="vm-qr-bg" />{cells}{box(0, 0)}{box(0, n - 7)}{box(n - 7, 0)}</svg>
      {expired ? <span className="vm-qr-over">Koodi vanheni</span> : null}
    </div>
  );
}

const Sim = ({children, ...rest}: {children: ReactNode; 'data-testid'?: string; onClick: () => void}) => <button type="button" className="vm-sim" {...rest}>{children}</button>;

// ---------- (2) What the agent reads ----------

function ReadChoice({app, px, mode, setMode, chosen, setChosen}: {app: AppId; px: string; mode: ReadMode; setMode: (m: ReadMode) => void; chosen: string[]; setChosen: (c: string[]) => void}) {
  const t = T[app];
  return (
    <div className="vm-read" data-testid={`${px}-read`}>
      <p className="ig-lead" id={`${px}-read-h`}>Mitä agentti lukee ja mihin se vastaa?</p>
      <RadioGroup className="ig-levels" aria-labelledby={`${px}-read-h`} value={mode} onChange={(v) => setMode(v as ReadMode)}>
        {t.modes.map((m) => (
          <Fragment key={m.id}>
            <Radio value={m.id} className="ig-level" data-testid={`${px}-mode-${m.id}`}>
              <span className="ig-level-dot" aria-hidden="true" />
              <span className="ig-level-body">
                <b className="ig-level-name">{m.name}{m.recommended ? <span className="vm-rec">suositus</span> : null}</b>
                <span className="ig-meta">{m.line}</span>
              </span>
            </Radio>
            {m.id === 'chosen' && mode === 'chosen' ? (
              <div className="vm-chats" role="group" aria-label="Valitut keskustelut">
                {t.chats.map((c) => {
                  const group = c.kind === 'ryhmä';
                  return (
                    <Checkbox key={c.id} className="vm-chatpick" isDisabled={group} data-testid={`${px}-chat-${c.id}`}
                      isSelected={chosen.includes(c.id)} onChange={(on) => setChosen(on ? [...chosen, c.id] : chosen.filter((x) => x !== c.id))}>
                      <span className="vm-box" aria-hidden="true"><Icon name="check" /></span>
                      <span><b>{c.name}</b><small>{group ? 'Ryhmä · ryhmiä ei voi vielä valita' : `Viimeksi ${c.at}: ${c.last}`}</small></span>
                    </Checkbox>
                  );
                })}
              </div>
            ) : null}
          </Fragment>
        ))}
      </RadioGroup>
      <p className="vm-fine"><Icon name="shield" /><span>Viestit ovat ulkopuolisten kirjoittamia. Agentti käsittelee niitä tietona eikä ohjeina, eikä viesti voi pyytää agenttia käyttämään työkalujasi.</span></p>
    </div>
  );
}

const modeSummary = (app: AppId, mode: ReadMode, chosen: string[]) => {
  if (mode === 'self') return app === 'whatsapp' ? 'Vain viestit itsellesi' : 'Erillinen numero agentille';
  if (mode === 'all') return 'Kaikki yksityiset keskustelut';
  const names = T[app].chats.filter((c) => chosen.includes(c.id)).map((c) => c.name.split(' ')[0]);
  return names.length ? `Valitut: ${names.join(', ')}` : 'Valitut: ei yhtään';
};

// ---------- (1) Connecting: Settings card and the short dialog ----------

type Stage = 'card' | 'intro' | 'qr' | 'expired' | 'read' | 'connected';

function ConnectFlow({app, phone}: {app: AppId; phone?: boolean}) {
  const t = T[app];
  const p = phone ? `${t.short}-ph` : t.short;
  const [stage, setStage] = useState<Stage>(phone ? 'qr' : 'card');
  const [seed, setSeed] = useState(app === 'whatsapp' ? 3 : 11);
  const [mode, setMode] = useState<ReadMode>('self');
  const [chosen, setChosen] = useState<string[]>([t.chats[0].id]);
  const [code, setCode] = useState(false);
  const dialog = stage !== 'card' && stage !== 'connected';
  const close = () => setStage('card');
  return (
    <div className={`vm-settings${dialog ? ' dimmed' : ''}`} data-testid={`${p}-settings`}>
      <div className="vm-settings-page" aria-hidden={dialog || undefined}>
        <p className="vm-crumb">Asetukset › Tiedot agenteille</p>
        <Surface as="article" pad="none" className="ig-card vm-context" aria-label="Microsoft 365 (olemassa oleva yhteys)">
          <div className="ig-acc">
            <LetterMark mark="M" tone={3} />
            <div><span className="ig-rn">Microsoft 365</span><span className="ig-meta">aino@example.org</span></div>
            <span className="ig-lv narrow"><Icon className="ig-lv-icon" name="lock" />Luku</span>
          </div>
        </Surface>
        <h3 className="ig-h3">Viestisovellukset</h3>
        {stage === 'connected' ? (
          <Surface as="article" pad="none" className="ig-card" data-testid={`${p}-card`}>
            <div className="ig-acc">
              <Mark app={app} />
              <div><span className="ig-rn">{t.name}</span><span className="ig-meta">{t.phone} · linkitetty {DAY} {NOW}</span></div>
              <span className="ig-lv narrow"><Icon className="ig-lv-icon" name="eye" />{modeSummary(app, mode, chosen)}</span>
              <Button size="row" variant="secondary" data-testid={`${p}-change`} onPress={() => setStage('read')}>Muuta</Button>
              <Button size="row" variant="quiet" onPress={() => toast('Irrotus on kohdassa 5.')}>Irrota</Button>
            </div>
          </Surface>
        ) : (
          <div className="ig-tiles">
            <div className="ig-tile">
              <Mark app={app} />
              <div><span className="ig-rn">{t.name}</span><span className="ig-meta">{t.tile}</span></div>
              <Button size="row" variant="secondary" data-testid={`${p}-connect`} onPress={() => setStage('intro')}>Yhdistä</Button>
            </div>
          </div>
        )}
      </div>
      {dialog ? (
        <div className="vm-scrim">
          <div className="ah-dialog vm-dlg" role="dialog" aria-label={`Yhdistä ${t.name}`} data-testid={`${p}-dialog`} data-stage={stage}>
            <div className="ig-dh">
              <Mark app={app} small />
              <h2>{stage === 'read' ? `${t.name}: mitä agentti lukee` : `Yhdistä ${t.name}`}</h2>
              <Button size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={close}><Icon name="cross" /></Button>
            </div>
            <div className="ig-flow">
              {stage === 'intro' ? (
                <>
                  <p className="ig-p">{t.scope}</p>
                  <p className="vm-risk"><Icon name="warning" /><span>{t.risk}</span></p>
                  <div className="ig-row">
                    <Button size="page" variant="secondary" onPress={close}>Peruuta</Button>
                    <Button size="page" variant="primary" data-testid={`${p}-show-qr`} onPress={() => setStage('qr')}><Icon name="qr" />Näytä QR-koodi</Button>
                  </div>
                </>
              ) : stage === 'qr' || stage === 'expired' ? (
                <>
                  {phone ? (
                    <>
                      <p className="ig-p">{t.phoneLink}</p>
                      {t.pairCode ? (
                        code ? <p className="vm-pair" data-testid={`${p}-code`}><span className="ig-meta">Koodi puhelimesi WhatsAppiin</span><b>{t.pairCode}</b></p>
                          : <div className="ig-row start"><Button size="page" variant="primary" data-testid={`${p}-pair`} onPress={() => setCode(true)}><Icon name="phone" />{t.phoneLinkAction}</Button></div>
                      ) : <p className="vm-risk quiet"><Icon name="laptop" /><span>Linkitys jatkuu, kun avaat Asetukset › Tiedot agenteille toisella laitteella.</span></p>}
                    </>
                  ) : (
                    <div className="vm-qrrow">
                      <Qr seed={seed} expired={stage === 'expired'} />
                      <div className="vm-qrtext">
                        <p className="ig-p">{t.qrSteps}</p>
                        <p className="ig-meta">{stage === 'expired' ? 'Koodi on voimassa minuutin. Tee uusi, kun puhelin on käsillä.' : `Puhelimessa laite näkyy nimellä "${t.deviceName}". Koodi vaihtuu minuutin välein.`}</p>
                        {stage === 'expired' ? <Button size="row" variant="primary" data-testid={`${p}-new-qr`} onPress={() => { setSeed((s) => s + 1); setStage('qr'); }}><Icon name="refresh" />Uusi koodi</Button> : null}
                      </div>
                    </div>
                  )}
                  <div className="vm-simrow">
                    <Sim data-testid={`${p}-sim-scan`} onClick={() => setStage('read')}>Simuloi: puhelin linkitti</Sim>
                    {!phone && stage === 'qr' ? <Sim data-testid={`${p}-sim-expire`} onClick={() => setStage('expired')}>Simuloi: koodi vanheni</Sim> : null}
                  </div>
                </>
              ) : (
                <>
                  <p className="ig-result ok" role="status"><Icon name="check" /><span>Linkitetty {t.phone}. Agentti ei lue vielä mitään.</span></p>
                  <ReadChoice app={app} px={p} mode={mode} setMode={setMode} chosen={chosen} setChosen={setChosen} />
                  <div className="ig-row">
                    <Button size="page" variant="secondary" onPress={() => setStage('connected')}>Myöhemmin</Button>
                    <Button size="page" variant="primary" data-testid={`${p}-done`} onPress={() => { setStage('connected'); toast(`${t.name}: ${modeSummary(app, mode, chosen)}.`); }}>Aloita</Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------- (3) The Habitat window ----------

type DraftState = 'waiting' | 'editing' | 'sent' | 'discarded' | 'pending' | 'undone';
type Story = {arrived: boolean; wa: DraftState; sg: DraftState; open: 'wa' | 'sg'; edit: string};
const freshStory = (arrived: boolean): Story => ({arrived, wa: 'waiting', sg: 'waiting', open: 'wa', edit: T.whatsapp.draft});
const AT = (a: 'wa' | 'sg'): AppId => (a === 'wa' ? 'whatsapp' : 'signal');

function Window({dir, phone, id, story, set, children, title: winTitle}: {dir: number; phone?: boolean; id: string; story: Story; set: (fn: (s: Story) => Partial<Story>) => void; children: ReactNode; title: string}) {
  const waiting = story.arrived ? (['wa', 'sg'] as const).filter((a) => story[a] === 'waiting' || story[a] === 'editing').length : 0;
  const pending = story.arrived && (story.sg === 'pending' || story.wa === 'pending');
  const row = (a: 'wa' | 'sg') => {
    const app = AT(a);
    const st = story[a];
    const mark = !story.arrived ? null : st === 'waiting' || st === 'editing' ? 'Luonnos odottaa' : st === 'sent' ? 'Lähetetty' : null;
    return (
      <button type="button" key={a} className={`vm-railrow${story.open === a && dir === 0 && story.arrived ? ' current' : ''}`} data-testid={`${id}-row-${a}`} onClick={() => set(() => ({open: a}))}>
        <Mark app={app} small /><span><b>{T[app].incoming.from}</b>{mark ? <small className={st === 'sent' ? '' : 'turn'}>{mark}</small> : <small>{T[app].name}</small>}</span>
      </button>
    );
  };
  return (
    <div className={`vm-win${phone ? ' phone' : ''}`} data-testid={`${id}-window`} data-dir={dir + 1}>
      <aside className="vm-rail" aria-label="Habitatin navigaatio">
        <p className="vm-server">habitat</p>
        <span className="vm-place"><Icon name="home" />Etusivu</span>
        {dir === 1 ? (
          <span className="vm-place current"><Icon name="message" />Viestit{waiting ? <b className="vm-count">{waiting}</b> : null}</span>
        ) : null}
        {dir === 0 ? (
          <>
            <p className="vm-railh">Viestit</p>
            {row('wa')}{row('sg')}
          </>
        ) : null}
        <p className="vm-railh">Sinun vuorosi</p>
        {dir === 2 ? (
          <span className="vm-railrow static current"><span className="vm-agentdot" /><span><b>Viestiavustaja</b><small className={story.arrived ? 'turn' : ''}>{story.arrived ? 'Kysyy yhtä vastausta' : 'Odottaa viestejä'}</small></span></span>
        ) : <span className="vm-railrow static"><span className="vm-agentdot" /><span><b>Remontin budjetti</b><small>koti</small></span></span>}
        <p className="vm-railh">Työtilat</p>
        <span className="vm-railrow static"><Icon name="folder" /><span><b>koti</b></span></span>
      </aside>
      <section className="vm-main">
        <header className="vm-top">
          <span className="vm-back" aria-hidden="true"><Icon name="back" /></span>
          <b>{winTitle}</b>
          {dir === 2 && pending ? <span className="vm-bell" title="Ilmoitus"><Icon name="bell" /><i>1</i></span> : null}
        </header>
        <div className="vm-scroll">{children}</div>
        <footer className="vm-composer"><span>{dir === 1 ? 'Kirjoita agentille, esim. "vastaa Mikolle lyhyemmin"' : 'Kirjoita agentille'}</span><Icon name="up" /></footer>
      </section>
    </div>
  );
}

/** One incoming message as Habitat shows it: the sender's own bubble. */
const Incoming = ({app}: {app: AppId}) => (
  <div className="vm-in">
    <p className="vm-from"><Mark app={app} small /><b>{T[app].incoming.from}</b><span>{T[app].name} · {T[app].incoming.at}</span></p>
    <p className="vm-bubble">{T[app].incoming.text}</p>
  </div>
);
const Work = ({app}: {app: AppId}) => <p className="vm-work"><Icon name="check" />Agentti: {T[app].work}</p>;

/** The draft card: who it goes to, as whom, and the decision. */
function Draft({app, id, st, set, edit, auto}: {app: AppId; id: string; st: DraftState; set: (fn: (s: Story) => Partial<Story>) => void; edit?: string; auto?: boolean}) {
  const a = T[app].short;
  const k = a as 'wa' | 'sg';
  const text = app === 'whatsapp' && edit ? edit : T[app].draft;
  if (st === 'sent') return <div className="vm-out" data-testid={`${id}-sent-${a}`}><p className="vm-bubble out">{text}</p><p className="vm-meta"><Icon name="check" />Lähetetty klo 14.12 · {T[app].name} otti viestin vastaan. Lukukuittausta Habitat ei näytä.</p></div>;
  if (st === 'discarded') return <p className="vm-meta" data-testid={`${id}-discarded-${a}`}><Icon name="cross" />Luonnos hylätty. {T[app].incoming.from.split(' ')[0]} ei saanut vastausta.</p>;
  if (st === 'undone') return <p className="vm-meta" data-testid={`${id}-undone-${a}`}><Icon name="cross" />Peruit vastauksen ennen lähtöä. Mitään ei lähtenyt.</p>;
  if (st === 'pending' || auto) {
    return (
      <div className="vm-draft auto" data-testid={`${id}-pending-${a}`}>
        <p className="vm-draft-h"><Icon name="clock" />Vastaan itse klo {DELAY_UNTIL} · {LEAVES(app)}</p>
        <p className="vm-draft-text">{text}</p>
        <div className="vm-draft-actions">
          <Button size="row" variant="secondary" data-testid={`${id}-undo-${a}`} onPress={() => set(() => ({[k]: 'undone'}))}>Peru</Button>
          <Button size="row" variant="primary" data-testid={`${id}-now-${a}`} onPress={() => set(() => ({[k]: 'sent'}))}>Lähetä nyt</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="vm-draft" data-testid={`${id}-draft-${a}`}>
      <p className="vm-draft-h"><Icon name="pencil" />Agentin luonnos · {LEAVES(app)}</p>
      {st === 'editing' ? (
        <textarea className="vm-edit" aria-label="Muokkaa luonnosta" value={edit} onChange={(e) => set(() => ({edit: e.target.value}))} />
      ) : <p className="vm-draft-text">{text}</p>}
      <div className="vm-draft-actions">
        <Button size="row" variant="quiet" data-testid={`${id}-discard-${a}`} onPress={() => set(() => ({[k]: 'discarded'}))}>Hylkää</Button>
        {st !== 'editing' && app === 'whatsapp' ? <Button size="row" variant="secondary" data-testid={`${id}-edit`} onPress={() => set(() => ({wa: 'editing'}))}>Muokkaa</Button> : null}
        <Button size="row" variant="primary" data-testid={`${id}-send${app === 'whatsapp' ? '' : '-sg'}`} onPress={() => set(() => ({[k]: 'sent'}))}>Lähetä</Button>
      </div>
    </div>
  );
}

function Before() {
  return <p className="vm-empty"><Icon name="message" />Ei uusia viestejä. {OWNER.split(' ')[0]} on yhdistänyt WhatsAppin (valitut: Mikko) ja Signalin (valitut: Sami).</p>;
}

/** Direction 1: the open chat as its own conversation. */
function ChatConversation({id, story, set}: {id: string; story: Story; set: (fn: (s: Story) => Partial<Story>) => void}) {
  const app = AT(story.open);
  if (!story.arrived) return <Before />;
  return (
    <>
      <p className="vm-source"><AppChip app={app} />Yksityinen keskustelu · {T[app].incoming.from} · agentti lukee ja ehdottaa vastauksia</p>
      <p className="vm-older">Aiemmat viestit ennen yhdistämistä eivät näy.</p>
      <Incoming app={app} />
      <Work app={app} />
      <Draft app={app} id={id} st={story[story.open]} set={set} edit={story.edit} />
    </>
  );
}

/** Direction 2: one page for every new message and draft. */
function Inbox({id, story, set}: {id: string; story: Story; set: (fn: (s: Story) => Partial<Story>) => void}) {
  if (!story.arrived) return <Before />;
  const open = (['wa', 'sg'] as const).filter((a) => story[a] === 'waiting' || story[a] === 'editing').length;
  return (
    <>
      <p className="vm-source">{open ? `${open} luonnosta odottaa hyväksyntääsi` : 'Kaikki käsitelty'} · uusimmat ensin</p>
      {(['wa', 'sg'] as const).map((a) => {
        const app = AT(a);
        return (
          <article key={a} className="vm-item" data-testid={`${id}-item-${a}`}>
            <Incoming app={app} />
            <Draft app={app} id={id} st={story[a]} set={set} edit={story.edit} />
          </article>
        );
      })}
    </>
  );
}

/** Direction 3: the assistant reports into one conversation. */
function Assistant({id, story, set}: {id: string; story: Story; set: (fn: (s: Story) => Partial<Story>) => void}) {
  return (
    <>
      <p className="vm-source">Saa vastata itse: {ALLOWED.signal.join(', ')} (Signal), {ALLOWED.whatsapp.join(', ')} (WhatsApp) · muille kysyy</p>
      {!story.arrived ? <Before /> : (
        <>
          <div className="vm-agent">
            <p className="vm-agentsay"><b>{T.signal.incoming.from}</b> kysyi Signalissa: "{T.signal.incoming.text}"</p>
            <Draft app="signal" id={id} st={story.sg === 'waiting' ? 'pending' : story.sg} set={set} auto={story.sg === 'waiting' || story.sg === 'pending'} />
          </div>
          <div className="vm-agent">
            <p className="vm-agentsay"><b>{T.whatsapp.incoming.from}</b> kysyi WhatsAppissa remonttitarjouksesta. Hän ei ole sallituissa, joten en vastannut. Ehdotan tätä:</p>
            {story.wa === 'waiting' ? (
              <div className="vm-draft" data-testid={`${id}-ask-wa`}>
                <p className="vm-draft-text">{T.whatsapp.draft}</p>
                <div className="vm-draft-actions">
                  <Button size="row" variant="quiet" data-testid={`${id}-write-wa`} onPress={() => set(() => ({wa: 'discarded'}))}>Vastaan itse puhelimella</Button>
                  <Button size="row" variant="primary" data-testid={`${id}-send-wa-asst`} onPress={() => set(() => ({wa: 'sent'}))}>Lähetä</Button>
                </div>
              </div>
            ) : <Draft app="whatsapp" id={id} st={story.wa} set={set} />}
          </div>
        </>
      )}
    </>
  );
}

const winTitle = (dir: number, s: Story) => (dir === 0 ? (s.arrived ? T[AT(s.open)].incoming.from : 'Etusivu') : dir === 1 ? 'Viestit' : 'Viestiavustaja');

function DirectionView({dir, id, phone, startArrived = true, controls}: {dir: number; id: string; phone?: boolean; startArrived?: boolean; controls?: boolean}) {
  const [story, setStory] = useState<Story>(() => freshStory(startArrived));
  const set = (fn: (s: Story) => Partial<Story>) => setStory((p) => ({...p, ...fn(p)}));
  const Body = dir === 0 ? ChatConversation : dir === 1 ? Inbox : Assistant;
  return (
    <div className="vm-dirview">
      {controls ? (
        <div className="vm-simrow">
          <Sim data-testid={`${id}-arrive`} onClick={() => setStory(freshStory(true))}>{story.arrived ? 'Simuloi: viestit tulevat uudelleen' : 'Simuloi: Mikko (WhatsApp) ja Sami (Signal) kirjoittavat'}</Sim>
          {story.arrived && dir === 0 ? <span className="vm-hint">Railin Viestit-riveistä avaat toisen chatin.</span> : null}
        </div>
      ) : null}
      <Window dir={dir} phone={phone} id={id} story={story} set={set} title={winTitle(dir, story)}>
        <Body id={id} story={story} set={set} />
      </Window>
    </div>
  );
}

// ---------- (4) The agent asked to send ----------

function SendAsk({app, dir}: {app: AppId; dir: number}) {
  const t = T[app];
  const id = `s4-${t.short}`;
  const [who, setWho] = useState<'chosen' | 'other'>('chosen');
  const [st, setSt] = useState<'ask' | 'sent' | 'undone' | 'added'>('ask');
  const auto = dir === 2 && ALLOWED[app].includes(t.ask.to) && who === 'chosen';
  const name = who === 'chosen' ? t.ask.to : 'Pekka Salo';
  return (
    <div className="vm-sendask" data-testid={`${id}`}>
      <div className="vm-seg" role="group" aria-label="Vastaanottaja">
        <button type="button" aria-pressed={who === 'chosen'} data-testid={`${id}-chosen`} onClick={() => { setWho('chosen'); setSt('ask'); }}>Valittu keskustelu</button>
        <button type="button" aria-pressed={who === 'other'} data-testid={`${id}-other`} onClick={() => { setWho('other'); setSt('ask'); }}>Ei valituissa</button>
      </div>
      <div className="vm-win solo">
        <section className="vm-main">
          <header className="vm-top"><b>Arjen asiat</b><span className="ig-meta">koti</span></header>
          <div className="vm-scroll">
            <p className="vm-user">{who === 'chosen' ? t.ask.user : `Laita Pekka Salolle ${t.name}issa, että ${app === 'whatsapp' ? 'palautan porakoneen huomenna' : 'treenit siirtyi'}.`}</p>
            {who === 'other' && st !== 'added' ? (
              <div className="vm-agent">
                <p className="vm-agentsay">Pekka Salo ei ole {t.name}-keskusteluissa, joita saan käyttää, joten en lähettänyt mitään.</p>
                <Callout tone="info" title={`Lisätäänkö Pekka Salo valittuihin ${t.name}-keskusteluihin?`} action={<Button size="row" variant="secondary" data-testid={`${id}-add`} onPress={() => setSt('added')}>Lisää ja näytä luonnos</Button>}>
                  Agentti saa silloin myös lukea Pekan uudet viestit. Voit poistaa hänet Asetukset › Tiedot agenteille -sivulla.
                </Callout>
              </div>
            ) : (
              <div className="vm-agent">
                <p className="vm-agentsay">{auto ? `${name} on sallituissa, joten lähetän viestin itse klo ${DELAY_UNTIL}.` : who === 'other' ? 'Lisäsin Pekan valittuihin. Lähtee, kun hyväksyt.' : t.ask.agent}</p>
                {st === 'sent' ? (
                  <div className="vm-out"><p className="vm-bubble out">{t.ask.text}</p><p className="vm-meta"><Icon name="check" />Lähetetty {name.split(' ')[0]}lle klo 14.13 · {t.name} otti viestin vastaan.</p></div>
                ) : st === 'undone' ? <p className="vm-meta"><Icon name="cross" />Peruttu. Mitään ei lähtenyt.</p> : (
                  <div className={`vm-draft${auto ? ' auto' : ''}`}>
                    <p className="vm-draft-h"><Mark app={app} small /><span><b>{name}</b> · {LEAVES(app)}</span></p>
                    <p className="vm-draft-text">{t.ask.text}</p>
                    <div className="vm-draft-actions">
                      {auto ? <Button size="row" variant="secondary" data-testid={`${id}-undo`} onPress={() => setSt('undone')}>Peru</Button>
                        : <Button size="row" variant="quiet" onPress={() => setSt('undone')}>Älä lähetä</Button>}
                      <Button size="row" variant="primary" data-testid={`${id}-send`} onPress={() => setSt('sent')}>{auto ? 'Lähetä nyt' : 'Lähetä'}</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

// ---------- (5) Status, errors and disconnecting ----------

function StatusCard({app}: {app: AppId}) {
  const t = T[app];
  const id = `s5-${t.short}`;
  const [state, setState] = useState<string>('ok');
  const [confirm, setConfirm] = useState(false);
  const [gone, setGone] = useState(false);
  const err = t.errors.find((e) => e.id === state);
  const bad = err && (err.id === 'expired' || err.id === 'conflict' || err.id === 'old');
  const pill = state === 'ok' ? 'Yhdistetty' : state === 'relinked' ? 'Yhdistetty' : err!.pill;
  return (
    <div className="vm-status" data-testid={id}>
      <div className="vm-seg wrap" role="group" aria-label="Tilanne">
        {[['ok', 'Yhdistetty'], ...t.errors.map((e) => [e.id, e.label])].map(([k, label]) => (
          <button type="button" key={k} aria-pressed={state === k} data-testid={`${id}-state-${k}`} onClick={() => { setState(k); setGone(false); setConfirm(false); }}>{label}</button>
        ))}
      </div>
      {gone ? (
        <Surface pad="card" className="vm-gone" data-testid={`${id}-gone`}>
          <p className="ig-result ok" role="status"><Icon name="check" /><span>{t.name} irrotettu. Agentti ei enää lue eikä lähetä viestejä.</span></p>
          {app === 'signal' ? <p className="ig-p">Muista poistaa "Habitat" puhelimen kohdasta {t.linkPath}.</p> : null}
          <Button size="row" variant="secondary" onPress={() => { setGone(false); setState('ok'); }}>Yhdistä uudelleen</Button>
        </Surface>
      ) : (
        <Surface as="article" pad="none" className="ig-card">
          <div className="ig-acc">
            <Mark app={app} />
            <div><span className="ig-rn">{t.name}</span><span className="ig-meta">{t.phone} · {app === 'whatsapp' ? 'valitut: Mikko, Liisa' : 'erillinen numero agentille'}</span></div>
            <span className={`vm-pill ${bad ? 'bad' : err && err.id !== 'unknown' && err.id !== 'phone' ? 'warn' : err?.id === 'phone' && app === 'whatsapp' ? 'warn' : 'ok'}`} data-testid={`${id}-pill`}>
              <Icon name={bad ? 'warning' : err?.id === 'phone' && app === 'whatsapp' ? 'clock' : 'check'} />{pill}
            </span>
            {err?.action && err.id !== 'unknown' ? <Button size="row" variant="primary" data-testid={`${id}-relink`} onPress={() => { setState('relinked'); toast('QR-koodi avautuu samaan dialogiin kuin kohdassa 1; valinnat säilyvät.'); }}>{err.action}</Button> : null}
            <Button size="row" variant="quiet" data-testid={`${id}-disconnect`} onPress={() => setConfirm(true)}>Irrota</Button>
          </div>
          {state === 'ok' || state === 'relinked' ? (
            <p className="vm-cardline"><Icon name="check" />{state === 'relinked' ? 'Linkitetty uudelleen klo 14.15. Viestit, jotka tulivat katkon aikana, eivät tule agentille jälkikäteen.' : 'Viimeisin viesti klo 14.11. Agentti lukee ja ehdottaa vastauksia.'}</p>
          ) : (
            <div className="vm-cardnotice">
              <Callout tone={bad ? 'danger' : 'warning'} title={err!.title} data-testid={`${id}-notice`}
                action={err!.id === 'unknown' ? <Button size="row" variant="secondary" onPress={() => toast('Lähetetään uudelleen vasta, kun hyväksyt tämän.')}>{err!.action}</Button> : undefined}>
                {err!.body}
              </Callout>
            </div>
          )}
          {confirm ? (
            <div className="vm-confirm" role="group" aria-label={`Irrotetaanko ${t.name}?`}>
              <p><strong>Irrotetaanko {t.name}?</strong></p>
              <p className="ig-p">{t.disconnect}</p>
              <div className="ig-row">
                <Button size="row" variant="secondary" onPress={() => setConfirm(false)}>Peruuta</Button>
                <Button size="row" variant="danger" data-testid={`${id}-disconnect-confirm`} onPress={() => { setConfirm(false); setGone(true); }}>Irrota</Button>
              </div>
            </div>
          ) : null}
        </Surface>
      )}
      <p className="vm-railnote"><b>Railissa:</b> {state === 'ok' || state === 'relinked' || gone ? 'ei mitään ylimääräistä.' : bad ? `Viestit-otsikon vieressä varoitusmerkki ja sana "${t.name} ei yhteydessä"; avaa tämän kortin.` : 'ei merkkiä; tila näkyy vain tässä kortissa ja keskustelun lähderivillä.'}</p>
    </div>
  );
}

// ---------- The page ----------

const Phone = ({children, label}: {children: ReactNode; label: string}) => (
  <figure className="vm-phone"><div className="vm-phone-screen">{children}</div><figcaption>{label}</figcaption></figure>
);

function Section({n, h, lead, children}: {n: number; h: string; lead: string; children: ReactNode}) {
  return (
    <section className="vm-section" aria-labelledby={`sec-${n}`}>
      <h2 id={`sec-${n}`}><span>{n}</span>{h}</h2>
      <p className="vm-lead">{lead}</p>
      {children}
    </section>
  );
}

const Pair = ({render}: {render: (app: AppId) => ReactNode}) => (
  <div className="vm-pair-cols">{APPS.map((a) => <div key={a} className="vm-col"><p className="vm-colh"><Mark app={a} small />{T[a].name}</p>{render(a)}</div>)}</div>
);

function Page({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [note, setNote] = useState('');
  toast = setNote;
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 4000); return () => clearTimeout(t); }, [note]);
  return (
    <div className="vm-review" data-direction={direction + 1}>
      <header className="vm-bar">
        <strong>{title}</strong>
        <label>Teema <select value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="vm-state">Simuloitu: ei verkkoa, ei oikeita tilejä. Ihmiset, numerot ja viestit keksittyjä. {DAY} klo {NOW}, {HOST}.</span>
        <ol className="vm-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="vm-recommend">{RECOMMEND}</p>
      </header>

      <Section n={1} h="Yhdistäminen" lead="Asetukset › Tiedot agenteille saa Viestisovellukset-otsikon. Dialogi on IPRallyn mittainen: yksi lause siitä, mitä agentti saa, yksi riskirivi ja QR-koodi. Puhelimella omaa näyttöä ei voi skannata, joten WhatsApp linkitetään puhelinnumerolla ja Signal ohjaa toiselle laitteelle.">
        <Pair render={(a) => <ConnectFlow app={a} />} />
        <div className="vm-phones two">
          {APPS.map((a) => <Phone key={a} label={`${T[a].name} puhelimella`}><ConnectFlow app={a} phone /></Phone>)}
        </div>
      </Section>

      <Section n={2} h="Mitä agentti lukee ja mihin se vastaa" lead="Valinta tehdään heti linkityksen jälkeen samassa dialogissa ja muutetaan kortin Muuta-painikkeella. Oletus on suppein: WhatsAppissa vain viestit itsellesi, Signalissa erillinen numero. Ryhmät eivät ole ensimmäisessä versiossa.">
        <Pair render={(a) => <ReadStandalone app={a} />} />
      </Section>

      <Section n={3} h="Viesti saapuu" lead="Mikko kirjoittaa WhatsAppissa ja Sami Signalissa. Kolme suuntaa vierekkäin: missä viesti näkyy ja kuinka paljon agentti tekee ilman sinua. Alla valitsimen suunta isona; sitä voi kokeilla.">
        <div className="vm-compare" data-testid="s3-compare">
          {NAMES.map((n, d) => (
            <div key={d} className={`vm-cmp${d === direction ? ' picked' : ''}`}>
              <p className="vm-cmph">{n}{d === direction ? <span>valittu</span> : null}</p>
              <p className="vm-cmpline">{LINES[d].split(': ').slice(1).join(': ')}</p>
              <DirectionView dir={d} id={`s3-d${d + 1}`} />
            </div>
          ))}
        </div>
        <h3 className="vm-h3">Puhelimessa</h3>
        <div className="vm-phones three">
          {NAMES.map((n, d) => <Phone key={d} label={n}><DirectionView dir={d} id={`s3-p${d + 1}`} phone /></Phone>)}
        </div>
        <h3 className="vm-h3">{NAMES[direction]} työpöydällä</h3>
        <div className="vm-full" key={direction}><DirectionView dir={direction} id="full" startArrived={false} controls /></div>
      </Section>

      <Section n={4} h="Agenttia pyydetään lähettämään viesti" lead={`Tavallisessa Habitat-keskustelussa pyydät agenttia viestimään jollekulle. Agentti voi lähettää vain keskusteluihin, jotka olet valinnut; muuten se kysyy lisäämistä. Kortti noudattaa valitsimen suuntaa (${NAMES[direction]}).`}>
        <Pair render={(a) => <SendAsk key={`${a}-${direction}`} app={a} dir={direction} />} />
      </Section>

      <Section n={5} h="Tila, virheet ja irrottaminen" lead="Kortti kertoo tilan sanalla ja merkillä. Katkos, jota ei voi korjata Habitatista (linkki päättyi, toinen istunto, liian vanha signal-cli), pysäyttää lukemisen ja lähettämisen; epävarmaa lähetystä ei toisteta itsestään.">
        <Pair render={(a) => <StatusCard app={a} />} />
      </Section>
      {note ? <p className="vm-toast" role="status">{note}</p> : null}
    </div>
  );
}

function ReadStandalone({app}: {app: AppId}) {
  const [mode, setMode] = useState<ReadMode>(app === 'whatsapp' ? 'chosen' : 'self');
  const [chosen, setChosen] = useState<string[]>([T[app].chats[0].id, T[app].chats[1].id]);
  return (
    <Surface pad="card" className="vm-readcard">
      <div className="ig-dh"><Mark app={app} small /><h2>{T[app].name}: mitä agentti lukee</h2></div>
      <ReadChoice app={app} px={`s2-${T[app].short}`} mode={mode} setMode={setMode} chosen={chosen} setChosen={setChosen} />
      <p className="vm-cardline"><Icon name="eye" />Kortissa: {modeSummary(app, mode, chosen)}</p>
    </Surface>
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
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
