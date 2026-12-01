import {Component, createElement, type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/ServerBrowser.css';
import '../../../../web/src/components/ExplainMode.css';
import '../../../../web/src/components/EditorSplit.css';
import '../../../../web/src/components/TerminalPanel.css';
import '../../../../web/src/components/WorkspaceStrip.css';
import '../../../../web/src/components/OwnMachines.css';
import '../../../../web/src/components/Spinoffs.css';
import '../../../../web/src/components/RiskyFeatures.css';
import '../../../../web/src/app/SoundSettings.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import * as ServerSectionS from '../../../../web/src/components/ServerSection.stories';
import * as ExperimentalS from '../../../../web/src/components/ExperimentalFeatures.stories';
import * as IntegrationsS from '../../../../web/src/components/Integrations.stories';
import * as KeysS from '../../../../web/src/components/AccountKeys.stories';
import * as RecapS from '../../../../web/src/components/RecapCard.stories';
import * as ContextS from '../../../../web/src/components/ContextView.stories';
import * as OnboardingS from '../../../../web/src/components/OnboardingSettings.stories';
import * as GiteaS from '../../../../web/src/components/GiteaConnection.stories';
import {ControlButton, Segmented} from '../../../../web/src/components/ControlElements';
import {NumberStepper} from '../../../../web/src/components/NumberStepper';
import {Icon} from '../../../../web/src/components/Icon';
import {InlineNotice, StatusMark} from '../../../../web/src/components/Status';
import {WarningBannerView} from '../../../../web/src/components/WarningBanner';
import {HomeCard} from '../../../../web/src/components/HomeWorkspaces';
import {SharedCard} from '../../../../web/src/components/Multiplayer';
import {TurnChanges} from '../../../../web/src/components/TurnChanges';
import {turnChanges} from '../../../../web/src/app/turnChanges';
import {ComposerQuote} from '../../../../web/src/components/ReplyQuote';
import {LinkCard} from '../../../../web/src/components/ConversationLink';
import {BrowserTurnCard} from '../../../../web/src/components/ServerBrowser';
import {EditorReplaceNote} from '../../../../web/src/components/EditorReplaceNote';
import {FormErrorSummary} from '../../../../web/src/components/Operations';
import './round.css';

// design-instructions-quality, Pinnat ja huomautukset, kierros 2 (Jari
// 1.12.2026: add --ah-turn-soft; a selection card is not a navigation item
// and gets the accent; attention is the border only; the three sunken
// surfaces become one; empty states get their own round). Round 1 showed the
// boxes with placeholder content. Here every row is a production component
// with the controls it really carries (ControlButton, Segmented, the
// stepper, status marks, the Habitat mark), drawn twice with the same props:
// as production draws it (Nyt) and with its box replaced by the proposed
// Surface or Callout (Ehdotus).
//
// The proposal is drawn in two ways. Where a production component draws its
// own box, <Unify> marks that box inside the second copy and round.css
// replaces its background, border, radius, padding and shadow with the
// Surface values; everything inside is production, untouched. Where the
// content is a shared notice, the second copy is the proposed <Callout>
// component holding the same production controls. A few boxes belong to
// components that need a live host (the explain card, the sound picker's
// tile, the editor's and terminal's notes); those rows use the production
// classes with production controls and say so.
//
// --ah-turn-soft is the round's proposal for tokens/colors.css; it is
// defined in round.css for the three themes and the page measures its
// contrast pairs itself.

export const title = 'Pinnat ja huomautukset · kierros 2';
export const check = {
  ready: '[data-testid="showcase"][data-ready]',
  clicks: [
    ['[data-jump="asetus"]', '[data-jump="sisalto"]', '[data-jump="upotettu"]', '[data-jump="kelluva"]', '[data-jump="valittu"]', '[data-jump="tiedote"]', '[data-jump="varoitus"]', '[data-jump="virhe"]', '[data-jump="onnistui"]', '[data-jump="savy"]'],
    ['[data-jump="sisalto"]', '[data-jump="varoitus"]'],
    ['[data-jump="sisalto"]', '[data-jump="valittu"]', '[data-jump="varoitus"]', '[data-jump="virhe"]'],
  ],
};

setPersonalLanguage('fi');
const noop = () => {};
// Stories focus their fields when they mount; on a long page that would
// scroll the review away from the top.
const focus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function (options?: FocusOptions) { focus.call(this, {...options, preventScroll: true}); };
// HomeCard reads its recap from the host. This view has no host and makes no
// requests: the one read gets a synthetic recap, anything else is refused.
const recapText = {recap: 'Kaavio piirretty uudelleen viikon mittauksista. Testit menivät läpi paikallisesti.', next: 'Tarkista vertailu selaimessa', through: 'synthetic_entry', generated_at: Date.now() - 10 * 60000};
globalThis.fetch = async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  if (/\/recap$/.test(url)) return new Response(JSON.stringify({schema_version: 1, recap: recapText, latest_message: 'synthetic_entry', latest_message_at: new Date(Date.now() - 12 * 60000).toISOString()}), {status: 200, headers: {'content-type': 'application/json'}});
  return new Response('{}', {status: 404, headers: {'content-type': 'application/json'}});
};

// ---------- the proposal ----------
type Level = 'card' | 'sunken' | 'floating';
type Pad = 'card' | 'row' | 'none';
type State = 'selected' | 'attention';
type Tone = 'neutral' | 'info' | 'ok' | 'warning' | 'danger';
function Surface({level = 'card', pad = 'card', state, divided, children}: {level?: Level; pad?: Pad; state?: State; divided?: boolean; children: ReactNode}) {
  return <div data-pr="surface" data-level={level} data-pad={pad} data-state={state} data-divided={divided ? '' : undefined} data-proposal="">{children}</div>;
}
const toneIcon = {neutral: 'info', info: 'info', ok: 'check', warning: 'warning', danger: 'warning'} as const;
function Callout({tone, title: heading, action, children}: {tone: Tone; title?: ReactNode; action?: ReactNode; children?: ReactNode}) {
  return (
    <div data-pr="callout" className="pr-callout" data-tone={tone} data-proposal="" role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="pr-callout-mark" aria-hidden="true"><Icon name={toneIcon[tone]} width={14} height={14} /></span>
      <div className="pr-callout-body">{heading ? <strong>{heading}</strong> : null}{children ? <div className="pr-callout-text">{children}</div> : null}</div>
      {action ? <div className="pr-callout-action">{action}</div> : null}
    </div>
  );
}
// The production box inside a production component, redrawn as the proposal.
type Rule = {sel: string; level?: Level; pad?: Pad; state?: State; divided?: boolean; tone?: Tone};
const markHTML = Object.fromEntries((['info', 'check', 'warning'] as const).map((n) => [n, renderToStaticMarkup(<Icon name={n} width={14} height={14} />)]));
function Unify({rules, children}: {rules: Rule[]; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current!;
    const apply = () => {
      for (const r of rules) for (const el of root.querySelectorAll<HTMLElement>(r.sel)) {
        if (el.dataset.pr) continue;
        el.dataset.proposal = '';
        if (r.tone) {
          el.dataset.pr = 'callout-in-place'; el.dataset.tone = r.tone;
          // A notice that already draws its own icon keeps it as the mark.
          if (el.querySelector(':scope > svg')) el.dataset.ownIcon = '';
          else {
            const mark = document.createElement('span');
            mark.className = 'pr-callout-mark'; mark.setAttribute('aria-hidden', 'true'); mark.innerHTML = markHTML[toneIcon[r.tone]];
            el.prepend(mark);
          }
        } else {
          el.dataset.pr = 'surface'; el.dataset.level = r.level ?? 'card'; el.dataset.pad = r.pad ?? 'card';
          if (r.state) el.dataset.state = r.state;
          if (r.divided) el.dataset.divided = '';
        }
      }
    };
    apply();
    const o = new MutationObserver(apply);
    o.observe(root, {childList: true, subtree: true});
    return () => o.disconnect();
  }, [rules]);
  return <div ref={ref} className="pr-unify">{children}</div>;
}

