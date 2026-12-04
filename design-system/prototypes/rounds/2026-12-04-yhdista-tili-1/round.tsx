import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Radio, RadioGroup} from 'react-aria-components';

export const title = 'Yhdistä tili · kierros 1';
export const check = {
  ready: '[data-testid="yt-dialog"]',
  clicks: [
    ['[data-testid="yt-trouble"] > summary', '[data-testid="yt-show-request"]', '[data-testid="yt-copy"]', '[data-testid="yt-primary"]', '[data-testid="yt-paste-connect"]'],
    ['[data-testid="yt-primary"]', '[data-testid="yt-notworking"]', '[data-testid="yt-cause-access"]', '[data-testid="yt-copy"]', '[data-testid="yt-back"]'],
    ['[data-testid="yt-primary"]', '[data-testid="yt-primary"]', '[data-testid="yt-notworking"]', '[data-testid="yt-copy"]', '[data-testid="yt-paste-connect"]'],
  ],
};

import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import type {Level as ProdLevel, LoginView, Provider} from '../../../../web/src/app/integrations';
import {Callout} from '../../../../web/src/components/Callout';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {ConnectDialog, type ConnectStage, ProviderMark} from '../../../../web/src/components/Integrations';
import {TextField} from '../../../../web/src/components/Primitives';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {type Cause, type LevelKey, type ProviderKey, type ProviderText, R, T} from './text';
import './round.css';

// Connect dialogs without the walls of text, round 1 (issue
// proto-connect-dialog-text-diet). IPRally is the main case; Microsoft 365
// (device code, four levels) and Trello (MCP, two levels, a Workspace) show
// the pattern holds. All three directions share one content model (text.ts)
// and differ on one axis: where the detail goes.
//   1 · Avattava  one screen; needs and troubleshooting behind two closed
//                   disclosures that open by themselves after a failure.
//   2 · Ongelmatila  no troubleshooting on the first screen at
//                   all; a separate "Jos yhdistäminen ei onnistu" state from
//                   a failure or the "Eikö onnistu?" link, one action per cause.
//   3 · Vaiheet     Valitse · Kirjaudu · Valmis with production's ig-steps;
//                   every instruction sits in the step that needs it.
// Production, unchanged: ControlButton, Icon, ProviderMark, TextField,
// Callout, the ig-* dialog styles, react-aria Radio with ig-levels, and the
// production ConnectDialog behind "Nykyinen dialogi" for comparison.
// Every address, code, application ID and Workspace is synthetic.

type Situation = 'intro' | 'wait' | 'failed' | 'done';
const SITUATIONS: Situation[] = ['intro', 'wait', 'failed', 'done'];
const PROVIDERS: ProviderKey[] = ['iprally', 'microsoft', 'trello'];
const NAMES = ['Avattava', 'Ongelmatila', 'Vaiheet'];

const params = new URLSearchParams(location.search);
const pick = <V extends string>(key: string, all: readonly V[], fallback: V): V => (all.includes(params.get(key) as V) ? (params.get(key) as V) : fallback);
// Survives the picker's re-mount, so switching direction keeps the case.
const store = {
  provider: pick<ProviderKey>('p', PROVIDERS, 'iprally'),
  situation: pick<Situation>('s', SITUATIONS, 'intro'),
};
setPersonalLanguage('fi');

let toast: (m: string) => void = () => {};

// ---------- Shared pieces: the same words in every direction ----------
const levelOf = (t: ProviderText, id?: LevelKey) => t.levels?.find((l) => l.id === id);
const requestText = (t: ProviderText, level?: LevelKey) => t.request.replaceAll('{taso}', levelOf(t, level)?.name ?? '');

/** What agents get: a sentence and a read-only pill, or the level choice. */
function Gets({t, level, setLevel}: {t: ProviderText; level?: LevelKey; setLevel: (l: LevelKey) => void}) {
  if (!t.levels)
    return (
      <div className="yt-gets" data-testid="yt-gets">
        <p className="ig-lead">{R.gets}</p>
        <p className="ig-p">{t.gets}</p>
        <p className="yt-pill" data-testid="yt-readonly"><Icon name="lock" />{t.readOnlyPill}</p>
      </div>
    );
  return (
    <div className="yt-gets" data-testid="yt-gets">
      <p className="ig-lead" id="yt-choose">{R.choose}</p>
      <RadioGroup className="ig-levels" aria-labelledby="yt-choose" value={level ?? null} onChange={(v) => setLevel(v as LevelKey)}>
        {t.levels.map((l) => (
          <Radio key={l.id} value={l.id} className="ig-level" data-testid={`yt-level-${l.id}`}>
            <span className="ig-level-dot" aria-hidden="true" />
            <span className="ig-level-body">
              <b className="ig-level-name">{l.name}</b>
              <span className="ig-meta">{l.line}</span>
            </span>
          </Radio>
        ))}
      </RadioGroup>
    </div>
  );
}

