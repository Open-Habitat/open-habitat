import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Rewind.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFloatingAction, ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ContextRing} from '../../../../web/src/components/ContextRing';
import {GitStatusChip} from '../../../../web/src/components/GitStatus';
import {HeaderActivity} from '../../../../web/src/components/HeaderLayout';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import {type AgentNavModel, AppShell, NowSections, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Menu} from '../../../../web/src/components/Overlays';
import {PhoneHeaderFacts, usePhoneHeaderReadout} from '../../../../web/src/components/PhoneHeaderFacts';
import {Button, Checkbox} from '../../../../web/src/components/Primitives';
import {kindMark} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {statusText} from '../../../../web/src/text/status';
import {
  A1, A2, A2B, A3, BRANCH_TITLE, CONTEXT, COPY_TITLE, DECIDES, DIRECTIONS, DRAFT_TITLE, FULL, GIT, MODEL, MODEL_2, ORIG_TITLE,
  RECOMMEND, SAYS, STEPS, type Step, T, U1, U2, U2B, U3, WORKSPACE,
} from './text';
import './round.css';

export const title = 'Jatka toisin · kierros 1';
export const check = {
  ready: '.cb-review[data-frames-ready]',
  clicks: [
    ['[data-testid="cb-step-muokkaa"]', '[data-testid="cb-step-suhde"]', '[data-testid="cb-step-tiedostot"]', '[data-testid="cb-step-kopiona"]'],
    ['[data-testid="cb-step-muokkaa"]', '[data-testid="cb-step-alkuperainen"]', '[data-testid="cb-step-tiedostot"]', '[data-testid="cb-step-kopio"]'],
    ['[data-testid="cb-step-muokkaa"]', '[data-testid="cb-step-suhde"]', '[data-testid="cb-step-alkuperainen"]', '[data-testid="cb-step-kopio"]'],
    ['[data-testid="cb-step-muokkaa"]', '[data-testid="cb-step-uusi"]', '[data-testid="cb-step-suhde"]', '[data-testid="cb-step-kopiona"]'],
  ],
};

// proto-conversation-branch, round 1. A person wants to try another way
// without losing the current conversation (Pi's /fork and /clone). The axis:
// where the new way starts and where the two conversations' relation lives.
//   1 · Viestistä      "Jatka erikseen…" beside Palaa tähän on my own message;
//                      "Kopioi keskustelu" in the header ⋯; relation on the
//                      reading row and under the original message.
//   2 · Palaa tähän    the rewind sheet asks first: here, or as a new one;
//                      relation as history rows in rewind's language.
//   3 · Haarapuu       an on-bubble "Kokeile toisin", inline edit, a branch
//                      mark and a small tree in the header.
//   4 · Versiot        one "Uusi versio…" that picks the point from a list;
//                      versions nested under the original in the rail and a
//                      version switch in the header.
// Each frame is the production shell (rail, header classes, timeline,
// composer) at a real width in a same-document srcdoc frame. A frame asks the
// review page to move to the next step when the person acts in it. All
// content is invented.

setPersonalLanguage('fi');
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const SOURCES = {
  commands: async () => ({answered_by: 'running' as const, commands: []}),
  files: async () => ({files: [], matched: 0, truncated: false}),
  workspaceName: WORKSPACE,
} as never;
const SPEECH = {onOpenSettings: noop, deps: {mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error('no stream in a view'); }, now: () => Date.now(), setInterval: (run: () => void, ms: number) => window.setInterval(run, ms), clearInterval: (id: number) => window.clearInterval(id)}} as never;
const REAL_NOW = Date.now();

type Dir = 1 | 2 | 3 | 4;
type Sc = '1280' | '390';
type Conv = 'orig' | 'branch' | 'copy' | 'draft';
type Cfg = {theme: 'light' | 'dark'; dir: Dir; step: Step; sc: Sc};
const FRAME: Cfg | null = window.name.startsWith('cb:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {'1280': {w: 1280, h: 760}, '390': {w: 390, h: 800}};

/** Ask the review page to move to a step (the person acted in the frame). */
const go = (step: Step) => parent.postMessage({cb: 'step', step}, '*');

/** Which conversation is open in a step. */
function openConv(dir: Dir, step: Step): Conv {
  if (step === 'muokkaa') return dir === 1 ? 'draft' : 'orig';
  if (step === 'uusi' || step === 'suhde') return 'branch';
  if (step === 'kopiona') return 'copy';
  return 'orig';
}
const branchExists = (step: Step) => step !== 'kohta' && step !== 'muokkaa';
const TITLES: Record<Conv, string> = {orig: ORIG_TITLE, branch: BRANCH_TITLE, copy: COPY_TITLE, draft: DRAFT_TITLE};
const VERSION_NAME: Record<Conv, string> = {orig: 'versio 1', branch: 'versio 2', copy: 'versio 3', draft: 'versio 2'};

// ---------- Small pieces ----------

function Rel({children, onPress, testId}: {children: ReactNode; onPress?: () => void; testId?: string}) {
  return (
    <button type="button" className="cb-rel" data-testid={testId} onClick={onPress}>
      {children}
    </button>
  );
}

/** A quiet history row: a note from the host between messages. */
function Note({children, tone = 'quiet', testId}: {children: ReactNode; tone?: 'quiet' | 'warn' | 'branch'; testId?: string}) {
  return (
    <div className="cb-note" data-tone={tone} data-testid={testId}>
      {tone === 'warn' ? <Icon name="warning" /> : null}
      <span className="cb-note-body">{children}</span>
    </div>
  );
}

/** Direction 3's branch line across the history. */
function Seam({children, testId}: {children: ReactNode; testId?: string}) {
  return (
    <div className="cb-seam" data-testid={testId}>
      <span className="cb-seam-mark" aria-hidden="true">⑂</span>
      <span>{children}</span>
    </div>
  );
}

/** Direction 2's row in rewind's language ("Aiempi jatko"). */
function RewindLikeRow({label, count, body, testId}: {label: string; count: string; body: ReactNode; testId?: string}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="cb-rrow" aria-label={label} data-testid={testId}>
      <p className="cb-rrow-line">
        <Icon name="branch" />
        <strong>{label}</strong>
        <span className="cb-quiet">{count}</span>
        <button type="button" className="cb-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Piilota' : 'Näytä'}</button>
      </p>
      {open ? <div className="cb-rrow-body">{body}</div> : null}
    </section>
  );
}

