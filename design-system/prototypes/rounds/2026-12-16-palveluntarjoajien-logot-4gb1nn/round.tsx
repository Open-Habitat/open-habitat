import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import {ControlButton, controlClassName, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Surface} from '../../../../web/src/components/Surface';
import {WorkspacePathCopy} from '../../../../web/src/components/WorkspaceActions';
import {WorkspaceGitLayer} from '../../../../web/src/components/WorkspaceGitLayer';
import {WorkspaceIcon, type WorkspaceIconModel} from '../../../../web/src/components/WorkspaceIcon';
import {WorkspaceStrip} from '../../../../web/src/components/WorkspaceStrip';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/ModelPicker.css';
import '../../../../web/src/components/ModelListPicker.css';
// After the components, as WorkspacePage imports them, so the C2a rules win over the strip's own.
import '../../../../web/src/app/WorkspacePage.css';
import '../../../../web/src/app/WorkspaceHeader.css';
import {Glyph, LevelMark, ProviderMark, type Sys, sidesOf, TierMark, type Tone} from './glyphs';
import {byKey, FAMS, famName, FRAMES, LEVELS, type Level, LINES, MODELS, type Model, NAMES, OPEN, RECOMMEND, ROUTES, RULES, SAMPLES, T} from './text';
import './round.css';

export const title = 'Palveluntarjoajien logot mallin kuvakkeessa';
export const check = {
  ready: '[data-testid="f1280"] [data-testid="workspace-strip"]',
  clicks: [
    ['[data-testid="f1280"] [data-testid="strip-model"]', '[data-testid="hx-pop"] [data-testid="model-openai-codex-gpt-6.3-astra"]', '[data-testid="hx-pop"] [data-testid="segment-xhigh"]', '[data-testid="hx-pop"] [data-testid="model-commit"]', '[data-testid="tone-ink"]', '[data-testid="f1280"] [data-testid="conversation-start"]'],
    ['[data-testid="f1280"] [data-testid="strip-model"]', '[data-testid="hx-pop"] [data-testid="model-kimi-coding-kimi-k2.5"]', '[data-testid="hx-pop"] [data-testid="segment-high"]', '[data-testid="hx-pop"] [data-testid="model-commit"]', '[data-testid="f390"] [data-testid="strip-model"]', '[data-testid="hx-pop"] [data-testid="hx-pop-close"]'],
    ['[data-testid="tone-brand"]', '[data-testid="f1280"] [data-testid="strip-model"]', '[data-testid="hx-pop"] [data-testid="model-google-ai-ultra-gemini-3-pro"]', '[data-testid="hx-pop"] [data-testid="model-commit"]', '[data-testid="ai-row-xai"]', '[data-testid="tone-ink"]'],
  ],
};

// provider-logos-in-model-icons. The maintainer asked for the providers' own
// marks where the model glyph's provider picture is today. The axis is how a
// logo meets the two Kehys layers that stay (tier polygon, thinking weight):
//   1 · Kehyksessä  the logo inside the frame (round 3's Kehys, picture swapped).
//   2 · Rinnalla    the logo alone; an empty Kehys frame beside it.
//   3 · Sanoin      the logo alone; tier and thinking in words, no frame.
// The logo's colour (brand or ink) is a page switch in every direction, and
// each direction says which providers' terms it breaks. Page as in round 3:
// the marks and layers, the matrix, the Malli tile, chip and picker,
// Settings › Tekoäly, and the Sarake header at 1280 and 390.

setPersonalLanguage('fi');
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark', 'contrast']) as 'light' | 'dark' | 'contrast';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1 || 0));

const ICON: WorkspaceIconModel = {name: T.workspace, glyph: {letters: 'KS', hue: 150}, show: {kind: 'glyph'}, source: 'derived'};
const PERSONAL = {key: 'claude-bridge/claude-sonnet-5-5', level: 'medium' as Level};

