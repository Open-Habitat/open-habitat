import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {AXIS, CASES, CONTENT, DIRECTIONS, LINE, RECOMMEND, T, TITLE, type Case, type Item} from './text';
import './round.css';

export const title = 'Kopioitava teksti keskustelussa · kopiointi';
export const check = {
  ready: '.kp-review[data-ready]',
  clicks: [
    ['[data-testid="kp-case-long"]', '[data-testid="kp-ws"]', '[data-testid="kp-copy"]', '[data-testid="kp-clip-denied"]', '[data-testid="kp-copy"]', '[data-testid="kp-case-secret"]'],
    ['[data-testid="kp-case-long"]', '[data-testid="kp-toggle"]', '[data-testid="kp-copy"]', '[data-testid="kp-clip-denied"]', '[data-testid="kp-case-secret"]', '[data-testid="kp-copy"]'],
    ['[data-testid="kp-case-long"]', '[data-testid="kp-copy"]', '[data-testid="kp-confirm"]', '[data-testid="kp-clip-denied"]', '[data-testid="kp-copy"]', '[data-testid="kp-confirm"]'],
  ],
};

// proto-copy-to-clipboard, kopiointi round. The agent hands the person text to
// paste elsewhere. The axis: how much of that text the conversation shows
// before the press.
//   1 · Auki      the whole text is a titled block; the copy icon sits on it.
//   2 · Kahva     one row (title, size, copy icon); the text opens on request.
//   3 · Tarkista  the start and a copy icon; a review dialog shows every space.
// Every copy button is the icon alone (check on success); its name is the
// aria-label and tooltip.
// A secret is never the copied text: the agent hands over a command that asks
// for it in the person's own terminal, so no direction stores or carries one.
// The clipboard is simulated: the Leikepöytä control decides whether a press
// succeeds or is refused, and no permission is asked. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};

type Dir = 1 | 2 | 3;
type Clip = 'ok' | 'denied';
type Cfg = {theme: 'light' | 'dark'; dir: Dir; cs: Case; clip: Clip};
const FRAME: Cfg | null = window.name.startsWith('kp:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const ClipCtx = createContext<Clip>('ok');

// ---------- Shared pieces ----------

type CopyState = 'idle' | 'copied' | 'failed';
/** Simulated clipboard write: the context decides the outcome. */
function useCopy() {
  const clip = useContext(ClipCtx);
  const [state, setState] = useState<CopyState>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const t = window.setTimeout(() => setState('idle'), 2400);
    return () => window.clearTimeout(t);
  }, [state]);
  return {state, copy: () => setState(clip === 'ok' ? 'copied' : 'failed'), reset: () => setState('idle')};
}

const count = (text: string) => ({lines: text.split('\n').length, chars: [...text].length});

/** Text with whitespace made visible; the marks are never part of a copy. */
function Marked({text}: {text: string}) {
  return (
    <>
      {text.split('\n').map((line, i, all) => {
        const trail = line.match(/[ \t]+$/)?.[0] ?? '';
        const body = line.slice(0, line.length - trail.length);
        const mark = (s: string, cls: string) =>
          [...s].map((ch, j) => (
            <span key={`${cls}${j}`} className={cls} data-ch={ch === '\t' ? '→' : '·'} aria-hidden="true">{ch}</span>
          ));
        const lead = body.match(/^[ \t]*/)?.[0] ?? '';
        const rest = body.slice(lead.length);
        return (
          <span key={i}>
            {mark(lead, 'kp-ws')}
            {rest.split(/( +)/).map((part, k) => (/^ +$/.test(part) ? mark(part, 'kp-ws') : part))}
            {mark(trail, 'kp-ws kp-trail')}
            <span className="kp-eol" aria-hidden="true">¶</span>
            {i < all.length - 1 ? '\n' : ''}
          </span>
        );
      })}
    </>
  );
}