// ---------- The header (production Lukema classes) ----------

function Tree({conv, step, onClose}: {conv: Conv; step: Step; onClose: () => void}) {
  const copy = step === 'kopiona';
  const files = step === 'tiedostot';
  const row = (c: Conv, label: string, sub: string, depth: number, extra?: ReactNode) => (
    <li data-depth={depth} data-current={conv === c || undefined}>
      <button type="button" className="cb-tree-row" onClick={() => { onClose(); go(c === 'orig' ? 'alkuperainen' : c === 'copy' ? 'kopiona' : 'suhde'); }}>
        <span className="cb-tree-title">{label}{conv === c ? <em> · auki</em> : null}</span>
        <span className="cb-tree-sub">{sub}</span>
        {extra}
      </button>
    </li>
  );
  return (
    <div className="cb-pop cb-tree" role="dialog" aria-label="Keskustelun haarat" data-testid="branch-tree">
      <p className="cb-pop-head">Haarat · sama työtila <code>{WORKSPACE}</code></p>
      <ol>
        {row('orig', ORIG_TITLE, '4 viestiä · viimeksi 10.19', 0)}
        {row('branch', BRANCH_TITLE, 'haarautui ennen viestiäsi 10.16 · "Tiivistä raportti yhdelle dialle…"', 1, files ? <span className="cb-tree-files">muutti <code>raportti.md</code> klo 10.27</span> : null)}
        {copy ? row('copy', COPY_TITLE, 'kopio viimeisestä vastauksesta 10.19', 1) : null}
      </ol>
      {step === 'kopio' ? (
        <button type="button" className="cb-tree-copy" data-testid="tree-copy" onClick={() => go('kopiona')}>
          <Icon name="copy" /> Kopioi tästä · uusi keskustelu samalla historialla
        </button>
      ) : null}
      <p className="cb-pop-foot">Tiedostot ovat yhteiset kaikille haaroille.</p>
    </div>
  );
}