// ---------- production content ----------
type StoryModule = {default: any; [k: string]: any};
function story(mod: StoryModule, name: string): ReactNode {
  const meta = mod.default, s = mod[name];
  if (!s) throw new Error(`story ${name} missing`);
  const args = {...(meta.args ?? {}), ...(s.args ?? {})};
  const render = s.render ?? meta.render;
  let node: ReactNode = render ? render(args, {args}) : createElement(meta.component, args);
  for (const dec of [...(s.decorators ?? []), ...(meta.decorators ?? [])]) {
    const inner = node;
    node = dec(() => inner, {args, globals: {}, parameters: {}});
  }
  return node;
}
class Guard extends Component<{children: ReactNode}, {error: string}> {
  state = {error: ''};
  static getDerivedStateFromError(e: Error) { return {error: e.message}; }
  componentDidCatch(e: Error) { console.error(`specimen failed: ${e.message}`); }
  render() { return this.state.error ? <p className="pr-error" data-testid="story-error">Näkymä ei piirtynyt: {this.state.error}</p> : this.props.children; }
}

const conversation = (over: object) => ({id: 'pi:synteettinen-1', href: '/c/synteettinen-1', title: 'Viikon mittausraportti', workspace: 'mittausraportit', workspaceId: 'w1', browserSession: true, process: 'daemon_managed_live', runActive: false, history: 'readable', revision: 'r1', ...over}) as never;
const homeWaiting = () => <HomeCard conversation={conversation({attention: 'seen'})} onArchive={noop} archiveError={false} />;
const homeNew = () => <HomeCard conversation={conversation({id: 'pi:synteettinen-2', attention: 'new', title: 'Aukioloaikojen poikkeuspäivät'})} onArchive={noop} archiveError={false} />;
const t0 = Date.parse('2026-12-01T09:00:00Z');
const changed = turnChanges([
  {callId: 'e1', tool: 'edit', args: JSON.stringify({path: 'src/haku.ts', edits: [{oldText: 'b', newText: 'B'}]}), failed: false, at: t0 + 20_000},
  {callId: 'w', tool: 'write', args: JSON.stringify({path: 'docs/aukioloajat.md', content: 'Aukiolo\n'}), failed: false, at: t0 + 30_000},
] as never);
const turnCard = () => <TurnChanges files={changed} start={t0} end={t0 + 60_000} />;
const sharedCard = (tone: 'neutral' | 'attention') => () => (
  <SharedCard testId={`shared-${tone}`} tone={tone} title={tone === 'attention' ? 'Matti pyytää lupaa ajaa komentoja' : 'Matti liittyi keskusteluun'} subtitle="Pyytäjä: Matti Laaksonen"
    actions={tone === 'attention' ? <><ControlButton size="row" variant="primary" onPress={noop}>Salli</ControlButton><ControlButton size="row" variant="secondary" onPress={noop}>Hyväksy yksitellen</ControlButton><ControlButton size="row" variant="quiet" onPress={noop}>Älä salli</ControlButton></> : <ControlButton size="row" variant="secondary" onPress={noop}>Näytä oikeudet</ControlButton>} />
);
const at = (h: number, m: number) => new Date(2026, 11, 1, h, m).getTime();
const visits = {summary: {sites: ['https://energia.example'], pageCount: 2, downloadCount: 1, actionCount: 1, startedAt: at(9, 12), endedAt: at(9, 31)}, detail: {pages: [], downloads: [], actions: []}, coverage: 'command-results-only'} as never;
const browserCard = (state: 'working' | 'ask' | 'control') => () => <BrowserTurnCard state={state} visits={visits} request="Kirjaudu energiayhtiön sivulle, niin haen laskun." onLook={noop} onTake={noop} onGiveBack={noop} />;
const quote = () => <ComposerQuote excerpt="Kaavio on piirretty uudelleen viikon mittauksista, ja vertailu edelliseen viikkoon on mukana." time="9.14" onJump={noop} onRemove={noop} />;
const linkCard = () => <LinkCard text="Jatka tästä: lisää raporttiin **viikon vertailu**." onAppend={noop} onReplace={noop} onDismiss={noop} />;
const replaceNote = () => <EditorReplaceNote path="src/haku.ts" at="9.14" changes={[{line: 12, theirs: ['const raja = 20;']}]} onTell={noop} onDismiss={noop} />;
const reconnect = <ControlButton size="row" variant="secondary" onPress={noop}>Yhdistä uudelleen</ControlButton>;
const renew = <ControlButton size="row" variant="secondary" onPress={noop}>Uusi avain</ControlButton>;
const infoTitle = 'Yhteys palvelimen Giteaan', infoText = 'Repot haetaan Giteasta tämän palvelimen kautta.';
const warnTitle = 'Avain vanhenee 3 päivän päästä', warnText = 'Uusi avain, jotta agentti saa yhä hakea repoja.';
const errTitle = 'Gitea-yhteys katkesi', errText = 'Repoja ei voi hakea ennen kuin yhteys palautuu.';
const okText = 'Yhteys palautui.';
const action = (label: string) => [{label, onPress: noop}];