/** The one risk the chosen level carries; quiet for read-only, warning tone
 * only where agents can act in the person's name. */
function Risk({t, level}: {t: ProviderText; level?: LevelKey}) {
  const l = levelOf(t, level);
  const text = l ? l.risk : t.risk;
  const acts = l ? !l.readOnly && l.id !== 'drafts' : false;
  return (
    <p className={`yt-risk${acts ? ' acts' : ''}`} data-testid="yt-risk" data-acts={acts || undefined}>
      <Icon name="shield" /><span>{text}</span>
    </p>
  );
}

function Actions({primary, onPrimary, onCancel, testId = 'yt-primary', icon = true}: {primary: string; onPrimary: () => void; onCancel: () => void; testId?: string; icon?: boolean}) {
  return (
    <div className="ig-row">
      <Button data-testid="yt-cancel" size="page" variant="secondary" onPress={onCancel}>{R.cancel}</Button>
      <Button data-testid={testId} size="page" variant="primary" onPress={onPrimary}>{icon ? <Icon name="external" /> : null}{primary}</Button>
    </div>
  );
}

/** The administrator request: one button that copies it, and the text
 * itself behind Näytä pyyntö for whoever wants to read it first. The
 * technical lines live only in the copied text. */
function Request({t, level}: {t: ProviderText; level?: LevelKey}) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = requestText(t, level);
  const copy = () => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    toast(R.copied);
  };
  return (
    <div className="yt-request" data-testid="yt-request">
      <p className="ig-meta">{R.requestFor(t.admin)}</p>
      <div className="yt-request-row">
        <Button data-testid="yt-copy" size="row" variant="secondary" onPress={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? R.copiedShort : R.copyRequest}</Button>
        <button type="button" className="yt-link" data-testid="yt-show-request" aria-expanded={shown} onClick={() => setShown((s) => !s)}>{shown ? R.hideRequest : R.showRequest}</button>
      </div>
      {shown ? <pre className="yt-request-text" data-testid="yt-request-text">{text}</pre> : null}
    </div>
  );
}

/** One cause with its own way forward. */
function CauseBody({t, cause, level, onRetry}: {t: ProviderText; cause: Cause; level?: LevelKey; onRetry: () => void}) {
  return (
    <div className="yt-cause-body">
      <p className="ig-p">{cause.body}</p>
      {cause.action === 'request' ? <Request t={t} level={level} /> : (
        <div className="ig-row start">
          <Button data-testid={`yt-${cause.action}`} size="row" variant="secondary" onPress={onRetry}><Icon name="refresh" />{cause.action === 'newcode' ? R.newCode : R.retry}</Button>
        </div>
      )}
    </div>
  );
}

/** All causes at once: each as the person would describe it, then what to
 * do. Causes that need the administrator share one request below the list. */