function Head({dir, conv, step, phone}: {dir: Dir; conv: Conv; step: Step; phone: boolean}) {
  const topline = useRef<HTMLDivElement>(null);
  const readout = usePhoneHeaderReadout(topline);
  const [gitOpen, setGitOpen] = useState(false);
  const [tree, setTree] = useState(dir === 3 && (step === 'suhde' || step === 'kopio' || step === 'tiedostot'));
  const title = dir === 4 && conv !== 'draft' ? ORIG_TITLE : TITLES[conv];
  const exists = branchExists(step);
  const versions = conv === 'copy' || step === 'kopiona' ? 3 : exists ? 2 : 1;
  const items = [
    ...(dir === 1 ? [{id: 'copy', label: T.copy, description: T.copyDesc, run: () => go('kopiona')}] : []),
    ...(dir === 2 ? [{id: 'copy', label: `${T.copy}…`, description: T.copyDesc, run: () => go('kopio')}] : []),
    ...(dir === 3 ? [{id: 'copy', label: T.copy, description: 'Uusi haara viimeisestä vastauksesta', run: () => go('kopiona')}] : []),
    ...(dir === 4 ? [{id: 'version', label: T.newVersion, description: T.newVersionDesc, run: () => go('kopio')}] : []),
    {id: 'rename', label: 'Nimeä uudelleen', run: noop},
    {id: 'recap', label: 'Tilannekatsaus', run: noop},
    {id: 'archive', label: 'Arkistoi', run: noop},
  ];
  const relation =
    dir === 1 && conv === 'branch' ? (
      <Rel testId="relation" onPress={() => go('alkuperainen')}>↳ Jatkoa: {ORIG_TITLE}</Rel>
    ) : dir === 1 && conv === 'draft' ? (
      <span className="cb-rel cb-rel-draft">↳ Luonnos · jatkuu keskustelusta {ORIG_TITLE}</span>
    ) : dir === 1 && conv === 'copy' ? (
      <Rel testId="relation" onPress={() => go('alkuperainen')}>⧉ Kopio: {ORIG_TITLE}</Rel>
    ) : null;
  return (
    <header className="ah-agent-header cb-head" data-activity="neutral" data-mark={kindMark('neutral', false)} data-dir={dir}>
      <div className="ah-agent-topline" ref={topline}>
        <div className="ah-title-row" data-testid="conversation-title">
          <h1 data-testid="workspace-title" title={title}>
            <button type="button" className="ah-title-rename">{title}</button>
          </h1>
          {phone ? (
            <PhoneHeaderFacts row={topline} readout={readout} workspace={WORKSPACE} onWorkspace={noop} showModel onDetails={noop} activity={<span>Odottaa sinua</span>} />
          ) : null}
        </div>
        <HeaderActivity label="Odottaa sinua" mark={kindMark('neutral', false)} kind="neutral" />
        {dir === 3 && exists ? (
          <span className="cb-tree-wrap">
            <button type="button" className="cb-branch-chip" data-testid="branch-chip" aria-expanded={tree} aria-label={`Haarat: ${versions}`} onClick={() => setTree(!tree)}>
              <span aria-hidden="true">⑂</span> {versions}
            </button>
            {tree ? <Tree conv={conv} step={step} onClose={() => setTree(false)} /> : null}
          </span>
        ) : null}
        {dir === 4 && exists ? (
          <span className="cb-ver" role="group" aria-label="Versiot">
            {Array.from({length: versions}, (_, i) => i + 1).map((n) => {
              const c: Conv = n === 1 ? 'orig' : n === 2 ? 'branch' : 'copy';
              return (
                <button key={n} type="button" aria-pressed={conv === c} onClick={() => go(c === 'orig' ? 'alkuperainen' : c === 'branch' ? 'suhde' : 'kopiona')}>
                  {phone ? n : `versio ${n}`}
                </button>
              );
            })}
          </span>
        ) : null}
        <Menu
          label="Keskustelun toiminnot"
          trigger={<Icon name="more" />}
          triggerPresentation="icon"
          triggerClassName="ah-header-more"
          triggerTestId="conversation-menu"
          popoverClassName="ah-header-menu"
          placement="bottom end"
          heading={<p className="ah-header-full-title">{title}</p>}
          items={items}
          onAction={(id) => items.find((i) => i.id === id)?.run()}
        />
        <div className="ah-head-read">
          <a className="ah-header-workspace" data-testid="conversation-workspace" href="#workspace" onClick={(e) => e.preventDefault()}>{WORKSPACE}</a>
          <GitStatusChip facts={GIT} open={gitOpen} onOpenChange={setGitOpen}>
            <p className="cb-git-layer">{GIT.branch} · 2 muuttunutta tiedostoa</p>
          </GitStatusChip>
          <ContextRing usage={CONTEXT} open={false} onToggle={noop} />
          <ModelChip compact model={conv === 'copy' && step === 'kopiona' ? MODEL : MODEL} thinking="medium" />
          {phone ? null : relation}
        </div>
      </div>
      {phone && relation ? <div className="cb-rel-line">{relation}</div> : null}
    </header>
  );
}

// ---------- The history ----------

type Item = {id: string; kind: string; content: ReactNode};
const user = (id: string, text: string, time: string, actions?: ReactNode, extra?: ReactNode): Item => ({
  id,
  kind: 'user',
  content: extra ? (
    <div className="cb-user-wrap">
      <UserMessage sourceText={text} onCopy={noop} time={time} actions={actions}><Markdown text={text} /></UserMessage>
      {extra}
    </div>
  ) : (
    <UserMessage sourceText={text} onCopy={noop} time={time} actions={actions}><Markdown text={text} /></UserMessage>
  ),
});
const agent = (id: string, text: string, time: string): Item => ({
  id,
  kind: 'assistant',
  content: <AssistantMessage streamState="complete" time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>,
});
const note = (id: string, node: ReactNode): Item => ({id, kind: 'notice', content: node});

/** The own message's ⋯: production Menu, one item now, two in direction 1. */
function MessageMenu({dir, testId, open}: {dir: Dir; testId: string; open: boolean}) {
  const items = [
    {id: 'rewind', label: T.rewind, description: T.rewindDesc},
    ...(dir === 1 ? [{id: 'branch', label: T.branch, description: T.branchDesc}] : []),
  ];
  useEffect(() => {
    if (open) window.setTimeout(() => document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.click(), 60);
  }, [open, testId]);
  return (
    <Menu
      label="Viestin toiminnot"
      trigger={<Icon name="more" />}
      triggerPresentation="icon"
      triggerClassName="ah-rewind-more"
      triggerTestId={testId}
      placement="bottom end"
      items={items}
      onAction={(id) => (id === 'branch' || dir === 2 ? go('muokkaa') : undefined)}
    />
  );
}

/** Direction 3: the bubble's own button, and its in-place editor. */
function TryOther({shown}: {shown: boolean}) {
  return (
    <button type="button" className="cb-try" data-shown={shown || undefined} data-testid="try-other" onClick={() => go('muokkaa')}>
      <span aria-hidden="true">⑂</span> {T.tryOther}
    </button>
  );
}