// Boxes whose components need a live host: production classes, production controls.
const explainCard = (pinned: boolean) => () => (
  <div className="ah-explain-ui ah-explain-card pr-static" data-pinned={pinned || undefined} data-touch="">
    <div className="ah-explain-top"><span className="ah-explain-kind">Painike</span><kbd>Ctrl K</kbd>
      <ControlButton size="inline" variant="quiet" className="ah-explain-x" aria-label="Sulje" onPress={noop}><span aria-hidden="true">×</span></ControlButton></div>
    <h2>Vaihtaja</h2><p>Hakee keskustelut, työtilat ja toiminnot yhdestä kentästä.</p>
  </div>
);
const soundTile = (checked: boolean) => () => (
  <div className="ws-grid pr-one"><div className="ws-card" data-checked={checked ? '' : undefined}>
    <button type="button" role="radio" aria-checked={checked} className="ws-tile"><span className="ws-tile-name">Kello</span><span className="ws-tile-foot">{checked ? <span className="ws-pick-state" data-state="selected"><Icon name="check" />Valittu</span> : null}</span></button>
    <button type="button" className="ws-preview" aria-label="Kuuntele Kello"><Icon name="run" /></button>
  </div></div>
);
const termCard = () => (
  <section className="ah-worker-termcard" aria-label="Pääte">
    <header><Icon name="terminal" /><strong>Pääte</strong><span className="ah-terminal-ro">vain luku</span><span className="ah-worker-grow" />
      <ControlButton size="row" variant="quiet" aria-label="Suurenna" onPress={noop}><Icon name="expand" /></ControlButton></header>
    <div className="ah-worker-termcard-body"><pre className="pr-term">$ npm test{'\n'}  274 tiedostoa, 2 337 testiä läpi</pre></div>
    <p className="ah-worker-termcard-why">Työntekijä ei kirjoita historiaa, joten näet sen päätteen.</p>
  </section>
);
const riskText = <><p>Agentti saa ajaa komentoja palvelimella ilman vahvistusta.</p><p>Se voi muuttaa ja poistaa tiedostoja kotihakemistossasi.</p></>;
const riskWarn = () => <div className="rk-warn"><Icon name="warning" /><div><p><b>Kun tämä on päällä</b> agentti saa ajaa komentoja palvelimella ilman vahvistusta.</p><p>Se voi muuttaa ja poistaa tiedostoja kotihakemistossasi.</p></div></div>;
const editorNote = () => <p className="ah-editor-note pr-static" role="status">Tiedostoa ei voitu tallentaa: levy on täynnä.</p>;
const terminalNotice = () => <div className="ah-terminal-notice pr-static">Liitetäänkö 14 riviä päätteeseen? <ControlButton size="inline" variant="primary" onPress={noop}>Liitä</ControlButton> <ControlButton size="inline" variant="quiet" onPress={noop}>Peru</ControlButton></div>;
const settingsRows = (
  <>
    <div className="s-row"><div className="s-lbl"><span>Ääni valmiista vastauksesta</span><small className="s-sub">Soi, kun agentti vastaa</small></div><div className="s-val"><Segmented label="Ääni" value="on" onChange={noop} options={[{id: 'on', label: 'Päällä'}, {id: 'off', label: 'Pois'}]} /></div></div>
    <div className="s-row"><div className="s-lbl"><span>Oletusraja</span><small className="s-sub">Uusien käyttäjien raja</small></div><div className="s-val"><NumberStepper label="Oletusraja" value={20} min={1} max={500} step={5} unit="GiB" onChange={noop} /></div></div>
    <div className="s-row"><div className="s-lbl"><span>Gitea</span><small className="s-sub"><StatusMark tone="success" label="Yhdistetty" /></small></div><div className="s-val"><ControlButton size="row" variant="secondary" onPress={noop}>Katkaise yhteys</ControlButton></div></div>
  </>
);

// ---------- rows ----------
type Kind = 'komponentti' | 'story' | 'luokat';
type Spec = {
  id: string; name: string; file: string; kind: Kind;
  /** The production box measured on the left, and the proposal on the right. */
  box: string; render: () => ReactNode;
  /** Ehdotus: the same render with these boxes redrawn, or another node. */
  rules?: Rule[]; after?: () => ReactNode; afterName: string;
  width?: number; crop?: number; misfit?: string; note?: string;
};
type Group = {id: string; title: string; purpose: string; specs: Spec[]};
const card: Rule = {sel: '.s-card', pad: 'none', divided: true};

