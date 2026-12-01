import {type ReactNode, useEffect, useLayoutEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/WarningBanner.css';
import '../../../../web/src/components/Integrations.css';
import '../../../../web/src/components/OwnMachines.css';
import '../../../../web/src/components/RiskyFeatures.css';
import '../../../../web/src/components/OnboardingSettings.css';
import '../../../../web/src/components/SiteKeySettings.css';
import '../../../../web/src/components/ExperimentalFeatures.css';
import '../../../../web/src/components/HomeWorkspaces.css';
import '../../../../web/src/components/Multiplayer.css';
import '../../../../web/src/components/ServerBrowser.css';
import '../../../../web/src/components/TurnChanges.css';
import '../../../../web/src/components/WorkspaceStrip.css';
import '../../../../web/src/components/Spinoffs.css';
import '../../../../web/src/components/ExplainMode.css';
import '../../../../web/src/components/EditorSplit.css';
import '../../../../web/src/components/TerminalPanel.css';
import '../../../../web/src/components/EditorReplaceNote.css';
import '../../../../web/src/components/ContextView.css';
import '../../../../web/src/components/composer/composer.css';
import '../../../../web/src/components/BackgroundStrip.css';
import '../../../../web/src/components/WorkspaceTrash.css';
import '../../../../web/src/components/InstructionsEditor.css';
import '../../../../web/src/components/YamlPreview.css';
import '../../../../web/src/components/ReplyQuote.css';
import '../../../../web/src/components/ConversationLink.css';
import '../../../../web/src/components/AgentMessage.css';
import '../../../../web/src/components/AgentResources.css';
import '../../../../web/src/components/ServerIntegrations.css';
import '../../../../web/src/components/AppleIntegration.css';
import '../../../../web/src/components/MicrosoftOrganisations.css';
import '../../../../web/src/components/ClonePage.css';
import '../../../../web/src/app/SoundSettings.css';
import '../../../../web/src/app/StorageBreakdown.css';
import '../../../../web/src/app/WebSearchSettings.css';
import onboarding from '../../../../web/src/components/OnboardingFrame.module.css';
import {Icon} from '../../../../web/src/components/Icon';
import {InlineNotice} from '../../../../web/src/components/Status';
import {WarningBannerView} from '../../../../web/src/components/WarningBanner';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import './round.css';

// design-instructions-quality, Pinnat ja huomautukset, kierros 1 (Jari
// 1.12.2026: before unifying the cards and notes, show what all of them are
// and what they would become). A showcase, not a choice between layouts, so
// there is no picker: one page, each group of production boxes by purpose
// on the left, the proposed Surface/Callout rendering the same content on
// the right.
//
// The left side is production as it ships: production's own CSS files are
// imported unchanged and every specimen uses the production class names (and
// the ancestors a rule needs), and WarningBanner and InlineNotice are the
// production components. The measured line under each specimen is read from
// the browser (getComputedStyle), with colours named by the token whose value
// they match, so the numbers in the summary are the page's own, not a copy.
// The right side is the proposal in round.css (.pr-surface, .pr-callout),
// tokens only, without a decorative side stripe. inventory.mjs lists the production rules this was drawn from.

setPersonalLanguage('fi');
const noop = () => {};

type Spec = {file: string; cls: string; node: ReactNode; misfit?: string; stripe?: boolean};
type After = {name: string; node: ReactNode};
type Group = {id: string; title: string; purpose: string; now: Spec[]; after: After[]; note?: string};

// ---------- the proposal ----------
function Surface({level = 'card', pad = 'card', state, children}: {level?: 'card' | 'sunken' | 'floating'; pad?: 'card' | 'row' | 'none'; state?: 'selected' | 'attention'; children: ReactNode}) {
  return <div className="pr-surface" data-level={level} data-pad={pad} data-state={state} data-proposal="">{children}</div>;
}
const toneIcon = {neutral: 'info', info: 'info', ok: 'check', warning: 'warning', danger: 'warning'} as const;
function Callout({tone, title, action, children}: {tone: 'neutral' | 'info' | 'ok' | 'warning' | 'danger'; title?: string; action?: ReactNode; children?: ReactNode}) {
  return (
    <div className="pr-callout" data-tone={tone} data-proposal="" role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="pr-callout-mark" aria-hidden="true"><Icon name={toneIcon[tone]} width={14} height={14} /></span>
      <div className="pr-callout-body">{title ? <strong>{title}</strong> : null}{children ? <p>{children}</p> : null}</div>
      {action ? <div className="pr-callout-action">{action}</div> : null}
    </div>
  );
}

// ---------- shared content ----------
const Row = ({label, sub, value}: {label: string; sub?: string; value: string}) => (
  <div className="s-row"><div className="s-lbl"><span>{label}</span>{sub ? <small className="s-sub">{sub}</small> : null}</div><div className="s-val">{value}</div></div>
);
const settingsBody = <><Row label="Ääni valmiista vastauksesta" sub="Soi, kun agentti vastaa" value="Päällä" /><Row label="Hiljaiset tunnit" value="22–7" /></>;
const contentBody = <><strong className="pr-k-title">mittausraportit</strong><p className="pr-k-line">Kaavio piirretty uudelleen; seuraavaksi viikon vertailu.</p></>;
const action = <ControlButton role="row" variant="secondary" onPress={noop}>Yhdistä uudelleen</ControlButton>;
const infoTitle = 'Yhteys palvelimen Giteaan';
const infoText = 'Repot haetaan Giteasta tämän palvelimen kautta.';
const warnTitle = 'Avain vanhenee 3 päivän päästä';
const warnText = 'Uusi avain, jotta agentti saa yhä hakea repoja.';
const errTitle = 'Gitea-yhteys katkesi';
const errText = 'Repoja ei voi hakea ennen kuin yhteys palautuu.';
const okText = 'Yhteys palautui.';
const emptyText = 'Roskakori on tyhjä.';

// ---------- groups ----------
const G: Group[] = [
  {
    id: 'asetus', title: 'Asetuskortti', purpose: 'Asetus- ja ylläpitosivun kortti, jonka sisällä on nimi–arvo-rivejä tai lomake.',
    now: [
      {file: 'components/Settings.css:61', cls: '.s-card', node: <div className="s-card">{settingsBody}</div>},
      {file: 'components/OwnMachines.css:2', cls: '.s-card.om-card', node: <div className="s-card om-card">{settingsBody}</div>},
      {file: 'components/AccountKeys.css:2', cls: '.s-card.ak-card', node: <div className="s-card ak-card">{settingsBody}</div>},
      {file: 'app/StorageBreakdown.css:2', cls: '.s-card.ah-sb-card', node: <div className="s-card ah-sb-card">{contentBody}</div>},
      {file: 'components/OnboardingSettings.css:153', cls: '.s-card.ob-cfg-card', node: <div className="s-card ob-cfg-card">{contentBody}</div>},
      {file: 'components/ExperimentalFeatures.css:3', cls: '.ex-card', node: <div className="ex-card">{settingsBody}</div>},
      {file: 'components/Integrations.css:210', cls: '.ig-card', node: <div className="ig-card">{settingsBody}</div>},
      {file: 'components/components.css:371, 1877', cls: '.ah-account-panel', node: <div className="ah-account-panel">{contentBody}</div>},
    ],
    after: [
      {name: 'Surface · card · pad none (rivit tuovat täytteen)', node: <Surface pad="none">{settingsBody}</Surface>},
      {name: 'Surface · card · pad card', node: <Surface>{contentBody}</Surface>},
    ],
    note: 'Seitsemän luokkaa on sama `.s-card` eri täytteellä; `.ah-account-panel`issa kaksi sääntöä kiistelee kulmasta (10 → 8 px).',
  },
  {
    id: 'sisalto', title: 'Sisältökortti', purpose: 'Listan tai ruudukon kortti, joka kantaa yhden asian: keskustelun, työtilan, prosessin, katsauksen.',
    now: [
      {file: 'components/HomeWorkspaces.css:61', cls: '.ah-home-card', node: <div className="ah-home-card">{contentBody}</div>},
      {file: 'components/Multiplayer.css:93', cls: '.ah-mp-card', node: <div className="ah-mp-card">{contentBody}</div>},
      {file: 'components/components.css:5325', cls: '.ah-rest-card', node: <div className="ah-rest-card">{contentBody}</div>},
      {file: 'components/TurnChanges.css:11', cls: '.ah-turn-changes.sb-card', node: <div className="ah-turn-changes sb-card"><div className="pr-pad">{contentBody}</div></div>},
      {file: 'components/Spinoffs.css:84', cls: '.ah-worker-termcard', node: <div className="ah-worker-termcard"><div className="pr-pad">{contentBody}</div></div>},
      {file: 'components/components.css:1314', cls: '.ah-recap', node: <div className="ah-recap">{contentBody}</div>},
      {file: 'components/WorkspaceStrip.css:302', cls: '.ws-card', node: <div className="ws-card"><div className="pr-pad">{contentBody}</div></div>},
      {file: 'components/YamlPreview.css:75', cls: '.ah-yaml-card', node: <div className="ah-yaml-card">{contentBody}</div>, misfit: 'Reuna on `inset`-varjo eikä border; ehdotuksessa reuna on aina border.'},
      {file: 'components/OnboardingFrame.module.css:123', cls: '.card (CSS-moduuli)', node: <div className={onboarding.card}>{contentBody}</div>, misfit: 'Käyttöönoton kehyksen pääpinta (26 px, kulma 12): sivun runko, ei kortti. Jää kehyksen omaksi.'},
      {file: 'components/AgentMessage.css:37', cls: '.ah-agent-letter', node: <ul className="ah-feed pr-plain"><li><div className="ah-message ah-agent-letter">{contentBody}</div></li></ul>, misfit: 'Keskustelun kupla: oma esityskielensä (Agentin vuoro), ei Surface.'},
    ],
    after: [{name: 'Surface · card · pad card', node: <Surface>{contentBody}</Surface>}],
    note: 'Reunassa on kolme sävyä (line, line-strong, surface-2-pohja), kulmia kaksi (8 ja 10 px) ja täytteitä viisi.',
  },
  {
    id: 'upotettu', title: 'Upotettu pinta', purpose: 'Pinta toisen pinnan sisällä: lainaus, tuloste, erittely, pääteikkunan runko.',
    now: [
      {file: 'components/ReplyQuote.css:16', cls: '.ah-reply-quote', node: <div className="ah-reply-quote">{contentBody}</div>},
      {file: 'components/ConversationLink.css:8', cls: '.ah-reply-quote.ah-link-card', node: <div className="ah-reply-quote ah-link-card">{contentBody}</div>, misfit: 'Linkkikortti nostaa reunan aksenttiväriin ilman tilaa; ehdotuksessa linkki on sisällössä, ei reunassa.'},
      {file: 'app/StorageBreakdown.css:240', cls: '.ah-sb-details-panel', node: <div className="ah-sb-details-panel">{contentBody}</div>},
      {file: 'components/ContextView.css:75', cls: '.ah-cv-bar-note', node: <div className="ah-cv-bar-note">Tiivistetään keskustelua…</div>},
      {file: 'components/Spinoffs.css:109', cls: '.ah-worker-termcard-body', node: <div className="ah-worker-termcard-body pr-pad"><code>$ npm test</code></div>},
    ],
    after: [{name: 'Surface · sunken · pad row', node: <Surface level="sunken" pad="row">{contentBody}</Surface>}],
    note: 'Pohjana on vuorotellen sunken, surface-2 ja surface; `.ah-cv-bar-note` on upotettu pinta, vaikka nimi sanoo huomautus.',
  },
  {
    id: 'kelluva', title: 'Kelluva pinta', purpose: 'Muun sisällön päällä leijuva kortti: selitys, editorin ilmoitus, päätteen ilmoitus.',
    now: [
      {file: 'components/ExplainMode.css:190', cls: '.ah-explain-card', node: <div className="ah-explain-card pr-static">{contentBody}</div>},
      {file: 'components/EditorSplit.css:123', cls: '.ah-editor-note', node: <div className="ah-editor-note pr-static">{contentBody}</div>},
      {file: 'components/TerminalPanel.css:272', cls: '.ah-terminal-notice', node: <div className="ah-terminal-notice pr-static">{contentBody}</div>},
      {file: 'components/ServerBrowser.css:412', cls: '.sb-canvas-hint', node: <div className="sb-canvas-hint pr-static">Vedä siirtääksesi</div>, misfit: 'Pilleri osoittimen vieressä: vihje/siru, ei Surface.'},
      {file: 'components/ServerBrowser.css:554', cls: '.sb-ime-note', node: <div className="sb-ime-note pr-static">Kirjoitus menee sivulle</div>, misfit: 'Pilleri osoittimen vieressä: vihje/siru, ei Surface.'},
    ],
    after: [{name: 'Surface · floating · pad card', node: <Surface level="floating">{contentBody}</Surface>}],
    note: 'Kolme varjoa (float, menu ja kiinnitetyn selityksen dialog) ja kolme reunaa; ehdotuksessa kelluvalla on yksi varjo.',
  },
  {
    id: 'valittu', title: 'Valittu ja huomiota vaativa', purpose: 'Kortti, joka on valittu tai jolla on uutta tai kysyttävää.',
    now: [
      {file: 'components/WorkspaceStrip.css:313', cls: '.ws-card[data-checked]', node: <div className="ws-card" data-checked=""><div className="pr-pad">{contentBody}</div></div>, misfit: 'Reuna on tuplattu `inset`-varjolla (1 px reuna + 1 px varjo = 2 px).'},
      {file: 'components/HomeWorkspaces.css:72', cls: '.ah-home-card-new', node: <div className="ah-home-card ah-home-card-new">{contentBody}</div>},
      {file: 'components/Multiplayer.css:100', cls: '.ah-mp-card[data-tone=attention]', node: <div className="ah-mp-card" data-tone="attention">{contentBody}</div>},
      {file: 'components/ServerBrowser.css:115', cls: '.sb-card[data-state=ask]', node: <div className="ah-turn-changes sb-card" data-state="ask"><div className="pr-pad">{contentBody}</div></div>},
      {file: 'components/ServerBrowser.css:124', cls: '.sb-card[data-state=control]', node: <div className="ah-turn-changes sb-card" data-state="control"><div className="pr-pad">{contentBody}</div></div>, stripe: true, misfit: 'Koristeellinen sivuraita (`inset 3px 0 0`), jota design.md neuvoo välttämään: ohjaus ei kanna tietoa, jota merkki ja sana eivät jo kerro. Ehdotuksessa pinta on attention.'},
      {file: 'components/ExplainMode.css:393', cls: '.ah-explain-card[data-pinned]', node: <div className="ah-explain-card pr-static" data-pinned="">{contentBody}</div>},
    ],
    after: [
      {name: 'Surface · state selected', node: <Surface state="selected">{contentBody}</Surface>},
      {name: 'Surface · state attention', node: <Surface state="attention">{contentBody}</Surface>},
    ],
    note: 'Huomion reuna on nyt joko accent tai accent-line; valinta on ainoa, jolla on pehmeä pohja.',
  },
  {
    id: 'tiedote', title: 'Tiedote', purpose: 'Neutraali tai tiedottava huomautus sisällön seassa: mitä tapahtuu tai mitä kannattaa tietää.',
    now: [
      {file: 'components/WarningBanner.css:3', cls: 'WarningBanner tone neutral', node: <WarningBannerView tone="neutral" title={infoTitle}>{infoText}</WarningBannerView>},
      {file: 'components/WarningBanner.css:64', cls: 'WarningBanner tone progress', node: <WarningBannerView tone="progress">Yritetään yhteyttä uudelleen…</WarningBannerView>},
      {file: 'components/components.css:611, 623', cls: 'InlineNotice tone info (.ah-notice.ah-tone-info)', node: <InlineNotice tone="info" title={infoTitle} description={infoText} />},
      {file: 'components/components.css:611', cls: 'InlineNotice tone neutral', node: <InlineNotice tone="neutral" title={infoTitle} description={infoText} />},
      {file: 'components/OnboardingSettings.css:51', cls: '.ob-notice', node: <div className="ob-notice"><strong>{infoTitle}</strong><p>{infoText}</p></div>},
      {file: 'components/SiteKeySettings.css:59', cls: '.sk-notice', node: <div className="sk-notice"><strong>{infoTitle}</strong><p>{infoText}</p></div>},
      {file: 'components/Integrations.css:116, 129', cls: '.ig-notice', node: <div className="ig-notice">{infoText}</div>},
      {file: 'components/OwnMachines.css:91', cls: '.om-note', node: <div className="om-note">{infoText}</div>},
      {file: 'app/SoundSettings.css:167', cls: '.ss-note', node: <div className="ss-note">{infoText}</div>},
      {file: 'components/WorkspaceStrip.css:285', cls: '.ws-picker-note', node: <div className="ws-picker-note">{infoText}</div>},
      {file: 'components/BackgroundStrip.css:346', cls: '.ah-bg-note', node: <div className="ah-bg-note">{infoText}</div>},
      {file: 'components/composer/composer.css:1184', cls: '.ah-dictation-note', node: <div className="ah-dictation-note">Sanelu päättyy minuutin päästä.</div>},
      {file: 'components/EditorSplit.css:230', cls: '.ah-editor-workspace-warning', node: <p className="ah-editor-workspace-warning">Tiedosto on toisen työtilan sisällä.</p>, misfit: 'Paneelin yläreunan nauha (vain alareuna): kuuluu WarningBannerin page-sijoitukseen, ei Calloutiin.'},
    ],
    after: [
      {name: 'Callout · neutral', node: <Callout tone="neutral" title={infoTitle}>{infoText}</Callout>},
      {name: 'Callout · info', node: <Callout tone="info" title={infoTitle}>{infoText}</Callout>},
      {name: 'Callout · neutral, yksi rivi', node: <Callout tone="neutral">{infoText}</Callout>},
    ],
    note: '`.ob-notice` ja `.sk-notice` ovat sama sääntö kahdesti; neljällä huomautuksella ei ole reunaa lainkaan, ja täytteitä on seitsemän.',
  },
  {
    id: 'varoitus', title: 'Varoitus', purpose: 'Jokin on menossa pieleen tai vaatii pian toimia, mutta toimii vielä.',
    now: [
      {file: 'components/components.css:627', cls: 'InlineNotice tone warning', node: <InlineNotice tone="warning" title={warnTitle} description={warnText} />},
      {file: 'components/RiskyFeatures.css:70', cls: '.rk-warn', node: <div className="rk-warn"><strong>{warnTitle}</strong> {warnText}</div>, misfit: 'Varoitus piirretään virheen sävyllä (err-line, err-soft).'},
      {file: 'components/Integrations.css:116', cls: '.ig-warn', node: <div className="ig-warn">{warnText}</div>, misfit: 'Virheen reuna (err-line) upotetulla pohjalla: ei vastaa mitään sävyä.'},
      {file: 'components/ServerIntegrations.css:191', cls: '.si-warn', node: <p className="si-warn"><Icon name="warning" width={14} height={14} /><span>{warnText}</span></p>, misfit: 'Kuvake ja teksti ilman laatikkoa: tilarivi (study, ehdotus 6), ei Callout.'},
      {file: 'components/AppleIntegration.css:83', cls: '.ap-warn', node: <p className="ap-warn"><Icon name="warning" width={14} height={14} /><span>{warnText}</span></p>, misfit: 'Kuvake ja teksti ilman laatikkoa: tilarivi, ei Callout.'},
      {file: 'app/WebSearchSettings.css:19', cls: '.ws-warn', node: <p className="ws-warn"><Icon name="warning" width={14} height={14} /><span>{warnText}</span></p>, misfit: 'Kuvake ja teksti ilman laatikkoa: tilarivi, ei Callout.'},
      {file: 'components/AgentResources.css:349', cls: '.ar-warn', node: <span className="ar-warn">vanhenee pian</span>, misfit: 'Pilleri: siru (study, ehdotus 6), ei Callout.'},
    ],
    after: [
      {name: 'Callout · warning', node: <Callout tone="warning" title={warnTitle} action={<ControlButton role="row" variant="secondary" onPress={noop}>Uusi avain</ControlButton>}>{warnText}</Callout>},
    ],
    note: 'Varoitusta ei ole omana sävynään: se on vuorotellen vuoron väri, virheen väri tai pelkkä harmaa. Yhteisessä WarningBannerissa sitä ei ole lainkaan.',
  },
  {
    id: 'virhe', title: 'Virhe', purpose: 'Jokin, jonka varassa käyttäjä on, ei toimi ennen kuin hän tai palvelin tekee jotain.',
    now: [
      {file: 'components/WarningBanner.css:67', cls: 'WarningBanner tone danger', node: <WarningBannerView tone="danger" title={errTitle} actions={action}>{errText}</WarningBannerView>},
      {file: 'components/components.css:631', cls: 'InlineNotice tone danger', node: <InlineNotice tone="danger" title={errTitle} description={errText} />},
      {file: 'components/OnboardingSettings.css:59', cls: '.ob-notice.ob-notice-error', node: <div className="ob-notice ob-notice-error"><strong>{errTitle}</strong><p>{errText}</p></div>},
      {file: 'components/OwnMachines.css:99', cls: '.om-note.om-err', node: <div className="om-note om-err">{errText}</div>},
      {file: 'components/Integrations.css:851', cls: '.ig-gitea-error', node: <div className="ig-gitea-error">{errText}</div>},
      {file: 'components/EditorReplaceNote.css:1', cls: '.ah-replace-note', node: <div className="ah-replace-note"><strong>{errTitle}</strong><p>{errText}</p></div>},
      {file: 'components/composer/composer.css:1212', cls: '.ah-dictation-note.urgent', node: <div className="ah-dictation-note urgent">Sanelu päättyy 10 sekunnin päästä.</div>},
      {file: 'components/components.css:611', cls: '.ah-error-summary', node: <div className="ah-error-summary ah-tone-danger"><strong>{errTitle}</strong><p>{errText}</p></div>},
      {file: 'components/MicrosoftOrganisations.css:43', cls: '.mo-problem', node: <p className="mo-problem"><Icon name="warning" width={14} height={14} /><span>{errText}</span></p>, misfit: 'Kuvake ja teksti ilman laatikkoa: kentän tai rivin virheteksti, ei Callout.'},
      {file: 'components/ClonePage.css:372', cls: '.ah-clone-problem', node: <p className="ah-clone-problem">{errText}</p>, misfit: 'Punainen tekstirivi kentän alla: kentän virhe, ei Callout.'},
    ],
    after: [
      {name: 'Callout · danger', node: <Callout tone="danger" title={errTitle} action={action}>{errText}</Callout>},
    ],
    note: 'Viisi eri virhelaatikkoa: reuna err-line, err tai currentColor; pohja err-soft, surface-2, surface tai ei mitään.',
  },
  {
    id: 'onnistui', title: 'Onnistui', purpose: 'Vika korjaantui tai toiminto onnistui; näkyy hetken.',
    now: [
      {file: 'components/WarningBanner.css:75', cls: 'WarningBanner tone success', node: <WarningBannerView tone="success">{okText}</WarningBannerView>},
      {file: 'components/components.css:597, 611', cls: 'InlineNotice tone success', node: <InlineNotice tone="success" title={okText} />},
      {file: 'components/OwnMachines.css:102', cls: '.om-note.om-ok', node: <div className="om-note om-ok">{okText}</div>},
      {file: 'components/composer/composer.css:1108', cls: '.ah-dictation-notice.success', node: <div className="ah-dictation-notice success">Sanelu tallennettu.</div>},
    ],
    after: [{name: 'Callout · ok', node: <Callout tone="ok">{okText}</Callout>}],
  },
  {
    id: 'tyhja', title: 'Tyhjä tila', purpose: 'Paikka, jossa ei vielä ole mitään näytettävää.',
    now: [
      {file: 'components/WorkspaceTrash.css:304', cls: '.ah-trash-empty', node: <div className="ah-trash-empty">{emptyText}</div>, misfit: 'Katkoviivareuna: design.md varaa katkoviivan epävarmalle ja vain luku -tilalle.'},
      {file: 'components/InstructionsEditor.css:36', cls: '.ie-empty', node: <div className="ie-empty">{emptyText}</div>},
      {file: 'components/TerminalPanel.css:295', cls: '.ah-terminal-empty', node: <div className="ah-terminal-empty"><p>Ei päätettä</p><p className="ah-terminal-sub">Avaa pääte työtilan hakemistoon.</p></div>},
      {file: 'components/components.css (ah-archive-empty ym.)', cls: 'harmaa tekstirivi', node: <p className="pr-muted">{emptyText}</p>},
    ],
    after: [
      {name: 'Surface · sunken · pad card', node: <Surface level="sunken"><p className="pr-muted pr-m0">{emptyText}</p></Surface>},
          ],
    note: 'Tyhjän tilan oma komponentti on selvityksen ehdotus 8 (EmptyState); tässä vain sen pinta. Harmaa tekstirivi ilman pintaa jää ennalleen.',
  },
];

const EXCLUDED = [
  ['.ah-checkbox-box, .ah-stepper-box, .ah-cbox', 'kontrollin osia (valintaruutu, stepperi, kirjoituskenttä), eivät pintoja'],
  ['.dl-qrbox', 'QR-koodin valkoinen pohja kuuluu koodille kaikissa teemoissa'],
  ['.ml-panel, .ah-wake-card, .ah-bell-panel, .ah-gs-panel', 'reunattomia: sisältö on jo valikon tai paneelin sisällä'],
  ['.ah-message (kuplat)', 'keskustelun esityskieli (Agentin vuoro)'],
  ['.ah-trash-chip.warn, .ah-clone-chip-warn, .ig-tone-*', 'siruja ja avatareja (selvityksen ehdotus 6)'],
  ['.ah-sb-warnline', 'tallennusmittarin rajaviiva palkissa, ei laatikon raita'],
  ['.ah-demo-banner, .ah-warning-page', 'sivun yläreunan nauha: WarningBanner page-sijoituksessa jää ennalleen'],
];

// ---------- measurement ----------
const TOKENS = ['surface', 'surface-2', 'sunken', 'bg', 'line', 'line-soft', 'line-strong', 'control-line', 'accent', 'accent-line', 'accent-soft', 'err', 'err-line', 'err-soft', 'ok', 'ok-line', 'ok-soft', 'turn', 'turn-line', 'ink', 'ink-2', 'muted'];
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
type Measure = {bg: string; border: string; radius: string; pad: string; shadow: string; stripe: boolean};
function measure(el: Element, map: Map<string, string>): Measure {
  const c = getComputedStyle(el);
  const name = (v: string) => (v === 'rgba(0, 0, 0, 0)' || v === 'transparent' ? 'ei' : map.get(v) ?? (v.startsWith('color(') ? 'turn 9 % surfacessa (uusi)' : v));
  const bw = ['Top', 'Right', 'Bottom', 'Left'].map((s) => (c.getPropertyValue(`border-${s.toLowerCase()}-style`) === 'none' ? 0 : parseFloat(c.getPropertyValue(`border-${s.toLowerCase()}-width`))));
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
  return {bg: name(c.backgroundColor), border, radius, pad, shadow, stripe};
}
const fmt = (m: Measure) => `pohja ${m.bg} · reuna ${m.border} · kulma ${m.radius} · täyte ${m.pad}${m.shadow !== 'ei' ? ` · varjo ${m.shadow}` : ''}`;

function boxOf(el: Element): Element {
  // The specimen root, or the production box inside a wrapper the rule needs.
  return (el.querySelector('[data-box]') ?? el.firstElementChild) as Element;
}

type Summary = {now: number; after: number; dims: {label: string; now: string[]; after: string[]}[]; stripes: number; misfits: number};

function measureAll(): Summary {
  const map = tokenMap();
  const all = (side: string) => [...document.querySelectorAll(`[data-side="${side}"] .pr-specimen`)].map((s) => {
    let box = boxOf(s);
    if (box.matches('ul.ah-feed')) box = box.querySelector('.ah-message') as Element;
    const m = measure(box, map);
    const out = s.parentElement?.querySelector('.pr-measured');
    if (out) out.textContent = fmt(m);
    return {m, misfit: s.parentElement?.hasAttribute('data-misfit')};
  });
  const now = all('now'), after = all('after');
  const fit = now.filter((x) => !x.misfit).map((x) => x.m);
  const am = after.map((x) => x.m);
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const dims = [
    {label: 'Pohjat', k: 'bg' as const}, {label: 'Reunat', k: 'border' as const}, {label: 'Kulmat', k: 'radius' as const},
    {label: 'Täytteet', k: 'pad' as const}, {label: 'Varjot', k: 'shadow' as const},
  ].map(({label, k}) => ({label, now: uniq(fit.map((m) => m[k])), after: uniq(am.map((m) => m[k]))}));
  const variant = (m: Measure) => `${m.bg}|${m.border}|${m.radius}|${m.pad}|${m.shadow}`;
  return {now: new Set(now.map((x) => variant(x.m))).size, after: new Set(am.map(variant)).size, dims, stripes: now.filter((x) => x.m.stripe).length, misfits: now.filter((x) => x.misfit).length};
}

// ---------- page ----------
const ticks = (text: string) => text.split('`').map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t));
function SpecimenNow({s}: {s: Spec}) {
  return (
    <figure className="pr-tile" data-misfit={s.misfit ? '' : undefined} data-stripe={s.stripe ? '' : undefined} data-testid="specimen-now">
      <div className="pr-specimen">{s.node}</div>
      <figcaption>
        <code className="pr-cls">{s.cls}</code>
        <span className="pr-file">web/src/{s.file}</span>
        <span className="pr-measured" />
        {s.misfit ? <span className="pr-misfit"><Icon name="warning" width={12} height={12} /> <span>{ticks(s.misfit)}</span></span> : null}
      </figcaption>
    </figure>
  );
}
function SpecimenAfter({a}: {a: After}) {
  return (
    <figure className="pr-tile" data-testid="specimen-after">
      <div className="pr-specimen">{a.node}</div>
      <figcaption><code className="pr-cls">{a.name}</code><span className="pr-measured" /></figcaption>
    </figure>
  );
}