function InlineEdit() {
  const [text, setText] = useState(U2B);
  return (
    <div className="cb-inline" data-testid="inline-edit">
      <textarea aria-label="Muokkaa viestiä" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      <p className="cb-inline-note">Alkuperäinen keskustelu jää ennalleen. Muokattu viesti aloittaa uuden keskustelun tästä kohdasta; tiedostot ovat yhteiset.</p>
      <div className="cb-inline-actions">
        <Button label="Peru" variant="quiet" size="row" onPress={() => go('kohta')} />
        <Button data-testid="inline-send" label="Jatka erikseen" variant="primary" size="row" onPress={() => go('uusi')} />
      </div>
    </div>
  );
}

function items(dir: Dir, conv: Conv, step: Step): Item[] {
  const exists = branchExists(step);
  const menuOpen = step === 'kohta' && dir !== 3 && dir !== 4;
  const u2Actions = dir === 3 ? <TryOther shown={step === 'kohta'} /> : <MessageMenu dir={dir} testId="message-menu-u2" open={menuOpen && conv === 'orig'} />;
  const head = [user('u1', U1, '10.10', dir === 3 ? <TryOther shown={false} /> : <MessageMenu dir={dir} testId="message-menu-u1" open={false} />), agent('a1', A1, '10.12')];
  if (conv === 'draft') {
    return [...head, note('n-draft', <Note tone="branch" testId="draft-note">Uusi keskustelu jatkuu tästä. Viestisi klo 10.16 on kentässä muokattavana; <em>{ORIG_TITLE}</em> jää ennalleen.</Note>)];
  }
  if (conv === 'branch') {
    const marker =
      dir === 1 ? note('n-b', <Note tone="branch" testId="fork-note">↳ Jatkuu erikseen keskustelusta <Rel onPress={() => go('alkuperainen')}>{ORIG_TITLE}</Rel>, ennen viestiäsi klo 10.16. {T.sharedFiles}</Note>)
      : dir === 2 ? note('n-b', <RewindLikeRow testId="fork-row" label="Jatkettu toisesta keskustelusta" count={`ennen viestiäsi klo 10.16 · ${ORIG_TITLE}`} body={<><p>Tämä keskustelu alkoi keskustelun <Rel onPress={() => go('alkuperainen')}>{ORIG_TITLE}</Rel> kohdasta ennen viestiäsi klo 10.16. Agentti ei näe sen myöhempiä viestejä.</p><p className="cb-quiet">Tiedostoja ei palautettu: työtila on sama kuin alkuperäisellä, myös <code>raportti.md</code> laajennettuna.</p></>} />)
      : dir === 3 ? note('n-b', <Seam testId="fork-seam">Tämä haara alkaa tästä · alkuperäinen jatkui viestillä "Tee raportista pidempi…"</Seam>)
      : note('n-b', <Note tone="branch" testId="fork-note">Versio 2 alkaa tästä. Versio 1 jatkui viestillä "Tee raportista pidempi…". <Rel onPress={() => go('alkuperainen')}>Avaa versio 1</Rel></Note>);
    return [...head, marker, user('u2b', U2B, '10.24', dir === 3 ? <TryOther shown={false} /> : <MessageMenu dir={dir} testId="message-menu-u2b" open={false} />), agent('a2b', A2B, '10.27')];
  }
  // The original (and the copy, which repeats its history).
  const forkMark = exists && conv === 'orig'
    ? dir === 1 ? null
      : dir === 2 ? note('m', <RewindLikeRow testId="branch-row" label="Jatkettu erikseen" count="1 viestisi ja 1 vastaus" body={<><p><strong>{BRANCH_TITLE}</strong>: "{U2B}"</p><Button label="Avaa jatko" variant="secondary" size="row" onPress={() => go('suhde')} /></>} />)
      : dir === 3 ? note('m', <Seam testId="branch-seam">1 haara tästä: <Rel onPress={() => go('suhde')}>{BRANCH_TITLE}</Rel></Seam>)
      : note('m', <Note tone="branch" testId="branch-note">Versio 2 jatkuu tästä toisin. <Rel onPress={() => go('suhde')}>Avaa versio 2</Rel></Note>)
    : null;
  const under = exists && conv === 'orig' && dir === 1 ? <p className="cb-under" data-testid="branch-under">↳ Jatkettu erikseen: <Rel onPress={() => go('suhde')}>{BRANCH_TITLE}</Rel> · 10.24</p> : null;
  const editing = step === 'muokkaa' && dir === 3;
  const u2: Item = editing
    ? {id: 'u2', kind: 'user', content: <div className="cb-inline-wrap"><InlineEdit /></div>}
    : user('u2', U2, '10.16', u2Actions, under);
  const list: Item[] = [...head, ...(forkMark ? [forkMark] : []), u2, agent('a2', A2, '10.19')];
  if (conv === 'copy') {
    list.push(note('n-copy',
      dir === 1 ? <Note tone="branch" testId="copy-note">⧉ Kopio keskustelusta <Rel onPress={() => go('alkuperainen')}>{ORIG_TITLE}</Rel> klo 10.40. Uudet viestit menevät vain tähän kopioon. {T.sharedFiles}</Note>
      : dir === 2 ? <RewindLikeRow testId="copy-row" label="Kopioitu keskustelusta" count={`${ORIG_TITLE} · 10.40`} body={<p>Historia on sama kuin alkuperäisessä tähän asti. Tiedostot ovat yhteiset.</p>} />
      : dir === 3 ? <Seam testId="copy-seam">Kopio alkaa tästä · alkuperäinen jatkuu omana haaranaan</Seam>
      : <Note tone="branch" testId="copy-note">Versio 3 alkaa tästä, versio 1:n viimeisestä vastauksesta.</Note>));
  }
  if (step === 'tiedostot' && conv === 'orig') {
    list.push(user('u3', U3, '10.34', dir === 3 ? <TryOther shown={false} /> : <MessageMenu dir={dir} testId="message-menu-u3" open={false} />));
    list.push(note('n-files', <Note tone="warn" testId="files-note"><code>raportti.md</code> muuttui keskustelussa <Rel onPress={() => go('suhde')}>{BRANCH_TITLE}</Rel> klo 10.27, kun tämä keskustelu oli viimeksi nähnyt sen klo 10.19. Agentti lukee tiedoston sellaisena kuin se on nyt.</Note>));
    list.push(agent('a3', A3, '10.35'));
  }
  return list;
}