const G: Group[] = [
  {
    id: 'asetus', title: 'Asetuskortti', purpose: 'Asetus- ja ylläpitosivun kortti, jonka sisällä on nimi–arvo-rivejä, mittareita tai lomake.',
    specs: [
      {id: 'asetus-rivit', name: '.s-card + Segmented, NumberStepper, ControlButton', file: 'components/Settings.css:61', kind: 'luokat', box: '.s-card', render: () => <div className="s-card">{settingsRows}</div>, after: () => <Surface pad="none" divided>{settingsRows}</Surface>, afterName: 'Surface · card · pad none · divided (rivit tuovat täytteen)'},
      {id: 'asetus-server', name: 'ServerSection: SectionCard, mittari, stepperi, henkilölista', file: 'components/ServerSection.tsx', kind: 'story', box: '.s-card', render: () => story(ServerSectionS, 'RowsWithActions'), rules: [card], afterName: 'Surface · card · pad none · divided', width: 680},
      {id: 'asetus-kokeelliset', name: 'ExperimentalFeatures (.ex-card)', file: 'components/ExperimentalFeatures.css:3', kind: 'story', box: '.ex-card', render: () => story(ExperimentalS, 'On'), rules: [{sel: '.ex-card', pad: 'none'}], afterName: 'Surface · card · pad none', width: 680, crop: 560},
      {id: 'asetus-yhteydet', name: 'Integrations (.ig-card)', file: 'components/Integrations.css:210', kind: 'story', box: '.ig-card', render: () => story(IntegrationsS, 'Connected'), rules: [{sel: '.ig-card', pad: 'none'}, {sel: '.ig-warn', tone: 'warning'}], afterName: 'Surface · card · pad none', width: 680, crop: 640},
      {id: 'asetus-avaimet', name: 'AccountKeys (.s-card.ak-card)', file: 'components/AccountKeys.css:2', kind: 'story', box: '.s-card', render: () => story(KeysS, 'Both'), rules: [card], afterName: 'Surface · card · pad none · divided', width: 680},
    ],
  },
  {
    id: 'sisalto', title: 'Sisältökortti', purpose: 'Listan tai keskustelun kortti, joka kantaa yhden asian: keskustelun, katsauksen, vuoron muutokset, yhteisen keskustelun pyynnön.',
    specs: [
      {id: 'sisalto-etusivu', name: 'HomeCard (.ah-home-card)', file: 'components/HomeWorkspaces.css:61', kind: 'komponentti', box: '.ah-home-card', render: homeWaiting, rules: [{sel: '.ah-home-card'}], afterName: 'Surface · card · pad card', width: 420, misfit: 'Odottaa sinua -kortilla on tuotannossa aksentin reuna, vaikka vastaus on jo nähty. Ehdotuksessa huomio on vain uudella vastauksella tai kysymyksellä (alla ryhmässä Valittu ja huomiota vaativa), joten odottava kortti on tavallinen. Jos odottavan pitää erottua, se on `attention`.'},
      {id: 'sisalto-katsaus', name: 'RecapCard (.ah-recap)', file: 'components/components.css:1314', kind: 'story', box: '.ah-recap', render: () => story(RecapS, 'Automatic'), rules: [{sel: '.ah-recap'}], afterName: 'Surface · card · pad card', width: 620},
      {id: 'sisalto-yhteinen', name: 'SharedCard (.ah-mp-card)', file: 'components/Multiplayer.css:93', kind: 'komponentti', box: '.ah-mp-card', render: sharedCard('neutral'), rules: [{sel: '.ah-mp-card'}], afterName: 'Surface · card · pad card', width: 620, note: 'Keskustelun sisäiset kortit (tämä, Selain nyt ja työntekijän pääte) käyttävät nyt reunaa `line-strong`, asetus- ja etusivun kortit reunaa `line`. Ehdotuksessa kortin reuna on aina `line`. Kysymys 1.'},
      {id: 'sisalto-muutokset', name: 'TurnChanges (.ah-turn-changes)', file: 'components/TurnChanges.css:11', kind: 'komponentti', box: '.ah-turn-changes', render: turnCard, rules: [{sel: '.ah-turn-changes', pad: 'none'}], afterName: 'Surface · card · pad none (otsakerivi tuo täytteen)', width: 620},
      {id: 'sisalto-selain', name: 'BrowserTurnCard (.ah-turn-changes.sb-card)', file: 'components/ServerBrowser.css:115', kind: 'komponentti', box: '.sb-card', render: browserCard('working'), rules: [{sel: '.sb-card', pad: 'none'}], afterName: 'Surface · card · pad none', width: 620},
      {id: 'sisalto-tyontekija', name: '.ah-worker-termcard + ControlButton (työntekijän pääte)', file: 'components/Spinoffs.css:84', kind: 'luokat', box: '.ah-worker-termcard', render: termCard, rules: [{sel: '.ah-worker-termcard', pad: 'none'}], afterName: 'Surface · card · pad none', width: 680, note: 'Päätteen runko on kortin levyinen kaista (`sunken`-pohja, ei omaa reunaa eikä kulmaa). Se ei ole upotettu `Surface`, vaan kortin osa, ja jää kortin omaksi.'},
    ],
  },
  {
    id: 'upotettu', title: 'Upotettu pinta', purpose: 'Pinta toisen pinnan sisällä: lainaus, linkin viesti, tiivistyksen ilmoitus. Kolme nykyistä pohjaa (sunken, surface-2, surface) on yksi sunken.',
    specs: [
      {id: 'upotettu-lainaus', name: 'ComposerQuote (.ah-reply-quote)', file: 'components/ReplyQuote.css:16', kind: 'komponentti', box: '.ah-reply-quote', render: quote, rules: [{sel: '.ah-reply-quote', level: 'sunken', pad: 'row'}], afterName: 'Surface · sunken · pad row', width: 620},
      {id: 'upotettu-linkki', name: 'LinkCard (.ah-reply-quote.ah-link-card)', file: 'components/ConversationLink.css:8', kind: 'komponentti', box: '.ah-link-card', render: linkCard, rules: [{sel: '.ah-link-card', level: 'sunken', pad: 'row'}], afterName: 'Surface · sunken · pad row', width: 620, misfit: 'Katkoviiva ja aksentti kertovat, että viesti odottaa päätöstäsi; design.md varaa katkoviivan odottavalle ja epävarmalle. `Surface`lla ei ole odottavaa tilaa, joten ehdotuksessa kortti näyttää lainaukselta ja painikkeet jäävät upotetulle pohjalle. Joko linkkikortti pitää oman reunansa tai `Surface` saa tilan `pending` (katkoviiva). Kysymys 2.'},
      {id: 'upotettu-tiivistys', name: 'ContextView, tiivistys käynnissä (.ah-cv-bar-note)', file: 'components/ContextView.css:75', kind: 'story', box: '.ah-cv-bar-note', render: () => story(ContextS, 'Compacting'), rules: [{sel: '.ah-cv-bar-note', level: 'sunken', pad: 'row'}], afterName: 'Surface · sunken · pad row', width: 620},
    ],
  },
  {
    id: 'kelluva', title: 'Kelluva pinta', purpose: 'Muun sisällön päällä leijuva kortti: selitys, editorin ilmoitus, päätteen kysymys. Tässä paikallaan, ei leijumassa.',
    specs: [
      {id: 'kelluva-selitys', name: '.ah-explain-card + ControlButton', file: 'components/ExplainMode.css:190', kind: 'luokat', box: '.ah-explain-card', render: explainCard(false), rules: [{sel: '.ah-explain-card', level: 'floating'}], afterName: 'Surface · floating · pad card', width: 360},
      {id: 'kelluva-paate', name: '.ah-terminal-notice + ControlButton', file: 'components/TerminalPanel.css:272', kind: 'luokat', box: '.ah-terminal-notice', render: terminalNotice, rules: [{sel: '.ah-terminal-notice', level: 'floating'}], afterName: 'Surface · floating · pad card', width: 460},
      {id: 'kelluva-editori', name: '.ah-editor-note', file: 'components/EditorSplit.css:123', kind: 'luokat', box: '.ah-editor-note', render: editorNote, rules: [{sel: '.ah-editor-note', level: 'floating', pad: 'row'}], afterName: 'Surface · floating · pad row', width: 460, note: 'Sisältö on virhe (tallennus epäonnistui), mutta laatikko on neutraali kelluva pinta. Kelluvana se on `Surface floating`; sävyn puolesta se kuuluisi `Callout danger` -huomautukseksi editorin yläreunaan.'},
    ],
  },
  {
    id: 'valittu', title: 'Valittu ja huomiota vaativa', purpose: 'Valintakortti ei ole navigaatiokohde: valittu saa aksentin reunan ja pehmeän pohjan. Huomio (uusi vastaus, kysymys, ohjaus) on pelkkä aksentin reuna; merkki ja sana kertovat syyn.',
    specs: [
      {id: 'valittu-aani', name: '.ws-card[data-checked] (äänivalitsimen ruutu)', file: 'components/WorkspaceStrip.css:313', kind: 'luokat', box: '.ws-card', render: soundTile(true), rules: [{sel: '.ws-card', pad: 'none', state: 'selected'}], afterName: 'Surface · card · pad none · selected', width: 220, note: 'Tuplareuna (1 px reuna ja 1 px `inset`-varjo) poistuu; valinnan kertovat pohja, reuna ja sana Valittu.'},
      {id: 'valittu-aani-ei', name: '.ws-card (valitsematon, vertailuksi)', file: 'components/WorkspaceStrip.css:302', kind: 'luokat', box: '.ws-card', render: soundTile(false), rules: [{sel: '.ws-card', pad: 'none'}], afterName: 'Surface · card · pad none', width: 220},
      {id: 'huomio-etusivu', name: 'HomeCard, uusi vastaus (.ah-home-card-new)', file: 'components/HomeWorkspaces.css:72', kind: 'komponentti', box: '.ah-home-card', render: homeNew, rules: [{sel: '.ah-home-card', state: 'attention'}], afterName: 'Surface · card · attention', width: 420},
      {id: 'huomio-yhteinen', name: 'SharedCard tone attention', file: 'components/Multiplayer.css:100', kind: 'komponentti', box: '.ah-mp-card', render: sharedCard('attention'), rules: [{sel: '.ah-mp-card', state: 'attention'}], afterName: 'Surface · card · attention', width: 620},
      {id: 'huomio-selain-kysyy', name: 'BrowserTurnCard state ask', file: 'components/ServerBrowser.css:115', kind: 'komponentti', box: '.sb-card', render: browserCard('ask'), rules: [{sel: '.sb-card', pad: 'none', state: 'attention'}], afterName: 'Surface · card · pad none · attention', width: 620},
      {id: 'huomio-selain-ohjaus', name: 'BrowserTurnCard state control', file: 'components/ServerBrowser.css:124', kind: 'komponentti', box: '.sb-card', render: browserCard('control'), rules: [{sel: '.sb-card', pad: 'none', state: 'attention'}], afterName: 'Surface · card · pad none · attention', width: 620, note: 'Koristeellinen sivuraita (`inset 3px 0 0`) poistuu: ohjauksen kertovat kuvake, otsikko ja Anna takaisin -painike.'},
      {id: 'huomio-selitys', name: '.ah-explain-card[data-pinned]', file: 'components/ExplainMode.css:393', kind: 'luokat', box: '.ah-explain-card', render: explainCard(true), rules: [{sel: '.ah-explain-card', level: 'floating', state: 'attention'}], afterName: 'Surface · floating · attention', width: 360},
    ],
  },
  {
    id: 'tiedote', title: 'Tiedote', purpose: 'Neutraali tai tiedottava huomautus sisällön seassa: mitä tapahtuu tai mitä kannattaa tietää.',
    specs: [
      {id: 'tiedote-banneri', name: 'WarningBanner tone neutral + ControlButton', file: 'components/WarningBanner.css:3', kind: 'komponentti', box: '.ah-warning', render: () => <WarningBannerView tone="neutral" title={infoTitle} actions={reconnect}>{infoText}</WarningBannerView>, after: () => <Callout tone="neutral" title={infoTitle} action={reconnect}>{infoText}</Callout>, afterName: 'Callout · neutral', width: 620},
      {id: 'tiedote-notice', name: 'InlineNotice tone info + toiminto', file: 'components/components.css:611, 623', kind: 'komponentti', box: '.ah-notice', render: () => <InlineNotice tone="info" title={infoTitle} description={infoText} actions={action('Avaa asetukset')} />, after: () => <Callout tone="info" title={infoTitle} action={<ControlButton size="row" variant="secondary" onPress={noop}>Avaa asetukset</ControlButton>}>{infoText}</Callout>, afterName: 'Callout · info', width: 620, note: 'Toiminto siirtyy tekstin alta oikeaan reunaan kuten `WarningBanner`issa, ja teksti on `ink-2` eikä sävyn väri; sävyn kertovat pohja, reuna ja merkki.'},
      {id: 'tiedote-gitea', name: 'GiteaConnection, vain luku (.ig-notice)', file: 'components/Integrations.css:116, 129', kind: 'story', box: '.ig-notice', render: () => story(GiteaS, 'CheckReadOnly'), rules: [{sel: '.ig-notice', tone: 'neutral'}, {sel: '.ig-warn', tone: 'warning'}, {sel: '.ig-card', pad: 'none'}], afterName: 'Callout · neutral paikallaan', width: 680, misfit: 'Vain luku -rivi on kortin alareunan levyinen kaista, ei erillinen laatikko. `Callout`ina se saa kortin sisään oman reunansa ja kulmansa ja näyttää laatikolta laatikossa. Kortin sisäinen huomautus kuuluu tilariviksi (selvityksen ehdotus 6) tai `Callout` tarvitsee reunattoman sijoituksen kortin sisään. Kysymys 3.'},
      {id: 'tiedote-muutos', name: 'EditorReplaceNote (.ah-replace-note)', file: 'components/EditorReplaceNote.css:1', kind: 'komponentti', box: '.ah-replace-note', render: replaceNote, rules: [{sel: '.ah-replace-note', level: 'card'}], afterName: 'Surface · card · pad card', width: 620, note: 'Luokan nimi sanoo huomautus, mutta sisältö on kortti: otsake, sulkupainike, rivilista ja päätoiminto. Siksi `Surface card` eikä `Callout`, jossa on enintään yksi toiminto.'},
      {id: 'tiedote-rivi', name: 'WarningBanner tone progress (yksi rivi)', file: 'components/WarningBanner.css:64', kind: 'komponentti', box: '.ah-warning', render: () => <WarningBannerView tone="progress">Yritetään yhteyttä uudelleen…</WarningBannerView>, after: () => <Callout tone="neutral">Yritetään yhteyttä uudelleen…</Callout>, afterName: 'Callout · neutral, yksi rivi', width: 620},
    ],
  },
  {
    id: 'varoitus', title: 'Varoitus', purpose: 'Jokin on menossa pieleen tai vaatii pian toimia, mutta toimii vielä. Uusi sävy: pohja --ah-turn-soft, reuna --ah-turn-line, merkki --ah-turn.',
    specs: [
      {id: 'varoitus-notice', name: 'InlineNotice tone warning + toiminto', file: 'components/components.css:627', kind: 'komponentti', box: '.ah-notice', render: () => <InlineNotice tone="warning" title={warnTitle} description={warnText} actions={action('Uusi avain')} />, after: () => <Callout tone="warning" title={warnTitle} action={renew}>{warnText}</Callout>, afterName: 'Callout · warning', width: 620},
      {id: 'varoitus-banneri', name: 'WarningBanner tone neutral varoituksena', file: 'components/WarningBanner.css:3', kind: 'komponentti', box: '.ah-warning', render: () => <WarningBannerView tone="neutral" icon="warning" title={warnTitle} actions={renew}>{warnText}</WarningBannerView>, after: () => <Callout tone="warning" title={warnTitle} action={renew}>{warnText}</Callout>, afterName: 'Callout · warning', width: 620, note: 'Yhteisessä `WarningBanner`issa ei ole varoitussävyä: varoitus on nyt neutraali laatikko varoituskuvakkeella. Sama sävy voi tulla bannerin sävyksi.'},
      {id: 'varoitus-riski', name: '.rk-warn (riskialttiin ominaisuuden vahvistus)', file: 'components/RiskyFeatures.css:70', kind: 'luokat', box: '.rk-warn', render: riskWarn, after: () => <Callout tone="warning" title="Kun tämä on päällä">{riskText}</Callout>, afterName: 'Callout · warning', width: 520, note: 'Nyt varoitus on virheen sävyssä (`err-line`, `err-soft`), vaikka mikään ei ole rikki.'},
      {id: 'varoitus-yhteys', name: 'Integrations, vanhentunut (.ig-warn)', file: 'components/Integrations.css:116', kind: 'story', box: '.ig-warn', render: () => story(IntegrationsS, 'ExpiredAndFailing'), rules: [{sel: '.ig-warn', tone: 'warning'}, {sel: '.ig-card', pad: 'none'}], afterName: 'Callout · warning paikallaan', width: 680, crop: 420},
    ],
  },
  {
    id: 'virhe', title: 'Virhe', purpose: 'Jokin, jonka varassa käyttäjä on, ei toimi ennen kuin hän tai palvelin tekee jotain.',
    specs: [
      {id: 'virhe-banneri', name: 'WarningBanner tone danger + ControlButton', file: 'components/WarningBanner.css:67', kind: 'komponentti', box: '.ah-warning', render: () => <WarningBannerView tone="danger" title={errTitle} actions={reconnect}>{errText}</WarningBannerView>, after: () => <Callout tone="danger" title={errTitle} action={reconnect}>{errText}</Callout>, afterName: 'Callout · danger', width: 620},
      {id: 'virhe-notice', name: 'InlineNotice tone danger + toiminto', file: 'components/components.css:631', kind: 'komponentti', box: '.ah-notice', render: () => <InlineNotice tone="danger" title={errTitle} description={errText} actions={action('Yhdistä uudelleen')} />, after: () => <Callout tone="danger" title={errTitle} action={reconnect}>{errText}</Callout>, afterName: 'Callout · danger', width: 620},
      {id: 'virhe-lomake', name: 'FormErrorSummary (.ah-error-summary)', file: 'components/components.css:611', kind: 'komponentti', box: '.ah-error-summary', render: () => <FormErrorSummary errors={[{fieldId: 'osoite', message: 'Osoite puuttuu'}, {fieldId: 'avain', message: 'Avain ei kelpaa'}]} />, rules: [{sel: '.ah-error-summary', tone: 'danger'}], afterName: 'Callout · danger paikallaan', width: 620, misfit: 'Otsikko on `h2` sivun otsikkokoossa ja reuna `ink`; `Callout`in otsikko on tekstin kokoinen. Paikallaan piirrettynä otsikko jää liian suureksi, joten lomakkeen virhelista tarvitsee `Callout`in oman otsikon ja listan sen sisältönä.'},
      {id: 'virhe-kayttoonotto', name: 'OnboardingSettings, hylätty (.ob-notice-error)', file: 'components/OnboardingSettings.css:59', kind: 'story', box: '.ob-notice', render: () => story(OnboardingS, 'Refused'), rules: [{sel: '.ob-notice', tone: 'danger'}, card], afterName: 'Callout · danger paikallaan', width: 680, crop: 300},
    ],
  },
  {
    id: 'onnistui', title: 'Onnistui', purpose: 'Vika korjaantui tai toiminto onnistui; näkyy hetken.',
    specs: [
      {id: 'onnistui-banneri', name: 'WarningBanner tone success', file: 'components/WarningBanner.css:75', kind: 'komponentti', box: '.ah-warning', render: () => <WarningBannerView tone="success">{okText}</WarningBannerView>, after: () => <Callout tone="ok">{okText}</Callout>, afterName: 'Callout · ok', width: 620},
      {id: 'onnistui-notice', name: 'InlineNotice tone success', file: 'components/components.css:597, 611', kind: 'komponentti', box: '.ah-notice', render: () => <InlineNotice tone="success" title={okText} />, after: () => <Callout tone="ok">{okText}</Callout>, afterName: 'Callout · ok', width: 620},
    ],
  },
];