function selectContents(el: Element | null) {
  if (!el) return;
  if (el instanceof HTMLTextAreaElement) {
    el.focus();
    el.select();
    el.setSelectionRange(0, el.value.length);
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** What the person does when the browser refuses: the text is selected. */
function Recovery({text, onRetry, withField = true}: {text: string; onRetry: () => void; withField?: boolean}) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (withField) selectContents(field.current);
  }, [withField]);
  const {lines} = count(text);
  return (
    <div className="kp-recovery" role="alert" data-testid="kp-recovery">
      <p className="kp-recovery-msg">
        <Icon name="warning" /> <strong>{T.denied}</strong> {COARSE ? T.manualTouch : T.manual(MAC)}
      </p>
      {withField ? (
        <textarea
          ref={field}
          className="kp-field"
          readOnly
          wrap="off"
          spellCheck={false}
          rows={Math.min(lines, 8)}
          value={text}
          aria-label={T.fromAgent}
          data-testid="kp-field"
          onFocus={(e) => e.currentTarget.select()}
        />
      ) : null}
      <div className="kp-row">
        <ControlButton size="inline" variant="secondary" data-testid="kp-retry" onPress={onRetry}>
          <Icon name="refresh" /> {T.retry}
        </ControlButton>
      </div>
    </div>
  );
}

function SecretBadge() {
  return (
    <span className="kp-badge" data-testid="kp-secret-badge">
      <Icon name="shield" /> {T.secretBadge}
    </span>
  );
}

function Confirm({item}: {item: Item}) {
  const {lines, chars} = count(item.text);
  return (
    <p className="kp-confirm" data-testid="kp-copied">
      <Icon name="check" /> {T.copiedFull(lines, chars)}
    </p>
  );
}

/** Icon alone: the name lives in aria-label and the hover/focus tooltip, and
 *  the card's own live region (or Kahva's meta line) speaks the outcome. */
function CopyButton({state, onPress, item, label = T.copy, primary = true}: {state: CopyState; onPress: () => void; item: Item; label?: string; primary?: boolean}) {
  const name = state === 'copied' ? T.copied : label;
  return (
    <ControlButton
      size="row"
      variant={primary ? 'primary' : 'secondary'}
      data-testid="kp-copy"
      data-state={state}
      aria-label={T.copyName(name, item.title)}
      tooltip={name}
      onPress={onPress}
    >
      <Icon name={state === 'copied' ? 'check' : 'copy'} />
    </ControlButton>
  );
}

// ---------- 1 · Auki ----------

function Open({item}: {item: Item}) {
  const {state, copy, reset} = useCopy();
  const [ws, setWs] = useState(false);
  const pre = useRef<HTMLPreElement>(null);
  const {lines, chars} = count(item.text);
  // Recovery here is the visible text itself: whitespace marks off, selected.
  useEffect(() => {
    if (state === 'failed') {
      setWs(false);
      requestAnimationFrame(() => {
        pre.current?.focus();
        selectContents(pre.current?.querySelector('code') ?? null);
      });
    }
  }, [state]);
  return (
    <section className="ah-pi-extension ah-agent-notice kp-card kp-open" data-testid="kp-card" data-state={state} aria-label={item.title}>
      <header className="kp-head">
        <span className="kp-label">
          <strong className="kp-title">{item.title}</strong>
          <span className="kp-meta">{item.kind} · {T.lines(lines)} · {T.chars(chars)}</span>
          {item.secret ? <SecretBadge /> : null}
        </span>
        <span className="kp-actions">
          {lines > 1 ? (
            <ControlButton size="row" variant="quiet" data-testid="kp-ws" aria-pressed={ws} onPress={() => setWs(!ws)} tooltip={T.whitespace} aria-label={T.whitespace}>
              <Icon name="eye" />
            </ControlButton>
          ) : null}
          <CopyButton state={state} onPress={copy} item={item} />
        </span>
      </header>
      <pre ref={pre} className="kp-text" tabIndex={0} data-ws={ws || undefined} data-failed={state === 'failed' || undefined} aria-label={item.title}>
        <code>{ws ? <Marked text={item.text} /> : item.text}</code>
      </pre>
      {item.secret ? <p className="kp-meta">{T.secretNote}</p> : null}
      <div aria-live="polite">{state === 'copied' ? <Confirm item={item} /> : null}</div>
      {state === 'failed' ? <Recovery text={item.text} withField={false} onRetry={() => { reset(); setTimeout(copy, 0); }} /> : null}
    </section>
  );
}

// ---------- 2 · Kahva ----------