// ---------- Sheets and dialogs over the composer ----------

/** Direction 2: the production rewind sheet with a first choice. */
function RewindChoice({mode: start}: {mode: 'here' | 'new'}) {
  const [mode, setMode] = useState(start);
  const [conversation, setConversation] = useState(true);
  const [files, setFiles] = useState(mode === 'here');
  const [restore, setRestore] = useState(false);
  const [text, setText] = useState(U2B);
  return (
    <ConversationFloatingAction>
      <section className="ah-rewind-sheet cb-sheet" role="dialog" aria-label="Palaa tähän" data-testid="rewind-sheet">
        <header className="ah-rewind-head">
          <h2>Ennen viestiäsi klo 10.16</h2>
          <Button label="Sulje" ariaLabel="Sulje" icon="cross" variant="quiet" size="row" onPress={() => go('kohta')} />
        </header>
        <div className="cb-seg" role="radiogroup" aria-label="Missä jatketaan">
          <button type="button" role="radio" aria-checked={mode === 'here'} data-testid="mode-here" onClick={() => { setMode('here'); setFiles(true); }}>
            <strong>Tässä keskustelussa</strong><span>Palaa tähän; myöhemmät viestit sivuun</span>
          </button>
          <button type="button" role="radio" aria-checked={mode === 'new'} data-testid="mode-new" onClick={() => setMode('new')}>
            <strong>Uutena keskusteluna</strong><span>Tämä jää ennalleen</span>
          </button>
        </div>
        {mode === 'here' ? (
          <div className="ah-rewind-toggles">
            <Checkbox label="Keskustelu" hint="1 viestisi ja 1 vastaus sivuun" checked={conversation} onChange={setConversation} />
            <Checkbox label="Tiedostot" hint="1 tiedosto palautuu" checked={files} onChange={setFiles} />
          </div>
        ) : (
          <div className="cb-sheet-new">
            <label className="cb-field">
              <span>Viestisi uudessa keskustelussa</span>
              <textarea data-testid="sheet-message" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <div className="ah-rewind-toggles">
            <Checkbox
              label="Palauta myös tiedostot tähän kohtaan"
              hint="raportti.md palaa lyhyeksi myös alkuperäisessä, koska työtila on yhteinen"
              checked={restore}
              onChange={setRestore}
            />
            </div>
            <p className="ah-rewind-meta">{restore ? 'Palautus muuttaa samaa työtilaa, jota alkuperäinen keskustelu käyttää. Nykyinen sisältö tallennetaan ensin.' : `${T.sharedNow} Agentille kerrotaan tästä.`}</p>
          </div>
        )}
        <div className="ah-rewind-foot">
          <div className="ah-rewind-notes" />
          <div className="ah-rewind-actions">
            <Button label="Peru" variant="quiet" size="row" onPress={() => go('kohta')} />
            <Button data-testid="sheet-go" label={mode === 'new' ? 'Aloita uusi keskustelu' : files ? 'Palaa ja palauta' : 'Palaa tähän'} variant="primary" size="row" onPress={() => go(mode === 'new' ? 'uusi' : 'kohta')} />
          </div>
        </div>
      </section>
    </ConversationFloatingAction>
  );
}