// ---------- measurement ----------
const TOKENS = ['surface', 'surface-2', 'sunken', 'bg', 'line', 'line-soft', 'line-strong', 'control-line', 'accent', 'accent-line', 'accent-soft', 'err', 'err-line', 'err-soft', 'ok', 'ok-line', 'ok-soft', 'turn', 'turn-line', 'turn-soft', 'ink', 'ink-2', 'muted'];
const RADII: Record<string, string> = {'5px': 'r-sm', '8px': 'r-md', '9px': 'r-nav', '10px': 'r-lg', '12px': 'r-xl'};
function tokenMap() {
  const probe = document.createElement('span');
  document.body.append(probe);
  const map = new Map<string, string>();
  for (const t of TOKENS) { probe.style.color = `var(--ah-${t})`; const v = getComputedStyle(probe).color; if (!map.has(v)) map.set(v, t); }
  for (const t of ['shadow-float', 'shadow-menu', 'shadow-dialog']) { probe.style.boxShadow = `var(--ah-${t})`; const v = getComputedStyle(probe).boxShadow; if (v !== 'none' && !map.has(v)) map.set(v, t); }
  probe.remove();
  return map;
}
function measure(el: Element, map: Map<string, string>) {
  const c = getComputedStyle(el);
  const name = (v: string) => (v === 'rgba(0, 0, 0, 0)' || v === 'transparent' ? 'ei' : map.get(v) ?? v);
  const sides = ['top', 'right', 'bottom', 'left'];
  const bw = sides.map((s) => (c.getPropertyValue(`border-${s}-style`) === 'none' ? 0 : parseFloat(c.getPropertyValue(`border-${s}-width`))));
  const allSame = bw.every((w) => w === bw[0]);
  const style = c.borderTopStyle === 'none' ? c.borderLeftStyle : c.borderTopStyle;
  const border = bw.every((w) => !w) ? 'ei' : `${allSame ? bw[0] : bw.join('/')} px ${style === 'solid' ? '' : style + ' '}${name(c.borderTopStyle === 'none' ? c.borderLeftColor : c.borderTopColor)}`.replace('  ', ' ');
  const r = c.borderTopLeftRadius;
  const radius = r === '0px' ? '0' : parseFloat(r) > 100 ? 'pilleri' : RADII[r] ? `${parseFloat(r)} (${RADII[r]})` : `${parseFloat(r)}`;
  const p = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map((v) => Math.round(parseFloat(v)));
  const pad = p[0] === p[2] && p[1] === p[3] ? (p[0] === p[1] ? `${p[0]}` : `${p[0]}/${p[1]}`) : p.join('/');
  const sh = c.boxShadow;
  const stripe = (bw[3] > 1 && bw[3] > bw[1]) || /inset/.test(sh);
  const shadow = sh === 'none' ? 'ei' : /inset/.test(sh) ? 'inset' : map.get(sh) ?? 'oma';
  return {text: `pohja ${name(c.backgroundColor)} · reuna ${border} · kulma ${radius} · täyte ${pad}${shadow !== 'ei' ? ` · varjo ${shadow}` : ''}`, stripe};
}
function measureAll() {
  const map = tokenMap();
  let stripesNow = 0, stripesAfter = 0;
  for (const pane of document.querySelectorAll<HTMLElement>('[data-pane]')) {
    const out = pane.querySelector('.pr-measured');
    const box = pane.dataset.pane === 'now' ? pane.querySelector(pane.dataset.box!) : pane.querySelector(`${pane.dataset.box}[data-proposal]`) ?? pane.querySelector('[data-proposal]');
    if (!out || !box) { if (out) out.textContent = 'laatikkoa ei löytynyt'; console.error(`no box in ${pane.dataset.spec} (${pane.dataset.pane})`); continue; }
    const m = measure(box, map);
    out.textContent = m.text;
    if (m.stripe) pane.dataset.pane === 'now' ? stripesNow++ : stripesAfter++;
  }
  return {stripesNow, stripesAfter};
}