type Choice = {key: string; level: Level};
type Ctx = {
  sys: Sys;
  tone: Tone;
  hidden: boolean;
  own: Choice | null;
  toggle: () => void;
  say: (m: string) => void;
  open: () => void;
};
const current = (c: Ctx): Choice => c.own ?? PERSONAL;
const summary = (m: Model, l: Level) => `${m.name} · ajattelutaso ${l}`;
const G = ({c, ...p}: {c: Ctx; m: Model; level: Level; size: number; mono?: boolean; className?: string; dim?: boolean}) => <Glyph sys={c.sys} tone={c.tone} {...p} />;

// ---------- Sarake, as round 1 chose it ----------

const Start = ({c}: {c: Ctx}) => {
  const ch = current(c);
  const m = byKey(ch.key);
  return (
    <ControlButton variant="primary" size="row" className="ah-c2a-primary hx-start" data-testid="conversation-start" aria-label={`Aloita uusi agenttikeskustelu: ${summary(m, ch.level)}`} title={`Uusi keskustelu: ${summary(m, ch.level)}`} onPress={() => c.say(T.saidNew(m.name))}>
      <Icon name="plus" /><span>Uusi keskustelu</span>
      <G c={c} m={m} level={ch.level} size={16} mono className="hx-start-glyph" />
    </ControlButton>
  );
};
const Multiplayer = ({c}: {c: Ctx}) => (
  <ControlButton variant="secondary" size="row" className="hx-mp" data-testid="start-multiplayer" isDisabled={c.hidden} title={c.hidden ? T.mpHidden : T.mpHint} onPress={() => c.say(T.saidMp)}>
    <Icon name="users" /><span>Moninpeli</span>
  </ControlButton>
);
const Worktree = ({c}: {c: Ctx}) => (
  <ControlButton variant="secondary" size="row" className="ah-c2a-worktree" data-testid="new-worktree" aria-label={`Uusi worktree-agentti työtilassa ${T.workspace}`} title="Uusi worktree-agentti: oma worktree ja haara nykyisestä haarasta" onPress={() => c.say(T.saidWorktree)}>
    <Icon name="worktreeNew" /><span>Uusi worktree</span>
  </ControlButton>
);
const Icons = ({c}: {c: Ctx}) => (
  <>
    <ControlButton variant="secondary" size="row" presentation="icon" data-testid="open-github" aria-label="Avaa GitHubissa" title={`Avaa GitHubissa · ${T.repo}`} onPress={() => c.say(T.saidGitHub)}><Icon name="github" /></ControlButton>
    <ControlButton variant="secondary" size="row" presentation="icon" data-testid={c.hidden ? 'workspace-restore' : 'workspace-archive'} aria-label={c.hidden ? 'Palauta työtila näkyviin' : 'Piilota työtila'} title={c.hidden ? 'Palauta työtila näkyviin sivupalkkiin' : 'Piilota: siirtää työtilan sivupalkin Piilotetut-ryhmään. Tiedostot ja keskustelut säilyvät.'} onPress={c.toggle}><Icon name={c.hidden ? 'eye' : 'eyeOff'} /></ControlButton>
    <span className="ah-c2a-delete-gap" aria-hidden="true" />
    <ControlButton variant="secondary" size="row" presentation="icon" className="ah-c2a-delete" data-testid="delete-workspace" aria-label="Poista työtila…" title="Poista työtila…" onPress={() => c.say(T.saidDelete)}><Icon name="trash" /></ControlButton>
  </>
);
const Actions = ({c}: {c: Ctx}) => (
  // biome-ignore lint/a11y/useSemanticElements: action group is not a form fieldset.
  <div className="hx-actions" data-testid="workspace-actions" role="group" aria-label="Työtilan toiminnot">
    <div className="hx-stack"><Start c={c} /><Multiplayer c={c} /><Worktree c={c} /></div>
    <div className="hx-icons"><Icons c={c} /></div>
  </div>
);

// ---------- The Malli tile ----------