/** Direction 2: rewinding files in the original once a sibling exists. */
function RewindSibling() {
  return (
    <ConversationFloatingAction>
      <section className="ah-rewind-sheet cb-sheet" role="dialog" aria-label="Palaa tähän" data-testid="rewind-sibling">
        <header className="ah-rewind-head">
          <h2>Ennen viestiäsi klo 10.34</h2>
          <Button label="Sulje" ariaLabel="Sulje" icon="cross" variant="quiet" size="row" onPress={() => go('alkuperainen')} />
        </header>
        <div className="cb-seg" role="radiogroup" aria-label="Missä jatketaan">
          <button type="button" role="radio" aria-checked="true"><strong>Tässä keskustelussa</strong><span>Palaa tähän; myöhemmät viestit sivuun</span></button>
          <button type="button" role="radio" aria-checked="false"><strong>Uutena keskusteluna</strong><span>Tämä jää ennalleen</span></button>
        </div>
        <div className="ah-rewind-toggles">
          <Checkbox label="Keskustelu" hint="1 viestisi ja 1 vastaus sivuun" checked onChange={noop} />
          <Checkbox label="Tiedostot" hint="1 tiedosto palautuu" checked onChange={noop} />
        </div>
        <p className="cb-sheet-warn" data-testid="sibling-warning">
          <Icon name="warning" /> <span><code>raportti.md</code> muuttui myös keskustelussa <strong>{BRANCH_TITLE}</strong> klo 10.27. Palautus korvaa senkin muutokset, koska työtila on yhteinen. Nykyinen sisältö tallennetaan ensin, jotta voit perua.</span>
        </p>
        <div className="ah-rewind-foot">
          <div className="ah-rewind-notes" />
          <div className="ah-rewind-actions">
            <Button label="Peru" variant="quiet" size="row" onPress={() => go('alkuperainen')} />
            <Button label="Palaa ja palauta" variant="primary" size="row" onPress={() => go('alkuperainen')} />
          </div>
        </div>
      </section>
    </ConversationFloatingAction>
  );
}

/** Direction 2: the copy's small sheet. */
function CopySheet() {
  return (
    <ConversationFloatingAction>
      <section className="ah-rewind-sheet cb-sheet" role="dialog" aria-label="Kopioi keskustelu" data-testid="copy-sheet">
        <header className="ah-rewind-head">
          <h2>Kopioi keskustelu</h2>
          <Button label="Sulje" ariaLabel="Sulje" icon="cross" variant="quiet" size="row" onPress={() => go('alkuperainen')} />
        </header>
        <p className="ah-rewind-meta">Uusi keskustelu saa koko historian (4 viestiä). Siitä eteenpäin kumpikin jatkuu omanaan. {T.sharedFiles}</p>
        <div className="ah-rewind-foot">
          <div className="ah-rewind-notes" />
          <div className="ah-rewind-actions">
            <Button label="Peru" variant="quiet" size="row" onPress={() => go('alkuperainen')} />
            <Button data-testid="copy-go" label="Kopioi" variant="primary" size="row" onPress={() => go('kopiona')} />
          </div>
        </div>
      </section>
    </ConversationFloatingAction>
  );
}