// ---------- --ah-turn-soft ----------
// Each theme's tokens are read from a probe carrying that theme, so the
// table shows all three whatever theme the page is in.
const THEMES = [['light', 'Päivä'], ['dark', 'Yö'], ['contrast', 'Korkea kontrasti']] as const;
function lum(rgb: number[]) { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function ratio(a: number[], b: number[]) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const hex = (c: number[]) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
type Pair = {label: string; value: number; need: number};
type ThemeRow = {theme: string; name: string; soft: string; pairs: Pair[]; steps: {token: string; hex: string; step: number}[]};
function contrastTable(): ThemeRow[] {
  return THEMES.map(([theme, name]) => {
    const probe = document.createElement('div'); probe.dataset.theme = theme; probe.style.display = 'none';
    const inner = document.createElement('span'); probe.append(inner); document.body.append(probe);
    const read = (t: string) => { inner.style.color = `var(--ah-${t})`; return (getComputedStyle(inner).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number); };
    const soft = read('turn-soft'), text = theme === 'contrast' ? 7 : 4.5, mark = theme === 'contrast' ? 4.5 : 3;
    const pairs: Pair[] = [
      {label: 'otsikko (ink) pohjalla', value: ratio(read('ink'), soft), need: text},
      {label: 'teksti (ink-2) pohjalla', value: ratio(read('ink-2'), soft), need: text},
      {label: 'merkki (turn) pohjalla', value: ratio(read('turn'), soft), need: mark},
      {label: 'reuna (turn-line) pohjaa vasten', value: ratio(read('turn-line'), soft), need: mark},
      {label: 'reuna (turn-line) korttia (surface) vasten', value: ratio(read('turn-line'), read('surface')), need: mark},
    ];
    const steps = ['turn-soft', 'accent-soft', 'ok-soft', 'err-soft'].map((t) => ({token: t, hex: hex(read(t)), step: ratio(read(t), read('surface'))}));
    probe.remove();
    return {theme, name, soft: hex(soft), pairs, steps};
  });
}
const f2 = (n: number) => n.toFixed(2).replace('.', ',');

// ---------- page ----------
const NAMES = ['Rinnakkain', 'Nyt', 'Ehdotus'];
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark', 'contrast']) as 'light' | 'dark' | 'contrast';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));
const KIND: Record<Kind, string> = {komponentti: 'tuotantokomponentti', story: 'tuotantokomponentti storynsa propseilla', luokat: 'tuotannon luokat ja tuotannon kontrollit (komponentti vaatii elävän hostin)'};
const ticks = (text: string) => text.split('`').map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t));