function Handle({item}: {item: Item}) {
  const {state, copy, reset} = useCopy();
  const [open, setOpen] = useState(false);
  const {lines, chars} = count(item.text);
  const id = 'kp-handle-text';
  const shown = open && state !== 'failed';
  return (
    <section className="ah-pi-extension ah-agent-notice kp-card kp-handle" data-testid="kp-card" data-state={state} aria-label={item.title}>
      <div className="kp-handle-row">
        <span className="kp-handle-icon" aria-hidden="true"><Icon name={item.secret ? 'shield' : 'copy'} /></span>
        <span className="kp-label">
          <strong className="kp-title">{item.title}</strong>
          <span className="kp-meta" aria-live="polite" data-testid={state === 'copied' ? 'kp-copied' : undefined}>
            {state === 'copied'
              ? <span className="kp-ok"><Icon name="check" /> {T.copied} · {T.lines(lines)}, {T.chars(chars)}</span>
              : <>{item.kind} · {T.lines(lines)}{item.secret ? ` · ${T.secretBadge.toLowerCase()}` : ''}</>}
          </span>
        </span>
        <span className="kp-actions">
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="kp-toggle"
            aria-expanded={shown}
            aria-controls={id}
            onPress={() => { if (state === 'failed') reset(); setOpen(!shown); }}
          >
            {shown ? T.hide : T.show}
          </ControlButton>
          <CopyButton state={state} onPress={copy} item={item} />
        </span>
      </div>
      {shown ? (
        <pre id={id} className="kp-text kp-reveal" tabIndex={0} aria-label={item.title}>
          <code>{item.text}</code>
        </pre>
      ) : null}
      {item.secret && (shown || state === 'failed') ? <p className="kp-meta">{T.secretNote}</p> : null}
      {state === 'failed' ? <Recovery text={item.text} onRetry={() => { reset(); setTimeout(copy, 0); }} /> : null}
    </section>
  );
}

// ---------- 3 · Tarkista ----------

function Review({item}: {item: Item}) {
  const {state, copy, reset} = useCopy();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const {lines, chars} = count(item.text);
  const head = item.text.split('\n').slice(0, 3).join('\n');
  const trailing = item.text.split('\n').filter((l) => /[ \t]+$/.test(l)).length;
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The decision in the dialog is the confirm; Esc or × backs out.
      d.querySelector<HTMLElement>('[data-testid="kp-confirm"]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  // A successful copy closes the review; the card keeps the confirmation.
  useEffect(() => {
    if (state === 'copied' && open) {
      dialog.current?.close();
      setOpen(false);
      opener.current?.focus();
    }
  }, [state, open]);
  const start = () => { reset(); setOpen(true); };
  return (
    <section className="ah-pi-extension ah-agent-notice kp-card kp-review-card" data-testid="kp-card" data-state={state} aria-label={item.title}>
      <header className="kp-head">
        <span className="kp-label">
          <strong className="kp-title">{item.title}</strong>
          <span className="kp-meta">{item.kind} · {T.lines(lines)}</span>
          {item.secret ? <SecretBadge /> : null}
        </span>
        <span className="kp-actions" ref={(el) => { opener.current = el?.querySelector('button') ?? null; }}>
          <CopyButton state={state} onPress={start} item={item} label={T.copyEllipsis} primary={false} />
        </span>
      </header>
      <pre className="kp-text kp-peek" data-more={lines > 3 || undefined}>
        <code>{head}</code>
      </pre>
      {lines > 3 ? <p className="kp-meta">{T.firstLines(lines - 3)}</p> : null}
      <div aria-live="polite">{state === 'copied' ? <Confirm item={item} /> : null}</div>
      <dialog
        ref={dialog}
        className="kp-dialog"
        data-testid="kp-dialog"
        aria-labelledby="kp-dialog-title"
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      >
        <header className="kp-dialog-head">
          <div>
            <h2 id="kp-dialog-title">{T.reviewTitle}</h2>
            <p className="kp-meta">{item.title} · {item.kind} · {T.lines(lines)} · {T.chars(chars)}</p>
          </div>
          <ControlButton size="row" variant="quiet" aria-label={T.close} data-testid="kp-close" onPress={() => setOpen(false)}>×</ControlButton>
        </header>
        {state === 'failed' ? (
          <Recovery text={item.text} onRetry={() => { reset(); setTimeout(copy, 0); }} />
        ) : (
          <>
            <p className="kp-legend kp-meta" aria-hidden="true">{T.reviewLegend}</p>
            <pre className="kp-text kp-marked" tabIndex={0} aria-label={item.title}><code><Marked text={item.text} /></code></pre>
            {trailing ? <p className="kp-note"><Icon name="info" /> {T.reviewTrailing(trailing)}</p> : null}
            {item.secret ? <p className="kp-note kp-safe"><Icon name="shield" /> {T.reviewSecret} {T.secretNote}</p> : null}
            <footer className="kp-dialog-foot">
              <ControlButton size="row" variant="secondary" onPress={() => setOpen(false)}>{T.close}</ControlButton>
              <ControlButton size="row" variant="primary" data-testid="kp-confirm" aria-label={T.reviewConfirm} tooltip={T.reviewConfirm} onPress={copy}>
                <Icon name="copy" />
              </ControlButton>
            </footer>
          </>
        )}
      </dialog>
    </section>
  );
}

// ---------- Conversation ----------

function Thread({dir, cs}: {dir: Dir; cs: Case}) {
  const c = CONTENT[cs];
  const Piece = dir === 1 ? Open : dir === 2 ? Handle : Review;
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={[
        {id: 'q', kind: 'user' as const, content: <UserMessage sourceText={c.user} onCopy={noop} time="10.00"><Markdown text={c.user} /></UserMessage>},
        {
          id: 'a',
          kind: 'assistant' as const,
          content: (
            <AssistantMessage streamState="complete" time="10.02" onCopy={noop}>
              <Markdown text={c.intro} />
              <Piece key={`${dir}-${cs}`} item={c} />
              <Markdown text={c.outro} />
            </AssistantMessage>
          ),
        },
      ]}
    />
  );
}

