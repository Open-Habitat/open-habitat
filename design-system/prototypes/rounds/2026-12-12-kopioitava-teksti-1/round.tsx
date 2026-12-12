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
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {OfferActions, OfferCard} from '../../../../web/src/components/OfferCard';
import {OutputBox} from '../../../../web/src/components/OutputBox';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {CASES, CLI, CONTENT, DECIDES, DIRECTIONS, FULL, ONE_TAP, RECOMMEND, T, TITLE, type Case} from './text';
import './round.css';

export const title = 'Kopioitava teksti agentilta · kierros 1';
export const check = {
  ready: '.cp-review[data-frames-ready]',
  clicks: [
    ['[data-testid="cp-case-long"]', '[data-testid="cp-state-reopened"]'],
    ['[data-testid="cp-case-long"]', '[data-testid="cp-case-secret"]'],
    ['[data-testid="cp-case-long"]', '[data-testid="cp-case-secret"]'],
    ['[data-testid="cp-case-secret"]', '[data-testid="cp-state-reopened"]'],
  ],
};

// proto-copy-to-clipboard, round 1. The person has to paste agent-written text
// somewhere else (a command, a manifest, a snippet with a secret). The axis:
// where the text lives while it waits to be copied.
//   1 · Kopiokortti          a card made by `agent copy offer`; text kept in the conversation.
//   2 · Jokainen lohko       text is part of the reply; every block and code chip copies.
//   3 · Tarjouksen toiminto  text is a file offer; the offer card gets a Copy contents icon.
//   4 · Ohimenevä kopio      text lives in host memory only; a secret is filled in at the press.
// Every frame is the production conversation column (message, output box, offer
// card) in a same-document srcdoc frame at a real width. The clipboard is not
// available in a sandboxed view, so a press shows its outcome without writing.
// All content is invented.

setPersonalLanguage('fi');
const noop = () => {};

type Sc = 'desktop' | 'phone';
type Dir = 1 | 2 | 3 | 4;
type Cfg = {theme: 'light' | 'dark'; dir: Dir; sc: Sc; cs: Case; reopened: boolean};
const FRAME: Cfg | null = window.name.startsWith('cp:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {desktop: {w: 760, h: 560}, phone: {w: 390, h: 680}};

// ---------- Shared pieces ----------

function useCopied() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);
  return [copied, () => {
    try { void navigator.clipboard?.writeText('').catch(noop); } catch { /* sandboxed view */ }
    setCopied(true);
  }] as const;
}

function CopyButton({label = T.copy, icon = false, primary = false, testid = 'cp-copy'}: {label?: string; icon?: boolean; primary?: boolean; testid?: string}) {
  const [copied, copy] = useCopied();
  const said = copied ? T.copied : label;
  return (
    <ControlButton
      size="row"
      variant={icon ? 'quiet' : primary ? 'primary' : 'secondary'}
      data-testid={testid}
      data-copied={copied || undefined}
      aria-label={icon ? said : undefined}
      title={icon ? said : undefined}
      onPress={copy}
      className={icon ? 'ah-offer-ib' : undefined}
    >
      <Icon name={copied ? 'check' : 'copy'} />
      {icon ? null : ` ${said}`}
    </ControlButton>
  );
}