function Pane({spec, side}: {spec: Spec; side: 'now' | 'after'}) {
  const inner = side === 'now' ? spec.render() : spec.after ? spec.after() : <Unify rules={spec.rules!}>{spec.render()}</Unify>;
  return (
    <figure className="pr-pane" data-pane={side} data-spec={spec.id} data-box={spec.box}>
      <figcaption><b>{side === 'now' ? 'Nyt' : 'Ehdotus'}</b> <code>{side === 'now' ? spec.box : spec.afterName}</code></figcaption>
      <div className="pr-specimen" data-crop={spec.crop ? '' : undefined} style={{maxWidth: spec.width, maxHeight: spec.crop}}><Guard><MemoryRouter>{inner}</MemoryRouter></Guard></div>
      {spec.crop ? <span className="pr-cropped">Näkymä jatkuu samanlaisena; leikattu tästä.</span> : null}
      <span className="pr-measured" />
    </figure>
  );
}
function Row({spec}: {spec: Spec}) {
  return (
    <article className="pr-row" data-testid={`row-${spec.id}`} data-misfit={spec.misfit ? '' : undefined}>
      <header><code className="pr-cls">{spec.name}</code><span className="pr-file">web/src/{spec.file} · {KIND[spec.kind]}</span></header>
      <div className="pr-pair"><Pane spec={spec} side="now" /><Pane spec={spec} side="after" /></div>
      {spec.note ? <p className="pr-note">{ticks(spec.note)}</p> : null}
      {spec.misfit ? <p className="pr-misfit" data-testid="misfit"><Icon name="warning" width={12} height={12} /> <span><b>Ei vielä sovi:</b> {ticks(spec.misfit)}</span></p> : null}
    </article>
  );
}
function TurnSoft({table}: {table: ThemeRow[] | null}) {
  return (
    <section className="pr-group" id="savy" data-testid="group-savy">
      <h2>Uusi token: <code>--ah-turn-soft</code></h2>
      <p className="pr-purpose">Varoituksen pehmeä pohja, samaa perhettä kuin <code>--ah-accent-soft</code>, <code>--ah-ok-soft</code> ja <code>--ah-err-soft</code>. Arvo on valittu niin, että se nousee kortin pinnasta saman askeleen kuin muut pehmeät pohjat, teksti ylittää tekstin rajan (4,5:1, korkeassa kontrastissa 7:1) ja merkki sekä tilan reuna merkin rajan (3:1, korkeassa kontrastissa 4,5:1). Luvut on laskettu tällä sivulla tokeneista.</p>
      <div className="pr-themes">
        {THEMES.map(([theme, name]) => {
          const row = table?.find((r) => r.theme === theme);
          return (
            <div key={theme} className="pr-theme-card" data-theme={theme} data-testid={`turn-soft-${theme}`}>
              <h3>{name} <code>{row?.soft ?? '…'}</code></h3>
              <Callout tone="warning" title={warnTitle} action={renew}>{warnText}</Callout>
              <table className="pr-contrast"><tbody>
                {row?.pairs.map((p) => <tr key={p.label} data-ok={p.value >= p.need ? '' : undefined}><th>{p.label}</th><td>{f2(p.value)}:1</td><td>{p.value >= p.need ? `≥ ${String(p.need).replace('.', ',')}` : `alle rajan ${String(p.need).replace('.', ',')}`}</td></tr>)}
              </tbody></table>
              <p className="pr-steps">Askel kortin pinnasta: {row?.steps.map((s) => `${s.token.replace('-soft', '')} ${f2(s.step)}`).join(' · ')}</p>
              <div className="pr-swatches">{(['info', 'ok', 'warning', 'danger'] as const).map((t) => <Callout key={t} tone={t}>{{info: 'Tiedoksi', ok: 'Onnistui', warning: 'Varoitus', danger: 'Virhe'}[t]}</Callout>)}</div>
            </div>
          );
        })}
      </div>
      <p className="pr-note">Vaalean teeman <code>--ah-turn</code> jää varoituksen pohjalla alle tekstin rajan (4,1:1), joten varoituksen otsikko on <code>--ah-ink</code> eikä sävyn väri; virheen otsikko pysyy virheen värissä kuten nyt.</p>
    </section>
  );
}