function ModelTile({c, choice, own, onPress, testId = 'strip-model'}: {c: Ctx; choice: Choice; own: boolean; onPress: () => void; testId?: string}) {
  const m = byKey(choice.key);
  return (
    <button type="button" className="ws-item ws-square ws-model-square hx-model" data-testid={testId} data-own={own || undefined} data-sys={c.sys}
      aria-label={`Malli: ${summary(m, choice.level)}${own ? '' : ', oma oletus'}`} title={summary(m, choice.level)} onClick={onPress}>
      <span className="ws-label">Malli</span>
      <span className="ws-box"><G c={c} m={m} level={choice.level} size={48} /></span>
      <span className="ws-value">
        <span className="ws-value-name">{m.name}</span>
        {c.sys === 2 ? <span className="ws-value-suffix"> · {choice.level}</span> : null}
        {own ? null : <span className="ws-value-suffix"> · oma oletus</span>}
      </span>
    </button>
  );
}

// ---------- The chip and the picker ----------

const Chip = ({c, m, level}: {c: Ctx; m: Model; level: Level}) => (
  <span className={`ah-set-chip ah-set-compact hx-chip ${controlClassName({size: 'inline', presentation: 'pill'})}`} title={summary(m, level)}>
    <G c={c} m={m} level={level} size={16} />
    <span className="ah-set-model">{m.name}</span>
    {c.sys === 2 ? <span className="hx-chip-level">{level}</span> : <span className="ah-visually-hidden"> · ajattelutaso {level}</span>}
  </span>
);