function Scene({dir, cs, clip, phone = false}: {dir: Dir; cs: Case; clip: Clip; phone?: boolean}) {
  return (
    <ClipCtx.Provider value={clip}>
      <MemoryRouter initialEntries={['/c/k1']}>
        <div className="kp-scene" data-dir={dir} data-phone={phone || undefined} data-testid="kp-scene">
          <ConversationFrame>
            <ConversationStream>
              <Thread dir={dir} cs={cs} />
            </ConversationStream>
          </ConversationFrame>
        </div>
      </MemoryRouter>
    </ClipCtx.Provider>
  );
}

// ---------- Phone preview: the same page in a same-document srcdoc frame ----------

let SRC = '';
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
  }
  return SRC.replace('__THEME__', theme);
}

function Phone({cfg}: {cfg: Cfg}) {
  const [name] = useState(() => `kp:${JSON.stringify(cfg)}`);
  return (
    <figure className="kp-phone" aria-label={T.phone}>
      <figcaption>{T.phone}</figcaption>
      <iframe name={name} srcDoc={frameSource(cfg.theme)} title={T.phone} width={390} height={720} />
    </figure>
  );
}

// ---------- Review page ----------

function Seg<V extends string>({label, value, options, onChange, id}: {label: string; value: V; options: {id: V; label: string}[]; onChange: (v: V) => void; id: string}) {
  return (
    <span className="kp-group" role="group" aria-label={label}>
      {label}
      <span className="kp-seg">
        {options.map((o) => (
          <button key={o.id} type="button" data-testid={`kp-${id}-${o.id}`} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
        ))}
      </span>
    </span>
  );
}

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [cs, setCs] = useState<Case>('short');
  const [clip, setClip] = useState<Clip>('ok');
  const [wide, setWide] = useState(() => innerWidth >= 1100);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = () => setWide(innerWidth >= 1100);
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  const dir = (v + 1) as Dir;
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    location.search = q.toString();
  };
  return (
    <div className="kp-review" data-ready="">
      <header className="kp-bar">
        <strong className="kp-h">{TITLE}</strong>
        <p className="kp-axis">{AXIS}</p>
        <ol className="kp-lines">
          {LINE.map((l, i) => (
            <li key={i} data-current={i === v || undefined}><strong>{DIRECTIONS[i]}</strong> {l}</li>
          ))}
        </ol>
        <div className="kp-controls">
          <Seg id="case" label={T.cases} value={cs} options={CASES} onChange={setCs} />
          <Seg id="clip" label={T.clip} value={clip} options={[{id: 'ok', label: T.clipOk}, {id: 'denied', label: T.clipDenied}]} onChange={setClip} />
          <label>
            {T.theme}{' '}
            <select data-testid="kp-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="kp-recommend">{RECOMMEND}</p>
      </header>
      <main className="kp-page">
        <Scene dir={dir} cs={cs} clip={clip} />
        {wide ? <Phone key={`${dir}-${cs}-${clip}-${theme}`} cfg={{theme, dir, cs, clip}} /> : null}
      </main>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = 'fi';
  document.documentElement.classList.add('kp-in-frame');
  root.render(<Scene dir={FRAME.dir} cs={FRAME.cs} clip={FRAME.clip} phone />);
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