function App({mode}: {mode: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [sum, setSum] = useState<{stripesNow: number; stripesAfter: number; table: ThemeRow[]} | null>(null);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme === 'light' ? 'light' : 'dark'; }, [theme]);
  useEffect(() => {
    let live = true;
    (async () => {
      await document.fonts.ready; await new Promise((r) => setTimeout(r, 400));
      if (!live) return;
      const table = contrastTable();
      for (const r of table) for (const p of r.pairs) if (p.value < p.need) console.error(`--ah-turn-soft ${r.theme}: ${p.label} ${p.value.toFixed(2)} < ${p.need}`);
      setSum({...measureAll(), table});
    })();
    return () => { live = false; };
  }, [theme]);
  const rows = G.reduce((n, g) => n + g.specs.length, 0), misfits = G.reduce((n, g) => n + g.specs.filter((s) => s.misfit).length, 0);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({block: 'start'});
  return (
    <main className="pr-page" data-mode={mode} data-testid="showcase" data-ready={sum ? '' : undefined}>
      <header className="pr-head">
        <div className="pr-head-row">
          <h1>{title}</h1>
          <label className="pr-theme">Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option><option value="contrast">Korkea kontrasti</option></select></label>
        </div>
        <ul className="pr-lines" data-testid="direction-lines">
          <li><b>Nyt</b> (vasen): tuotannon komponentti sellaisenaan, sisällään ne kontrollit, joita se oikeasti kantaa.</li>
          <li><b>Ehdotus</b> (oikea): sama komponentti samoilla propseilla, laatikko vaihdettuna <code>Surface</code>ksi tai <code>Callout</code>iksi; sisältö ja kontrollit ovat tuotannon, koskematta.</li>
          <li>Valitsin alhaalla: <b>Rinnakkain</b>, pelkkä <b>Nyt</b> tai pelkkä <b>Ehdotus</b> täydessä leveydessä (näppäimet 1–3, eron näkee vilkuttamalla).</li>
        </ul>
        <section className="pr-summary" aria-label="Mikä muuttui kierroksesta 1">
          <h2>Kierroksen 1 vastaukset tässä</h2>
          <ul>
            <li><b>Varoitus</b> saa oman pohjansa: uusi <code>--ah-turn-soft</code> kolmelle teemalle, arvot ja kontrastit sivun lopussa.</li>
            <li><b>Valittu</b> kortti saa aksentin (reuna <code>accent-line</code>, pohja <code>accent-soft</code>); valintakortti ei ole navigaatiokohde.</li>
            <li><b>Huomio</b> on pelkkä <code>accent-line</code>-reuna; merkki ja sana kertovat syyn kuten nyt.</li>
            <li><b>Upotettu</b> pinta on yksi <code>sunken</code>.</li>
            <li><b>Tyhjä tila</b> ei ole tässä; se saa oman kierroksensa.</li>
          </ul>
          <p className="pr-counts"><span data-testid="count-rows">{rows}</span> tuotannon korttia ja huomautusta kontrolleineen · <span data-testid="count-misfits">{misfits}</span> ei vielä sovi (merkitty rivillä) · sivuraitoja tai inset-reunoja nyt <span data-testid="count-stripes-now">{sum?.stripesNow ?? '…'}</span>, ehdotuksessa <span data-testid="count-stripes-after">{sum?.stripesAfter ?? '…'}</span></p>
        </section>
        <nav className="pr-jump" aria-label="Ryhmät">
          {G.map((g) => <button key={g.id} type="button" data-jump={g.id} onClick={() => jump(g.id)}>{g.title}</button>)}
          <button type="button" data-jump="savy" onClick={() => jump('savy')}>--ah-turn-soft</button>
        </nav>
      </header>
      {G.map((g) => (
        <section className="pr-group" key={g.id} id={g.id} data-testid={`group-${g.id}`}>
          <h2>{g.title}</h2>
          <p className="pr-purpose">{g.purpose}</p>
          {g.specs.map((s) => <Row key={`${s.id}-${theme}`} spec={s} />)}
        </section>
      ))}
      <TurnSoft table={sum?.table ?? null} />
    </main>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// The picker clears the stage before drawing the next variant; here the
// variants are one page in three modes, so the clear is skipped and the page
// keeps its place while the mode changes.
const stageSink = {set innerHTML(view: ReactNode) { if (view !== '') flushSync(() => reactRoot.render(view)); }};
const variants = NAMES.map((_, mode) => () => <App mode={mode} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