function Picker({c, start, onCommit}: {c: Ctx; start: Choice; onCommit: (ch: Choice) => void}) {
  const [key, setKey] = useState(start.key);
  const [level, setLevel] = useState<Level>(start.level);
  const chosen = byKey(key);
  const fixLevel = (m: Model, l: Level) => (m.levels.includes(l) ? l : m.levels[m.levels.length - 1]);
  const groups = ['Tilaukset', 'API-avaimet'] as const;
  return (
    <div className="md-pick ml-pick hx-picker" data-sys={c.sys}>
      <div className="ml-list" data-testid="model-list">
        {groups.map((g) => (
          <div key={g} className="ml-group">
            <h2 className="ml-gh">{g}</h2>
            {ROUTES.filter((r) => r.group === g && MODELS.some((m) => m.route === r.route)).map((r) => (
              <section key={r.route} className="ml-sec" aria-label={r.name}>
                <h3 className="ml-route"><ProviderMark sys={c.sys} fam={r.fam} tone={c.tone} size={22} /><span>{r.name}</span></h3>
                <div className="md-rows">
                  {MODELS.filter((m) => m.route === r.route).map((m) => (
                    <label key={m.key} className="md-row">
                      <input type="radio" name={`pick-${c.sys}`} data-testid={`model-${m.key.replace('/', '-')}`} checked={key === m.key}
                        onChange={() => { setKey(m.key); setLevel(fixLevel(m, level)); }} />
                      <G c={c} m={m} level={key === m.key ? level : 'off'} size={22} />
                      <span className="md-t">{m.name}{m.desc ? <span className="md-desc">{m.desc}</span> : null}</span>
                    </label>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}
      </div>
      <div className="md-think">
        <span>Ajattelutaso</span>
        <Segmented label="Ajattelutaso" className="md-seg hx-seg"
          options={LEVELS.map((l) => ({id: l, label: l, icon: c.sys === 2 ? undefined : <LevelMark level={l} size={16} />, title: `Mallin tukema taso: ${l}`, isDisabled: !chosen.levels.includes(l)}))}
          value={level} onChange={(l) => setLevel(l as Level)} />
        <p className="md-note md-think-about">Korkeampi: perusteellisempi, hitaampi ja kalliimpi.</p>
      </div>
      <div className="md-picker-actions ml-actions">
        <span className="ml-links"><span className="md-note">{summary(chosen, level)}</span></span>
        <ControlButton variant="primary" size="page" className="md-commit" data-testid="model-commit" onPress={() => onCommit({key, level})}>Valitse</ControlButton>
      </div>
    </div>
  );
}

// ---------- The page in each frame ----------

function Page({c}: {c: Ctx}) {
  const [git, setGit] = useState(false);
  return (
    <div className="ah-workspace-page hx-page" data-header-c2a>
      <WorkspaceStrip
        headingPath={<div className="ws-heading-path" data-testid="workspace-path"><code title={T.fullPath}>{T.path}</code><WorkspacePathCopy path={T.fullPath} inline /></div>}
        modelTile={<ModelTile c={c} choice={current(c)} own={!!c.own} onPress={c.open} />}
        actions={<Actions c={c} />}
        workspaceId="ws_proto_kirjasto"
        icon={<WorkspaceIcon icon={ICON} size="l" />}
        iconFrom="derived"
        name={T.workspace}
        folder={T.path}
        onRename={() => c.say(T.saidRename)}
        sound="kalimba"
        defaultSound="kalimba"
        length="short"
        enabled={false}
        onChooseSound={() => c.say(T.saidSound)}
        onPreview={() => {}}
      />
      {c.hidden ? <span className="ah-workspace-hidden">Piilotettu · tiedostot ja keskustelut säilyvät ·</span> : null}
      <div className="ah-workspace-git hx-git">
        <WorkspaceGitLayer label="main · ei muutoksia" title={`Git · ${T.workspace}`} open={git} onOpenChange={setGit}><p role="status">{T.gitBody}</p></WorkspaceGitLayer>
        <span className="ah-workspace-summary">{T.summary}</span>
      </div>
      <section className="hx-open" aria-label="Avoimet keskustelut">
        <h2>Avoimet <span>{OPEN.length}</span></h2>
        <ul>
          {OPEN.map((o) => (
            <li key={o.title}>
              <button type="button" className="hx-open-row" onClick={() => c.say(T.saidChat(o.title))}>
                <span className="hx-open-title">{o.title}</span>
                <Chip c={c} m={byKey(o.model)} level={o.level} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Frame({f, c}: {f: (typeof FRAMES)[number]; c: Ctx}) {
  return (
    <section className="hx-frame" aria-label={f.label}>
      <h2 className="hx-frame-title">{f.label}</h2>
      <div className="hx-scroll">
        <div className={`hx-window${f.phone ? ' hx-phone' : ''}`} style={{width: f.w}} data-testid={f.id}>
          {f.phone ? null : (
            <nav className="hx-rail" aria-label="Sivupalkki (kuvitettu)">
              <p className="hx-rail-head">Työtilat</p>
              {T.rail.map((n) => <p key={n} className="hx-rail-row" data-current={n === T.workspace || undefined}>{n}</p>)}
            </nav>
          )}
          <main className="hx-main"><Page c={c} /></main>
        </div>
      </div>
    </section>
  );
}

// ---------- Marks, layers and the matrix ----------

const TIER_WORDS = ['kyvykkäin', 'toinen', 'kolmas', 'kevyin'];
const tierCaption = (m: Model) => (m.fam === 'unknown' ? 'tuntematon' : m.tier === null ? 'ei tasoa' : `${TIER_WORDS[m.tier]} · ${sidesOf(m)} kulmaa`);
const sample = (f: string) => MODELS.find((m) => m.fam === f) ?? byKey('?');

function Marks({c}: {c: Ctx}) {
  const opus = byKey('claude-bridge/claude-opus-5-5');
  const tiers = MODELS.filter((m) => m.fam === 'anthropic').reverse().concat([byKey('google-ai-ultra/gemini-3-pro')]);
  return (
    <section className="hx-sec" aria-labelledby={`key-${c.sys}`} data-testid="layer-key">
      <h2 id={`key-${c.sys}`}>Merkit ja kerrokset <span>jokainen luettelon palveluntarjoaja 48 / 22 / 16 px, ensin brändivärein, sitten musteella</span></h2>
      <div className="hx-marks">
        {FAMS.map((f) => {
          const m = sample(f.fam);
          return (
            <figure key={f.fam} className="hx-markcard" data-testid={`mark-${f.fam}`}>
              <div className="hx-markrow">
                {(['brand', 'ink'] as const).map((tone) => (
                  <span key={tone} className="hx-markset" data-tone={tone}>
                    {[48, 22, 16].map((s) => <Glyph key={s} sys={c.sys} tone={c.tone === 'ink' ? 'ink' : tone} m={m} level="medium" size={s} />)}
                  </span>
                ))}
              </div>
              <figcaption><strong>{f.name}</strong> · {f.mark}{f.brand ? '' : <small> vain mustavalkoinen</small>}</figcaption>
            </figure>
          );
        })}
      </div>
      {c.sys === 2 ? (
        <p className="hx-cap">Sanoin: taso on mallin nimessä (Fable, Opus, Sonnet, Haiku; Astra, Sol, Terra, Luna), ja ajattelutaso kirjoitetaan sanana sirussa ja ruudussa: <em>Opus 5.5 · high</em>.</p>
      ) : (
        <div className="hx-key">
          <div className="hx-legend-row">
            <span className="hx-legend-fam">Mallin taso</span>
            {tiers.map((m) => <figure key={m.key} className="hx-spec"><TierMark m={m} size={40} /><figcaption>{m.tier === null ? 'ei tasoa' : TIER_WORDS[m.tier]}<small>{m.tier === null ? 'ympyrä' : `${sidesOf(m)} kulmaa`}</small></figcaption></figure>)}
          </div>
          <div className="hx-legend-row">
            <span className="hx-legend-fam">Ajattelu</span>
            {LEVELS.map((l) => <figure key={l} className="hx-spec"><LevelMark level={l} size={40} /><figcaption>{l}</figcaption></figure>)}
          </div>
        </div>
      )}
      <div className="hx-legend-row hx-sizes">
        <span className="hx-legend-fam">Koot <small>Opus 5.5 · high</small></span>
        {[48, 30, 22, 16].map((s) => <figure key={s} className="hx-spec"><G c={c} m={opus} level="high" size={s} /><figcaption>{s} px</figcaption></figure>)}
        <figure className="hx-spec"><span className="hx-on-accent"><G c={c} m={opus} level="high" size={16} mono /></span><figcaption>vihreällä</figcaption></figure>
      </div>
    </section>
  );
}

/** What each owner's terms say, and which of them this direction breaks. */
function Rules({c}: {c: Ctx}) {
  const toneBreak = (r: (typeof RULES)[number]) => (c.tone === 'ink' && r.mono ? r.mono : null);
  return (
    <section className="hx-sec" aria-labelledby={`rules-${c.sys}`} data-testid="rules">
      <h2 id={`rules-${c.sys}`}>Brändisäännöt <span>mitä omistaja sanoo, ja rikkooko tämä suunta tällä värillä sen</span></h2>
      <div className="hx-matrix-scroll">
        <table className="hx-rules">
          <thead><tr><th scope="col">Merkki</th><th scope="col">Omistajan ehdot</th><th scope="col">Tiedosto</th><th scope="col">Tämä suunta</th></tr></thead>
          <tbody>
            {RULES.map((r) => {
              const why = [r.forbids[c.sys], toneBreak(r)].filter(Boolean) as string[];
              return (
                <tr key={r.fam} data-breaks={why.length ? '' : undefined}>
                  <th scope="row"><ProviderMark sys={1} fam={r.fam} tone={c.tone} size={22} /><span>{famName(r.fam)}</span></th>
                  <td>{r.terms}</td>
                  <td>{r.file}</td>
                  <td>{why.length ? <><Icon name="warning" /> Ei sallittu: {why.join('; ')}.</> : 'Ei julkaistua estettä; tunnistava käyttö.'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Matrix({c}: {c: Ctx}) {
  const rows = [...MODELS, byKey('?')];
  return (
    <section className="hx-sec" aria-labelledby={`matrix-${c.sys}`} data-testid="matrix">
      <h2 id={`matrix-${c.sys}`}>Koko matriisi <span>jokainen malli × ajattelutaso, 40 px ja siru 16 px; haalea = malli ei tarjoa tasoa</span></h2>
      <div className="hx-matrix-scroll">
        <table className="hx-matrix">
          <thead><tr><th scope="col">Malli</th>{LEVELS.map((l) => <th key={l} scope="col">{l}</th>)}</tr></thead>
          <tbody>
            {rows.map((m, i) => (
              <tr key={m.key} data-first={i === 0 || rows[i - 1].fam !== m.fam || undefined}>
                <th scope="row"><span className="hx-mx-name">{m.fam === 'unknown' ? 'Tuntematon' : m.name}</span><small>{m.fam === 'unknown' ? '' : `${famName(m.fam)} · `}{tierCaption(m)}</small></th>
                {LEVELS.map((l) => {
                  const ok = m.levels.includes(l);
                  return (
                    <td key={l} title={ok ? `${m.name} · ${l}` : `${m.name} ei tarjoa tasoa ${l}`}>
                      <G c={c} m={m} level={l} size={40} dim={!ok} />
                      <G c={c} m={m} level={l} size={16} dim={!ok} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Samples({c}: {c: Ctx}) {
  return (
    <section className="hx-sec" aria-label="Malli-ruutu eri malleilla">
      <h2>Malli-ruutu jokaisen palveluntarjoajan mallilla</h2>
      <div className="ws-strip ws-header-c2a hx-tiles" data-testid="samples">
        {SAMPLES.map(([k, l]) => <ModelTile key={k} c={c} choice={{key: k, level: l}} own onPress={() => c.say(summary(byKey(k), l))} testId={`sample-${k.split('/')[1]}`} />)}
      </div>
    </section>
  );
}

function Elsewhere({c}: {c: Ctx}) {
  const [pick, setPick] = useState<Choice>({key: 'openai-codex/gpt-6.2-sol', level: 'medium'});
  return (
    <section className="hx-sec" aria-label="Sama kuvake muualla">
      <h2>Sama kuvake muualla</h2>
      <div className="hx-elsewhere">
        <div>
          <p className="hx-cap">Keskustelun yläpalkin malli (16 px)</p>
          {OPEN.map((o) => (
            <div key={o.title} className="hx-topline"><strong>{o.title}</strong><span className="hx-topline-sep" /><Chip c={c} m={byKey(o.model)} level={o.level} /></div>
          ))}
          <p className="hx-cap">Valittu malli valitsimesta</p>
          <div className="hx-topline"><span className="hx-topline-ws">{T.workspace}</span><Chip c={c} m={byKey(pick.key)} level={pick.level} /></div>
        </div>
        <div>
          <p className="hx-cap">Valitsimen rivit (22 px) ja reittien otsikot</p>
          <div className="hx-picker-box"><Picker c={c} start={pick} onCommit={(ch) => { setPick(ch); c.say(`Valittu ${summary(byKey(ch.key), ch.level)}.`); }} /></div>
        </div>
      </div>
    </section>
  );
}

/** Settings › Tekoäly: every registry route with the provider's mark in
 * place of today's letter tile. No model, so no tier or thinking. */
function Settings({c}: {c: Ctx}) {
  return (
    <section className="hx-sec hx-settings" aria-label="Asetukset › Tekoäly" data-testid="settings-ai">
      <h2>Asetukset › Tekoäly <span>kirjaintiilen tilalla palveluntarjoajan merkki, 36 px</span></h2>
      {(['Tilaukset', 'API-avaimet'] as const).map((g) => (
        <div key={g} className="hx-settings-group">
          <h3 className="s-h3">{g}</h3>
          <Surface pad="none" divided className="s-card">
            {ROUTES.filter((r) => r.group === g).map((r) => (
              <div key={r.route} className="s-row s-marked hx-ai-row" data-testid={`ai-row-${r.route}`}>
                <ProviderMark sys={c.sys} fam={r.fam} tone={c.tone} size={36} />
                <div className="s-lbl"><strong className="s-key-name">{r.name}</strong><span className="s-desc">{r.desc}</span></div>
                <div className="s-val"><ControlButton size="row" variant="quiet" onPress={() => c.say(T.saidRoute(r.name))}>Muuta</ControlButton></div>
              </div>
            ))}
          </Surface>
        </div>
      ))}
    </section>
  );
}

function App({direction}: {direction: number}) {
  const sys = direction as Sys;
  const [theme, setTheme] = useState(reviewTheme);
  const [tone, setTone] = useState<Tone>(sys === 2 ? 'ink' : 'brand');
  const [hidden, setHidden] = useState(false);
  const [own, setOwn] = useState<Choice | null>(null);
  const [pop, setPop] = useState(false);
  const [note, setNote] = useState('');
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme === 'light' ? 'light' : 'dark'; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 3500); return () => clearTimeout(id); }, [note]);
  useEffect(() => {
    if (!pop) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPop(false); };
    document.querySelector<HTMLElement>('[data-testid="hx-pop"]')?.focus();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [pop]);
  // High contrast draws every mark in ink: a brand colour is not a
  // contrast colour, and Qwen's and DeepSeek's blues fail on the dark field.
  const shown: Tone = theme === 'contrast' ? 'ink' : tone;
  const c: Ctx = {sys, tone: shown, hidden, own, say: setNote, open: () => setPop(true), toggle: () => { setNote(hidden ? T.saidRestore : T.saidHide); setHidden(!hidden); }};
  const breaks = RULES.filter((r) => r.forbids[sys] || (shown === 'ink' && r.mono)).map((r) => famName(r.fam));
  return (
    <div className="hx-review" data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option><option value="contrast">Korkea kontrasti</option></select></label>
        <span className="rq-tone">Logon väri{' '}
          <button type="button" data-testid="tone-brand" aria-pressed={tone === 'brand'} onClick={() => setTone('brand')}>Brändi</button>
          <button type="button" data-testid="tone-ink" aria-pressed={tone === 'ink'} onClick={() => setTone('ink')}>Muste</button>
          {theme === 'contrast' ? <small> (Korkea kontrasti: aina muste)</small> : null}
        </span>
        <span className="rq-state">Simuloitu: ei verkkoa, nimet keksittyjä.</span>
        <p className="rq-line" data-testid="direction-line">{LINES[direction]}</p>
        <p className="rq-breaks" data-testid="direction-breaks" data-none={breaks.length ? undefined : ''}>
          {breaks.length ? `Tällä värillä tämä suunta rikkoo julkaistuja ehtoja: ${breaks.join(', ')}. Syyt Brändisäännöt-taulukossa.` : 'Tällä värillä tämä suunta ei riko yhtään julkaistua ehtoa; Anthropicin käyttö vaatii silti sen hyväksynnän.'}
        </p>
        <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
      </header>
      <div className="hx-stage">
        <Marks c={c} />
        <Rules c={c} />
        <Samples c={c} />
        <Elsewhere c={c} />
        <Settings c={c} />
        {FRAMES.map((f) => <Frame key={f.id} f={f} c={c} />)}
        <Matrix c={c} />
      </div>
      {pop ? (
        // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes the dialog (the keydown listener above); this is the scrim's pointer dismiss.
        // biome-ignore lint/a11y/noStaticElementInteractions: the scrim is not a control.
        <div className="hx-scrim" onClick={(e) => { if (e.target === e.currentTarget) setPop(false); }}>
          <div className="ah-popover ws-model-popover hx-pop" role="dialog" aria-modal="true" aria-label="Työtilan malli" data-testid="hx-pop" tabIndex={-1}>
            <div className="hx-pop-head">
              <strong>Työtilan malli</strong>
              {own ? <ControlButton variant="quiet" size="row" className="hx-pop-clear" data-testid="workspace-model-clear" onPress={() => { setOwn(null); setPop(false); setNote(T.saidCleared); }}>Käytä omaa oletusta</ControlButton> : null}
              <ControlButton variant="quiet" size="row" presentation="icon" aria-label="Sulje" data-testid="hx-pop-close" onPress={() => setPop(false)}><Icon name="cross" /></ControlButton>
            </div>
            <Picker c={c} start={current(c)} onCommit={(ch) => { setOwn(ch); setPop(false); setNote(T.saidSaved(byKey(ch.key).name, ch.level)); }} />
          </div>
        </div>
      ) : null}
      {note ? <p className="rq-toast" role="status" data-testid="rq-toast">{note}</p> : null}
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// Keep the shared picker wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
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