/** Direction 4: one dialog picks the point (latest = copy), then the text. */
function VersionDialog({stage, copy}: {stage: 'point' | 'edit'; copy: boolean}) {
  const [pick, setPick] = useState(copy ? 'latest' : 'u2');
  const [text, setText] = useState(U2B);
  const points = [
    {id: 'latest', title: 'Viimeisin vastaus · kopio', sub: '10.19 · koko historia mukaan'},
    {id: 'u2', title: 'Ennen viestiäsi 10.16', sub: U2},
    {id: 'u1', title: 'Ennen viestiäsi 10.10', sub: U1.replace(/`/g, '')},
  ];
  return (
    <ConversationFloatingAction>
      <section className="ah-rewind-sheet cb-sheet" role="dialog" aria-label="Uusi versio" data-testid="version-dialog">
        <header className="ah-rewind-head">
          <h2>{stage === 'point' ? 'Uusi versio · mistä kohdasta?' : `Uusi versio · ennen viestiäsi 10.16`}</h2>
          <Button label="Sulje" ariaLabel="Sulje" icon="cross" variant="quiet" size="row" onPress={() => go(copy ? 'alkuperainen' : 'kohta')} />
        </header>
        {stage === 'point' ? (
          <ul className="cb-points" role="radiogroup" aria-label="Kohta">
            {points.map((p) => (
              <li key={p.id}>
                <button type="button" role="radio" aria-checked={pick === p.id} data-testid={`point-${p.id}`} onClick={() => setPick(p.id)}>
                  <strong>{p.title}</strong>
                  <span>{p.sub}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cb-sheet-new">
            <label className="cb-field">
              <span>Viesti, jolla versio 2 alkaa</span>
              <textarea data-testid="version-message" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
          </div>
        )}
        <p className="ah-rewind-meta">Versio on oma keskustelunsa, ja versio 1 jää ennalleen. {T.sharedFiles}</p>
        <div className="ah-rewind-foot">
          <div className="ah-rewind-notes" />
          <div className="ah-rewind-actions">
            <Button label="Peru" variant="quiet" size="row" onPress={() => go(copy ? 'alkuperainen' : 'kohta')} />
            {stage === 'point' ? (
              <Button data-testid="version-next" label={pick === 'latest' ? 'Kopioi versioksi 3' : 'Seuraava'} variant="primary" size="row" onPress={() => go(pick === 'latest' ? 'kopiona' : 'muokkaa')} />
            ) : (
              <Button data-testid="version-send" label="Lähetä versiona 2" variant="primary" size="row" onPress={() => go('uusi')} />
            )}
          </div>
        </div>
      </section>
    </ConversationFloatingAction>
  );
}

function Overlay({dir, step}: {dir: Dir; step: Step}) {
  if (dir === 2 && step === 'muokkaa') return <RewindChoice mode="new" />;
  if (dir === 2 && step === 'tiedostot') return <RewindSibling />;
  if (dir === 2 && step === 'kopio') return <CopySheet />;
  if (dir === 4 && step === 'kohta') return <VersionDialog stage="point" copy={false} />;
  if (dir === 4 && step === 'muokkaa') return <VersionDialog stage="edit" copy={false} />;
  if (dir === 4 && step === 'kopio') return <VersionDialog stage="point" copy />;
  return null;
}

// ---------- The rail ----------

function Rail({dir, conv, step}: {dir: Dir; conv: Conv; step: Step}) {
  const status = useText(statusText);
  const exists = branchExists(step);
  const filesFlag = step === 'tiedostot' && dir === 4;
  const rows: {id: string; title: string; ws: string; detail: string; age: number}[] = [];
  const branchDetail = dir === 1 ? `↳ ${ORIG_TITLE}` : dir === 2 ? `jatko · ${WORKSPACE}` : dir === 3 ? `⑂ haara · ${WORKSPACE}` : `${VERSION_NAME.branch} · ${WORKSPACE}`;
  if (step === 'kopiona') rows.push({id: 'copy', title: dir === 4 ? `${ORIG_TITLE} · versio 3` : COPY_TITLE, ws: WORKSPACE, detail: dir === 1 ? `⧉ ${ORIG_TITLE}` : dir === 2 ? `kopio · ${WORKSPACE}` : dir === 3 ? `⑂ kopio · ${WORKSPACE}` : `versio 3 · ${WORKSPACE}`, age: 1});
  if (exists && dir !== 4) rows.push({id: 'branch', title: BRANCH_TITLE, ws: WORKSPACE, detail: branchDetail, age: 3});
  if (dir === 1 && conv === 'draft') rows.push({id: 'draft', title: 'Uusi keskustelu', ws: WORKSPACE, detail: `luonnos · ↳ ${ORIG_TITLE}`, age: 0});
  rows.push({id: 'orig', title: dir === 4 && exists ? `${ORIG_TITLE} · versio 1` : ORIG_TITLE, ws: WORKSPACE, detail: dir === 3 && exists ? `⑂ 1 haara · ${WORKSPACE}` : `${WORKSPACE}${filesFlag ? ' · versiot muuttivat samaa tiedostoa' : ''}`, age: 9});
  if (exists && dir === 4) {
    rows.push({id: 'branch', title: `${BRANCH_TITLE} · versio 2`, ws: WORKSPACE, detail: `versio 2 · ${WORKSPACE}`, age: 3});
    if (step === 'kopiona') {
      const c = rows.shift()!;
      rows.push(c);
    }
  }
  rows.push({id: 'k8', title: 'Avoimet palautteet luokiteltuina', ws: WORKSPACE, detail: WORKSPACE, age: 40});
  rows.push({id: 'k9', title: 'Budjetin kuukausiraportti', ws: 'talous', detail: 'talous', age: 90});
  const models: AgentNavModel[] = rows.map((r) => ({
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: r.ws,
    changedAt: REAL_NOW - r.age * 60_000,
    selected: r.id === conv,
    detail: r.detail,
    controlLabel: '',
    activityLabel: 'Odottaa sinua',
    activity: 'waiting' as const,
    depth: dir === 4 && (r.id === 'branch' || r.id === 'copy') ? 1 : 0,
  }));
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary={String(models.length)}
      listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{name: 'Aino Testaaja', email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}
      now={<NowSections yours={[]} running={models} />}
    />
  );
}

// ---------- One frame ----------

function FrameApp({cfg}: {cfg: Cfg}) {
  const phone = cfg.sc === '390';
  const conv = openConv(cfg.dir, cfg.step);
  const beforeField =
    cfg.dir === 1 && conv === 'draft' ? (
      <div className="cb-field-note" data-testid="draft-field-note">
        <span><strong>Jatka erikseen</strong> · {ORIG_TITLE} jää ennalleen. Tiedostot ovat yhteiset.</span>
        <button type="button" className="cb-link" onClick={() => go('kohta')}>Peru</button>
      </div>
    ) : conv === 'copy' && cfg.dir === 1 ? (
      <div className="cb-field-note" data-testid="copy-field-note"><span>Kopio on valmis. Vaihda malli kentän mallivalitsimesta tai jatka toiseen suuntaan.</span></div>
    ) : undefined;
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (phone && cfg.step === 'suhde') document.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click();
      if (cfg.dir !== 4 && cfg.dir !== 2 && cfg.step === 'kopio' && cfg.dir === 1) document.querySelector<HTMLElement>('[data-testid="conversation-menu"]')?.click();
      if (cfg.step === 'tiedostot' || cfg.step === 'kopiona' || cfg.step === 'alkuperainen') {
        const s = document.querySelector('.ah-conversation-stream, [data-testid="conversation-stream"]');
        if (s) s.scrollTop = s.scrollHeight;
      }
      parent.postMessage({cb: 'ready', name: window.name}, '*');
    }, 140);
    return () => window.clearTimeout(t);
  }, [cfg, phone]);
  return (
    <MemoryRouter initialEntries={[`/c/${conv}`]}>
      <StatusBellProvider items={[]}>
        <div className="cb-frame" data-dir={cfg.dir} data-step={cfg.step} data-sc={cfg.sc}>
          <AppShell
            mobileTitle={TITLES[conv]}
            rail={<Rail dir={cfg.dir} conv={conv} step={cfg.step} />}
            main={
              <ConversationFrame>
                <Head dir={cfg.dir} conv={conv} step={cfg.step} phone={phone} />
                <ConversationStream>
                  <ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={items(cfg.dir, conv, cfg.step)} />
                </ConversationStream>
                <Composer
                  value={conv === 'draft' ? U2B : ''}
                  onChange={noop}
                  activity="idle"
                  selectedWorkingMode="steer"
                  onModeChange={noop}
                  onSendNow={() => go('uusi')}
                  onSteer={noop}
                  onFollowUp={noop}
                  onInterrupt={noop}
                  sources={SOURCES}
                  csrf="proto"
                  speech={SPEECH}
                  beforeField={beforeField}
                  modelPicker={<ModelChip compact model={conv === 'copy' && cfg.dir === 1 ? MODEL_2 : MODEL} thinking="medium" />}
                />
                <Overlay dir={cfg.dir} step={cfg.step} />
              </ConversationFrame>
            }
          />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = '';
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
  }
  return SRC.replace('__THEME__', theme);
}

function Frame({cfg, label}: {cfg: Cfg; label: string}) {
  const size = SIZE[cfg.sc];
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const name = `cb:${JSON.stringify(cfg)}`;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  return (
    <figure className="cb-figure" data-sc={cfg.sc}>
      <figcaption>{label}</figcaption>
      <div className="cb-box" ref={box} style={{height: size.h * scale, maxWidth: size.w}}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{transform: `scale(${scale})`}} /> : null}
      </div>
    </figure>
  );
}

const STEP_IDS = STEPS.map((s) => s.id) as Step[];

function ReviewApp({v}: {v: number}) {
  const params = new URLSearchParams(location.search);
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [step, setStep] = useState<Step>(() => (STEP_IDS.includes(params.get('step') as Step) ? (params.get('step') as Step) : 'kohta'));
  const [ready, setReady] = useState<Set<string>>(new Set());
  const dir = (v + 1) as Dir;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.cb === 'ready') setReady((s) => new Set(s).add(String(e.data.name)));
      if (e.data?.cb === 'step' && STEP_IDS.includes(e.data.step)) {
        setReady(new Set());
        setStep(e.data.step);
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  const choose = (s: Step) => {
    setReady(new Set());
    setStep(s);
  };
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    q.set('step', step);
    location.search = q.toString();
  };
  const index = STEP_IDS.indexOf(step);
  return (
    <div className="cb-review" data-direction={v} data-frames-ready={ready.size >= 2 || undefined}>
      <header className="cb-bar">
        <strong className="cb-title">{T.title}</strong>
        <p className="cb-decides" data-testid="decides"><strong>{FULL[v]}.</strong> {DECIDES[v]}</p>
        <div className="cb-controls">
          <span className="cb-group" role="group" aria-label={T.step}>
            <span className="cb-seg-steps">
              {STEPS.map((s, i) => (
                <button key={s.id} type="button" data-testid={`cb-step-${s.id}`} aria-pressed={s.id === step} onClick={() => choose(s.id)}>
                  {i + 1} {s.label}
                </button>
              ))}
            </span>
          </span>
          <label>
            {T.theme}{' '}
            <select data-testid="cb-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="cb-says" data-testid="says"><strong>{index + 1} · {STEPS[index].label}.</strong> {SAYS[step][v]}</p>
        <p className="cb-recommend" data-testid="recommend">{RECOMMEND}</p>
      </header>
      <main className="cb-page" key={`${dir}-${step}-${theme}`}>
        <Frame cfg={{theme, dir, step, sc: '1280'}} label={T.desktop} />
        <Frame cfg={{theme, dir, step, sc: '390'}} label={T.phone} />
      </main>
    </div>
  );
}

// Host stand-in: only what the production shell asks for.
const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'Habitat', administrator: false, version: '0.0.0-proto'});
  return new Response('', {status: 404});
};

const root = createRoot(document.getElementById('root')!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = 'fi';
  root.render(<FrameApp cfg={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === '' ? null : view));
    },
  };
  const variants = DIRECTIONS.map((_, v) => () => <ReviewApp key={v} v={v} />);
  const picker = document.createElement('nav');
  picker.className = 'proto-picker';
  picker.setAttribute('aria-label', 'Prototype variants');
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(DIRECTIONS.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
  DIRECTIONS.forEach((n, i) => {
    const button = document.createElement('button');
    button.className = 'proto-picker-item';
    button.textContent = n;
    if (i === startAt) {
      button.setAttribute('data-active', '');
      button.setAttribute('aria-current', 'true');
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function('stage', 'variants', pickerSource)(stageSink, variants);
}