function CauseList({t, level, onRetry, failed}: {t: ProviderText; level?: LevelKey; onRetry: () => void; failed?: boolean}) {
  const causes = failed ? t.causes.filter((c) => t.refusedCauses.includes(c.id)) : t.causes;
  const needsRequest = causes.some((c) => c.action === 'request');
  return (
    <div className="yt-causes-wrap">
      <ul className="yt-causes" data-testid="yt-causes">
        {causes.map((c) => (
          <li key={c.id} data-testid={`yt-causeitem-${c.id}`}>
            <b className="yt-saw">{c.saw}</b>
            <p className="ig-p">{c.body}</p>
            {c.action === 'request' ? null : (
              <div className="ig-row start">
                <Button data-testid={`yt-${c.action}`} size="row" variant="secondary" onPress={onRetry}><Icon name="refresh" />{c.action === 'newcode' ? R.newCode : R.retry}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {needsRequest ? <Request t={t} level={level} /> : null}
    </div>
  );
}

/** The sign-in in progress: the pasted redirect or the device code. */
function Wait({t, provider, onConnect, extra}: {t: ProviderText; provider: ProviderKey; onConnect: () => void; extra?: ReactNode}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  if (provider === 'microsoft')
    return (
      <div className="yt-wait" data-testid="yt-wait">
        <p className="ig-h">{t.waitTitle}</p>
        <div className="ig-code">
          <span className="ig-code-v" data-testid="yt-code" aria-hidden="true">K7QM-4XPD</span>
          <span className="ig-sr">Koodi K 7 Q M 4 X P D</span>
          <Button size="row" variant="secondary" presentation="icon" aria-label="Kopioi koodi" title="Kopioi koodi" onPress={() => toast('Koodi kopioitu.')}><Icon name="copy" /></Button>
        </div>
        <div className="ig-row start">
          <Button data-testid="yt-open" size="page" variant="primary" onPress={() => toast('Microsoftin sivu avautuisi uuteen välilehteen.')}><Icon name="external" />{R.open('microsoft.com/devicelogin')}</Button>
        </div>
        <p className="ig-wait" role="status"><span className="ig-spin" aria-hidden="true" /><span>{R.waitingCode} {R.expires} <b>{R.minutes}</b>.</span></p>
        <p className="ig-fine">{t.waitBody}</p>
        {extra}
        <div className="ig-row">
          <Button data-testid="yt-cancel" size="page" variant="secondary" onPress={() => toast('Peruutettu. Mitään ei yhdistetty.')}>{R.cancel}</Button>
          <Button data-testid="yt-paste-connect" size="page" variant="quiet" onPress={onConnect}>{R.simulateApprove}</Button>
        </div>
      </div>
    );
  return (
    <form className="yt-wait ig-flow-form" data-testid="yt-wait" onSubmit={(e) => { e.preventDefault(); onConnect(); }}>
      <p className="ig-h">{t.waitTitle}</p>
      <p className="ig-p">{t.waitBody}</p>
      <div className="ig-row start">
        <Button data-testid="yt-open" size="row" variant="secondary" onPress={() => toast(`${t.name} avautuisi uuteen välilehteen.`)}><Icon name="external" />{R.open(t.name)}</Button>
      </div>
      <p className="yt-dead" data-testid="yt-dead"><Icon name="info" /><span>{t.deadPage}</span></p>
      <TextField data-testid="yt-paste" label={R.pasteLabel} value={value} onChange={(v) => { setValue(v); setError(''); }} error={error || undefined} mono />
      {extra}
      <div className="ig-row">
        <Button data-testid="yt-cancel" size="page" variant="secondary" onPress={() => toast('Peruutettu. Mitään ei yhdistetty.')}>{R.cancel}</Button>
        <Button data-testid="yt-paste-connect" size="page" variant="primary" type="submit">{R.connect}</Button>
      </div>
    </form>
  );
}

function Refused({t}: {t: ProviderText}) {
  return (
    <Callout tone="warning" data-testid="yt-refused" title={t.refusedLead}>
      <p>{t.refusedBody}</p>
    </Callout>
  );
}

function Done({t, onClose}: {t: ProviderText; onClose: () => void}) {
  return (
    <div className="yt-done" data-testid="yt-done">
      <p className="ig-result ok" role="status"><Icon name="check" /><span><b>{t.doneLead}</b></span></p>
      <p className="ig-p">{t.doneBody}</p>
      {t.granted ? (
        <ul className="yt-granted">
          {t.granted.map(([name, yes]) => <li key={name} data-granted={yes || undefined}>{yes ? <Icon name="check" /> : <span aria-hidden="true">–</span>}<span>{name}</span><span className="ig-meta">{yes ? 'myönnetty' : 'ei pyydetty'}</span></li>)}
        </ul>
      ) : null}
      {t.grantedNote ? <p className="ig-meta">{t.grantedNote}</p> : null}
      <div className="ig-row"><Button data-testid="yt-done-close" size="page" variant="primary" onPress={onClose}>{R.done}</Button></div>
    </div>
  );
}

type Flow = {
  provider: ProviderKey;
  t: ProviderText;
  situation: Situation;
  go: (s: Situation) => void;
  level?: LevelKey;
  setLevel: (l: LevelKey) => void;
};

/** The first screen's how-line, and what the provider asks next. */
const How = ({t}: {t: ProviderText}) => (
  <p className="ig-p" data-testid="yt-how">{t.how}{t.next ? <> {t.next}</> : null}</p>
);

// ---------- 1 · Avattava ----------
function Disclosure({id, title, open, children}: {id: string; title: string; open?: boolean; children: ReactNode}) {
  return (
    <details className="yt-disclosure" data-testid={id} open={open}>
      <summary>{title}</summary>
      <div className="yt-disclosure-body">{children}</div>
    </details>
  );
}
function OneScreen({provider, t, situation, go, level, setLevel}: Flow) {
  const failed = situation === 'failed';
  const extras = (
    <div className="yt-extras">
      {t.needs ? <Disclosure id="yt-needs" title={R.needsTitle} open={failed}><p className="ig-p">{t.needs}</p></Disclosure> : null}
      <Disclosure id="yt-trouble" title={R.troubleTitle} open={failed}>
        <CauseList t={t} level={level} failed={failed} onRetry={() => go('intro')} />
      </Disclosure>
    </div>
  );
  if (situation === 'done') return <Done t={t} onClose={() => toast('Dialogi sulkeutuisi.')} />;
  if (situation === 'wait') return <Wait t={t} provider={provider} onConnect={() => go('done')} extra={extras} />;
  return (
    <>
      {failed ? <Refused t={t} /> : null}
      <Gets t={t} level={level} setLevel={setLevel} />
      <Risk t={t} level={level} />
      <How t={t} />
      <Actions primary={failed ? R.retry : t.primary} onPrimary={() => go('wait')} onCancel={() => toast('Dialogi sulkeutuisi.')} />
      {extras}
    </>
  );
}

// ---------- 2 · Ongelmatila ----------
function Trouble({t, level, failed, onBack, onRetry}: {t: ProviderText; level?: LevelKey; failed: boolean; onBack: () => void; onRetry: () => void}) {
  const causes = failed ? t.causes.filter((c) => t.refusedCauses.includes(c.id)) : t.causes;
  // A refusal with one possible cause needs no question.
  const [cause, setCause] = useState<string | undefined>(causes.length === 1 ? causes[0].id : undefined);
  const chosen = causes.find((c) => c.id === cause);
  return (
    <div className="yt-trouble-state" data-testid="yt-trouble-state">
      <p className="ig-h">{R.troubleTitle}</p>
      {failed ? <Refused t={t} /> : null}
      {causes.length > 1 ? <>
      <p className="ig-lead" id="yt-what">{R.whatHappened}</p>
      <div className="yt-cause-choice" role="group" aria-labelledby="yt-what">
        {causes.map((c) => (
          <button key={c.id} type="button" className="yt-cause-btn" data-testid={`yt-cause-${c.id}`} aria-pressed={cause === c.id} onClick={() => setCause(c.id)}>
            <span className="ig-level-dot" aria-hidden="true" />{c.saw}
          </button>
        ))}
      </div>
      </> : null}
      {chosen ? <CauseBody t={t} cause={chosen} level={level} onRetry={onRetry} /> : null}
      <div className="ig-row">
        <Button data-testid="yt-back" size="page" variant="secondary" onPress={onBack}><Icon name="back" />{failed ? R.retry : R.back}</Button>
      </div>
    </div>
  );
}
function SeparateState({provider, t, situation, go, level, setLevel}: Flow) {
  const [trouble, setTrouble] = useState(false);
  if (situation === 'done') return <Done t={t} onClose={() => toast('Dialogi sulkeutuisi.')} />;
  if (situation === 'failed' || trouble)
    return <Trouble t={t} level={level} failed={situation === 'failed'} onBack={() => { setTrouble(false); go(situation === 'failed' ? 'intro' : situation); }} onRetry={() => { setTrouble(false); go('intro'); }} />;
  if (situation === 'wait')
    return <Wait t={t} provider={provider} onConnect={() => go('done')} extra={
      <p className="yt-notworking"><button type="button" className="yt-link" data-testid="yt-notworking" onClick={() => setTrouble(true)}>{R.notWorking}</button></p>
    } />;
  return (
    <>
      <Gets t={t} level={level} setLevel={setLevel} />
      <Risk t={t} level={level} />
      <How t={t} />
      <Actions primary={t.primary} onPrimary={() => go('wait')} onCancel={() => toast('Dialogi sulkeutuisi.')} />
    </>
  );
}

// ---------- 3 · Vaiheet ----------
function Steps({labels, at, failed}: {labels: string[]; at: number; failed: boolean}) {
  return (
    <ol className="ig-steps yt-steps" aria-label="Vaiheet" data-testid="yt-steps">
      {labels.map((l, i) => (
        <li key={l} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined} data-failed={failed && i === at ? '' : undefined}>
          {i < at ? <Icon name="check" /> : <span>{i + 1}</span>}
          <span>{l}</span>
        </li>
      ))}
    </ol>
  );
}
function Stepper({provider, t, situation, go, level, setLevel}: Flow) {
  const [open, setOpen] = useState(situation === 'failed');
  // Jatka moves to step 2 before anything starts at the provider; the
  // sign-in itself (situation wait) begins with step 2's own button.
  const [step2, setStep2] = useState(false);
  const at = situation === 'intro' && !step2 ? 0 : situation === 'done' ? 2 : 1;
  const labels = t.levels ? R.steps : R.stepsIPRally;
  const troubleInline = (
    <div className="yt-inline-trouble">
      <button type="button" className="yt-link" data-testid="yt-notworking" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name={open ? 'up' : 'down'} />{R.notWorking}
      </button>
      {open ? <CauseList t={t} level={level} failed={situation === 'failed'} onRetry={() => { setOpen(false); go('intro'); }} /> : null}
    </div>
  );
  let body: ReactNode;
  if (situation === 'intro' && step2)
    body = (
      <>
        <How t={{...t, next: undefined}} />
        <div className="ig-row">
          <Button data-testid="yt-cancel" size="page" variant="secondary" onPress={() => setStep2(false)}><Icon name="back" />{R.back}</Button>
          <Button data-testid="yt-primary" size="page" variant="primary" onPress={() => go('wait')}><Icon name="external" />{t.primary}</Button>
        </div>
        {troubleInline}
      </>
    );
  else if (situation === 'intro')
    body = (
      <>
        <Gets t={t} level={level} setLevel={setLevel} />
        <Risk t={t} level={level} />
        {t.needs ? <p className="yt-needs" data-testid="yt-needs-line"><Icon name="key" /><span>{t.needs}</span></p> : null}
        {t.next ? <p className="ig-p">{t.next}</p> : null}
        <Actions primary={R.continue} icon={false} onPrimary={() => setStep2(true)} onCancel={() => toast('Dialogi sulkeutuisi.')} />
      </>
    );
  else if (situation === 'done') body = <Done t={t} onClose={() => toast('Dialogi sulkeutuisi.')} />;
  else if (situation === 'failed')
    body = (
      <>
        <Refused t={t} />
        {troubleInline}
        <div className="ig-row">
          <Button data-testid="yt-cancel" size="page" variant="secondary" onPress={() => toast('Dialogi sulkeutuisi.')}>{R.cancel}</Button>
          <Button data-testid="yt-primary" size="page" variant="primary" onPress={() => go('intro')}><Icon name="refresh" />{R.retry}</Button>
        </div>
      </>
    );
  else body = <Wait t={t} provider={provider} onConnect={() => go('done')} extra={troubleInline} />;
  return (
    <>
      <Steps labels={labels} at={at} failed={situation === 'failed'} />
      {body}
    </>
  );
}
const DIRECTIONS = [OneScreen, SeparateState, Stepper];

// ---------- Production's dialog, for comparison ----------
const PROD: Record<ProviderKey, Provider> = {
  iprally: {id: 'iprally', available: true, login: 'pasted_redirect', services: ['patents']},
  microsoft: {id: 'microsoft', available: true, login: 'device_code', services: ['mail', 'calendar', 'contacts', 'onedrive', 'teams'], levels: (['full', 'nosend', 'drafts', 'read'] as ProdLevel[]).map((id) => ({id, available: true}))},
  trello: {id: 'trello', available: true, login: 'pasted_redirect', services: ['trello'], levels: (['full', 'read'] as ProdLevel[]).map((id) => ({id, available: true}))},
} as unknown as Record<ProviderKey, Provider>;
function prodStage(provider: ProviderKey, situation: Situation): ConnectStage {
  if (situation === 'done') return {stage: 'connected', address: provider === 'microsoft' ? 'aino.lehto@contoso.example' : 'aino.lehto@example.org'};
  if (situation === 'intro') return {stage: 'intro'};
  const view: LoginView = provider === 'microsoft'
    ? {schema_version: 1, state: 'device_code', provider, verification_uri: 'https://microsoft.com/devicelogin', user_code: 'K7QM-4XPD', expires_at: '2026-12-01T10:14:00Z'}
    : {schema_version: 1, state: 'open_url', provider, authorization_url: `https://${provider === 'iprally' ? 'mcp.iprally.com' : 'mcp.trello.com'}/authorize?client_id=synthetic`, redirect_prefix: 'http://127.0.0.1:43117/callback/', expires_at: '2026-12-01T10:14:00Z'};
  return {stage: 'login', view, ...(situation === 'failed' ? {error: T[provider].refusedLead} : {})} as ConnectStage;
}

// ---------- Page and chrome ----------
function App({direction}: {direction: number}) {
  const [provider, setProvider] = useState<ProviderKey>(store.provider);
  const [situation, setSituation] = useState<Situation>(store.situation);
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']));
  const [levels, setLevels] = useState<Partial<Record<ProviderKey, LevelKey>>>({});
  const [gen, setGen] = useState(0);
  const [message, setMessage] = useState('');
  const [prod, setProd] = useState(false);
  const bar = useRef<HTMLElement>(null);
  toast = setMessage;
  const t = T[provider];
  const level = levels[provider] ?? t.defaultLevel;
  useEffect(() => { Object.assign(store, {provider, situation}); }, [provider, situation]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { document.documentElement.lang = 'fi'; }, []);
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update(); const o = new ResizeObserver(update); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 3500); return () => clearTimeout(id); }, [message]);
  const choose = (p: ProviderKey, s: Situation = 'intro') => { setProvider(p); setSituation(s); setGen((g) => g + 1); };
  const Body = DIRECTIONS[direction];
  return (
    <div className="yt-review" data-direction={direction}>
      <header className="yt-bar" ref={bar}>
        <strong className="yt-title">{R.title}</strong>
        <label>{R.service} <select data-testid="yt-provider" value={provider} onChange={(e) => choose(e.target.value as ProviderKey, situation)}>{PROVIDERS.map((p) => <option key={p} value={p}>{T[p].name}</option>)}</select></label>
        <label>{R.situation} <select data-testid="yt-situation" value={situation} onChange={(e) => choose(provider, e.target.value as Situation)}>{SITUATIONS.map((s) => <option key={s} value={s}>{s === 'failed' ? R.failedFor(t.name) : R.states[s]}</option>)}</select></label>
        <label>{R.theme} <select data-testid="yt-theme" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="light">{R.light}</option><option value="dark">{R.dark}</option></select></label>
        <button type="button" data-testid="yt-prod" onClick={() => setProd(true)} title={R.currentNote}>{R.current}</button>
        <ol className="yt-lines" data-testid="direction-lines">
          {R.lines.map((l, i) => <li key={l} data-current={i === direction || undefined}>{l}</li>)}
        </ol>
      </header>
      <main className="yt-stage">
        <div className="yt-page" aria-hidden="true">
          <h1 className="yt-h1">{R.pageTitle}</h1>
          <p className="ig-meta">{R.pageLead}</p>
          <ul className="yt-tiles">
            {PROVIDERS.map((p) => (
              <li key={p} className="ig-card yt-tile">
                <ProviderMark provider={p} small />
                <span className="ig-rn">{T[p].name}</span>
                <span className="yt-tile-add">{R.addAccount}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="yt-scrim" />
        <div className="ah-modal ig-dlg yt-dlg">
          <div className="ah-dialog" role="dialog" aria-labelledby="yt-dlg-h" data-testid="yt-dialog" data-provider={provider} data-situation={situation}>
            <div className="ig-dh">
              <ProviderMark provider={provider} small />
              <h2 id="yt-dlg-h">{t.title}</h2>
              <Button data-testid="yt-close" size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={() => toast('Dialogi sulkeutuisi.')}><Icon name="cross" /></Button>
            </div>
            <div className="ig-flow">
              <Body key={`${provider}-${gen}-${situation}`} provider={provider} t={t} situation={situation} go={setSituation} level={level} setLevel={(l) => setLevels((v) => ({...v, [provider]: l}))} />
            </div>
          </div>
        </div>
      </main>
      {prod ? (
        <ConnectDialog
          provider={PROD[provider]}
          stage={prodStage(provider, situation)}
          onContinue={() => {}}
          onPassword={() => {}}
          onPaste={() => {}}
          onFolders={() => {}}
          onRestart={() => {}}
          onClose={() => setProd(false)}
        />
      ) : null}
      {message ? <p className="yt-toast" role="status">{message}</p> : null}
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