/** Text with `{{name}}` shown as a placeholder chip (or masked dots). */
function Filled({text, mask = false}: {text: string; mask?: boolean}) {
  const parts = text.split(/(\{\{[a-z]+\}\})/);
  return (
    <>
      {parts.map((p, i) =>
        /^\{\{/.test(p) ? <span key={i} className={mask ? 'cp-mask' : 'cp-chip'}>{mask ? '••••••••••••' : p.slice(2, -2).replace(/^/, '‹').concat('›')}</span> : p,
      )}
    </>
  );
}

function PreviewText({text, mask, expandable}: {text: string; mask?: boolean; expandable: boolean}) {
  const lines = text.split('\n');
  const [all, setAll] = useState(false);
  const shown = expandable && !all ? lines.slice(0, 6) : lines;
  return (
    <div className="cp-preview-wrap">
      <pre className="cp-preview" data-testid="cp-preview" tabIndex={0}>
        <code><Filled text={shown.join('\n')} mask={mask} />{shown.length < lines.length ? '\n…' : ''}</code>
      </pre>
      {expandable && lines.length > 6 ? (
        <ControlButton size="inline" variant="quiet" data-testid="cp-expand" aria-expanded={all} onPress={() => setAll(!all)}>
          {all ? T.fewer : T.showAll(lines.length)}
        </ControlButton>
      ) : null}
    </div>
  );
}

const now = (h: string) => `10.${h}`;

// ---------- Directions ----------

function Card({kind, cs, reopened}: {kind: 1 | 4; cs: Case; reopened: boolean}) {
  const c = CONTENT[cs];
  const n = c.text.split('\n').length;
  const secret = cs === 'secret';
  if (kind === 4 && reopened) {
    return (
      <aside className="ah-pi-extension ah-agent-notice cp-card" data-testid="cp-card" data-state="expired">
        <header className="ah-agent-notice-header">
          <span className="ah-agent-notice-label"><Icon name="lock" /> {c.title}</span>
        </header>
        <p className="cp-meta" data-testid="cp-expired">{T.expired}</p>
      </aside>
    );
  }
  return (
    <aside className="ah-pi-extension ah-agent-notice cp-card" data-testid="cp-card" data-kind={kind}>
      <header className="ah-agent-notice-header">
        <span className="ah-agent-notice-label">
          {kind === 4 ? <><Icon name="lock" /> {T.ephemeralLabel}</> : T.cardLabel}
          {' · '}<time>10.12. 10:02</time>
        </span>
        <CopyButton primary testid="cp-copy" />
      </header>
      <strong className="cp-title">{c.title}</strong>
      <PreviewText text={c.text} mask={kind === 4 && secret} expandable={cs === 'long'} />
      <p className="cp-meta">
        {c.lang === 'json' ? 'JSON · ' : ''}{T.lines(n)}
        {' · '}
        {kind === 4
          ? secret ? T.secretNote : T.ephemeralNote
          : secret ? T.placeholderNote : T.saved}
      </p>
      {kind === 4 ? (
        <div className="cp-row">
          <ControlButton size="inline" variant="quiet" data-testid="cp-discard">{T.discard}</ControlButton>
          {secret ? <span className="cp-meta">{T.ephemeralNote}</span> : null}
        </div>
      ) : null}
    </aside>
  );
}

function InlineChip({text}: {text: string}) {
  const [copied, copy] = useCopied();
  return (
    <button type="button" className="cp-inline" data-testid="cp-inline" data-copied={copied || undefined} onClick={copy} title={copied ? T.copied : T.copy}>
      <code>{text}</code><Icon name={copied ? 'check' : 'copy'} />
    </button>
  );
}

function Reply({cs}: {cs: Case}) {
  const c = CONTENT[cs];
  return (
    <>
      <Markdown text={c.intro} />
      <figure className="ah-markdown-code">
        <OutputBox text={c.text.replace('{{token}}', '<API_KEY>')} language={c.lang} copyLabel="Kopioi lohko" complete detect={false} />
      </figure>
      {cs === 'secret' ? <p className="cp-meta">{T.notInReply}</p> : null}
      {cs === 'short' ? <p>Pelkän kansion saat kopioitua tästä: <InlineChip text="~/src/raportti" /></p> : null}
      <Markdown text={c.outro} />
    </>
  );
}

function OfferScene({cs, panel}: {cs: Case; panel: boolean}) {
  const c = CONTENT[cs];
  const [open, setOpen] = useState(false);
  return (
    <div className="cp-offer">
      <OfferCard
        kind={c.lang === 'json' ? 'code' : 'text'}
        title={c.file}
        facts={T.offerFacts(cs)}
        open={open}
        onToggle={() => setOpen(!open)}
        aria-label={c.file}
        data-testid="cp-offer"
        actions={
          <OfferActions label={c.file} download={{href: '#', name: c.file, label: T.download}}>
            <CopyButton icon testid="cp-offer-copy" label={T.copyContents} />
          </OfferActions>
        }
      />
      {open || panel ? (
        <section className="cp-panel" aria-label={T.preview} data-testid="cp-panel">
          <header>
            <strong>{c.file}</strong>
            <CopyButton testid="cp-panel-copy" label={T.copyContents} />
          </header>
          <pre tabIndex={0}><code><Filled text={c.text} /></code></pre>
        </section>
      ) : null}
      {cs === 'secret' ? <p className="cp-meta">{T.notInReply}</p> : null}
    </div>
  );
}

function Thread({cfg}: {cfg: Cfg}) {
  const c = CONTENT[cfg.cs];
  const body =
    cfg.dir === 2 ? <Reply cs={cfg.cs} /> : (
      <>
        <Markdown text={c.intro} />
        {cfg.dir === 3 ? <OfferScene cs={cfg.cs} panel={cfg.cs === 'long' && cfg.sc === 'desktop'} /> : <Card kind={cfg.dir as 1 | 4} cs={cfg.cs} reopened={cfg.reopened} />}
        <Markdown text={c.outro} />
      </>
    );
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={[
        {id: 'q', kind: 'user' as const, content: <UserMessage sourceText={c.user} onCopy={noop} time={now('00')}><Markdown text={c.user} /></UserMessage>},
        {id: 'a', kind: 'assistant' as const, content: <AssistantMessage streamState="complete" time={now('02')} onCopy={noop}>{body}</AssistantMessage>},
      ]}
    />
  );
}

function FrameApp({cfg}: {cfg: Cfg}) {
  useEffect(() => {
    parent.postMessage({cp: 'ready', name: window.name}, '*');
  }, []);
  return (
    <MemoryRouter initialEntries={['/c/k1']}>
      <div className="cp-frame" data-dir={cfg.dir} data-sc={cfg.sc}>
        <ConversationFrame>
          <ConversationStream>
            <Thread cfg={cfg} />
          </ConversationStream>
        </ConversationFrame>
      </div>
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
  const [name] = useState(() => `cp:${JSON.stringify(cfg)}`);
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
    <figure className="cp-figure" data-sc={cfg.sc} data-testid={`fig-${cfg.sc}`}>
      <figcaption>{label}</figcaption>
      <div className="cp-box" ref={box} style={{height: size.h * scale, maxWidth: size.w}}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{transform: `scale(${scale})`}} /> : null}
      </div>
    </figure>
  );
}

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [cs, setCs] = useState<Case>('long');
  const [reopened, setReopened] = useState(false);
  const [ready, setReady] = useState<Set<string>>(new Set());
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.cp === 'ready') setReady((s) => new Set(s).add(String(e.data.name)));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  const dir = (v + 1) as Dir;
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    location.search = q.toString();
  };
  const pick = (f: () => void) => { f(); setReady(new Set()); };
  return (
    <div className="cp-review" data-direction={v} data-frames-ready={ready.size >= 2 || undefined}>
      <header className="cp-bar">
        <strong className="cp-h">{TITLE}</strong>
        <p className="cp-decides" data-testid="decides"><strong>{FULL[v]}.</strong> {DECIDES[v]}</p>
        <p className="cp-onetap" data-testid="one-tap">{ONE_TAP[v]}</p>
        <div className="cp-controls">
          <span className="cp-group" role="group" aria-label={T.cases}>
            {T.cases}{' '}
            <span className="cp-seg">
              {CASES.map((k) => (
                <button key={k.id} type="button" data-testid={`cp-case-${k.id}`} aria-pressed={cs === k.id} onClick={() => pick(() => setCs(k.id))}>{k.label}</button>
              ))}
            </span>
          </span>
          <span className="cp-group" role="group" aria-label={T.state}>
            {T.state}{' '}
            <span className="cp-seg">
              <button type="button" data-testid="cp-state-now" aria-pressed={!reopened} onClick={() => pick(() => setReopened(false))}>{T.now}</button>
              <button type="button" data-testid="cp-state-reopened" aria-pressed={reopened} onClick={() => pick(() => setReopened(true))}>{T.reopened}</button>
            </span>
          </span>
          <label>
            {T.theme}{' '}
            <select data-testid="cp-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <div className="cp-cli">
          <span>{T.cli}</span>
          <pre data-testid="cp-cli">{CLI[v]}</pre>
        </div>
        <p className="cp-recommend" data-testid="recommend">{RECOMMEND}</p>
      </header>
      <main className="cp-page" key={`${dir}-${theme}-${cs}-${reopened}`}>
        <Frame cfg={{theme, dir, sc: 'desktop', cs, reopened}} label={T.scenes.desktop} />
        <Frame cfg={{theme, dir, sc: 'phone', cs, reopened}} label={T.scenes.phone} />
      </main>
    </div>
  );
}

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