function Page() {
  const [theme, setTheme] = useState(initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [sum, setSum] = useState<Summary | null>(null);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { const id = requestAnimationFrame(() => setSum(measureAll())); return () => cancelAnimationFrame(id); }, [theme]);
  const nowCount = G.reduce((n, g) => n + g.now.length, 0);
  return (
    <main className="pr-page" data-testid="showcase" data-ready={sum ? '' : undefined}>
      <header className="pr-head">
        <div className="pr-head-row">
          <h1>Pinnat ja huomautukset · kierros 1</h1>
          <div className="pr-theme" role="group" aria-label="Teema">
            {(['light', 'dark'] as const).map((t) => <button key={t} type="button" data-theme-choice={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>{t === 'light' ? 'Päivä' : 'Yö'}</button>)}
          </div>
        </div>
        <ul className="pr-lines" data-testid="direction-lines">
          <li><b>Nyt</b> (vasen palsta): tuotannon kortit ja huomautukset sellaisinaan, tuotannon omalla CSS:llä; alla tiedosto, luokka ja selaimen mittaama pohja, reuna, kulma ja täyte.</li>
          <li><b>Ehdotus</b> (oikea palsta): sama sisältö kahdella komponentilla, <code>Surface</code> (taso card, sunken tai floating; täyte card, row tai none; tila selected tai attention) ja <code>Callout</code> (sävy neutral, info, ok, warning tai danger).</li>
        </ul>
        <section className="pr-summary" data-testid="summary" aria-label="Yhteenveto">
          <div className="pr-big"><span data-testid="count-now">{sum?.now ?? '…'}</span><small>erilaista pintaa nyt ({nowCount} näytettä, joista {sum?.misfits ?? '…'} ei sovi ehdotukseen)</small></div>
          <div className="pr-big"><span data-testid="count-after">{sum?.after ?? '…'}</span><small>ehdotuksen jälkeen: kaksi komponenttia, Surface (3 tasoa, 3 täytettä, 2 tilaa) ja Callout (5 sävyä)</small></div>
          <div className="pr-big"><span data-testid="count-stripes">{sum?.stripes ?? '…'}</span><small>sivuraitaa tai inset-varjolla piirrettyä reunaa nyt, 0 ehdotuksessa</small></div>
          <table className="pr-dims">
            <thead><tr><th>Mikä katoaa</th><th>Nyt (sopivat näytteet)</th><th>Ehdotus</th></tr></thead>
            <tbody>{sum?.dims.map((d) => <tr key={d.label}><th>{d.label}</th><td>{d.now.length}: {d.now.join(', ')}</td><td>{d.after.length}: {d.after.join(', ')}</td></tr>)}</tbody>
          </table>
          <p className="pr-src">Tuotannossa on 44 kortti-, paneeli- ja laatikkoluokkaa ja noin 40 omaa huomautusluokkaa; <code>inventory.mjs</code> listaa niistä laatikon piirtävät säännöt (41 + 62). Tämä sivu näyttää jokaisen, jolla on oma ulkoasu; saman säännön toistot ja tilat on yhdistetty.</p>
        </section>
      </header>
      {G.map((g) => (
        <section className="pr-group" key={g.id} id={g.id} data-testid={`group-${g.id}`}>
          <h2>{g.title} <small>{g.now.length} nyt → {g.after.length}</small></h2>
          <p className="pr-purpose">{g.purpose}{g.note ? <> {ticks(g.note)}</> : null}</p>
          <div className="pr-cols">
            <div className="pr-now" data-side="now"><h3>Nyt</h3><div className="pr-grid">{g.now.map((s) => <SpecimenNow key={s.cls} s={s} />)}</div></div>
            <div className="pr-after" data-side="after"><h3>Ehdotus</h3><div className="pr-stack">{g.after.map((a) => <SpecimenAfter key={a.name} a={a} />)}</div></div>
          </div>
        </section>
      ))}
      <section className="pr-group" data-testid="excluded">
        <h2>Ei tässä inventaariossa</h2>
        <p className="pr-purpose">Haku löytää myös nämä, mutta ne eivät ole kortteja eivätkä huomautuksia:</p>
        <ul className="pr-excluded">{EXCLUDED.map(([c, why]) => <li key={c}><code>{c}</code>: {why}</li>)}</ul>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<Page />);
