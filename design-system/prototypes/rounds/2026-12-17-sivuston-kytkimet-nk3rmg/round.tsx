import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { SectionCard, SectionLead } from "../../../../web/src/components/ServerSection";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Callout } from "../../../../web/src/components/Callout";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  declared, effects, initial, isNarrowed, levelIndex, levelName, levels, meta, msAbove, presets,
  providerName, providers, usage, valueText,
  type Key, type Level, type ProviderId, type Rules, type Source,
} from "./rules";
import "./round.css";

export const title = "Sivuston kytkimet · Mitä ihmiset ja agentit saavat käyttää";
export const check = {
  ready: "#as-admin",
  clicks: [
    ["#sw-mail", "#confirm", "#sw-own", "#cancel", "#ms-edit", "#ms-read", "#confirm", "#ai-edit", "#ai-moonshot", "#ai-save", "#confirm", "#lock", "#as-person", "#ms-change", "#as-admin"],
    ["#nav-integraatiot", "#sw-mail", "#confirm", "#ms-edit", "#ms-nosend", "#confirm", "#nav-palvelin", "#sw-read", "#confirm", "#ai-edit", "#ai-google", "#ai-save", "#confirm", "#as-person"],
    ["#edit-set", "#preset-rajattu", "#review", "#apply", "#as-person", "#as-admin", "#edit-set", "#sw-mail", "#review", "#back-edit", "#discard"],
  ],
};
const names = ["Säännöt", "Paikallaan", "Sääntöjoukko"];

const keys: Key[] = ["mail", "own", "ms", "ai", "read"];
const BY = "Aino Virtanen";
const fileKey: Partial<Record<Key, string>> = { read: "rules.read_page", ms: "rules.microsoft.max_level" };

type Pending = { k: Key; next: Rules; eff: string[] };
type Ctx = {
  values: Rules;
  src: Record<Key, Source>;
  locked: boolean;
  change: (k: Key, next: Rules) => void;
  pending?: Pending;
  confirm?: () => void;
  cancel?: () => void;
  open: Key | null;
  setOpen: (k: Key | null) => void;
  /** Draft rows show what changed instead of who changed it. */
  draft?: Rules;
  base?: Rules;
};

const isLocked = (c: Ctx, k: Key) => c.locked && k in declared;

/* ---------- Pieces shared by every direction ---------- */

function Switch({ k, on, onFlip, disabled }: { k: Key; on: boolean; onFlip: () => void; disabled?: boolean }) {
  return (
    <span className="rs-switchwrap">
      <span className="rs-state" aria-hidden="true">{on ? "Käytössä" : "Ei käytössä"}</span>
      <button
        type="button"
        role="switch"
        id={`sw-${k}`}
        aria-checked={on}
        aria-label={meta[k].label}
        className="rs-switch"
        disabled={disabled}
        onClick={onFlip}
      >
        <span className="rs-knob" />
      </button>
    </span>
  );
}

function sourceLine(c: Ctx, k: Key): ReactNode {
  if (isLocked(c, k))
    return <><Icon name="lock" width={12} height={12} /> Asetettu palvelimen asetustiedostossa (<code>{fileKey[k]}</code>)</>;
  if (c.base) return c.base && JSON.stringify(c.base[k]) !== JSON.stringify(c.values[k]) ? <strong className="rs-changed">Muutettu, ei vielä käytössä</strong> : null;
  return c.src[k] === "browser" ? `Muutti ${BY} tänään` : "Habitatin oletus";
}
function usageLine(k: Key): string | null {
  if (k === "mail") return `${usage.mail} henkilöä käyttää`;
  if (k === "own") return `${usage.own} henkilöä käyttää`;
  if (k === "ms") return "4 tiliä yhdistetty";
  if (k === "ai") return "5 henkilöä on liittänyt palvelun";
  return null;
}

function Control({ c, k }: { c: Ctx; k: Key }) {
  const v = c.values;
  if (isLocked(c, k)) return <span className="rs-value"><Icon name="lock" width={14} height={14} /> {valueText(k, v)}</span>;
  if (k === "mail" || k === "own" || k === "read")
    return <Switch k={k} on={v[k]} onFlip={() => c.change(k, { ...v, [k]: !v[k] })} />;
  return (
    <span className="rs-valuectl">
      <span className="rs-value">{valueText(k, v)}</span>
      <ControlButton id={`${k}-edit`} size="row" aria-expanded={c.open === k} onPress={() => c.setOpen(c.open === k ? null : k)}>
        {c.open === k ? "Sulje" : "Muuta"}
      </ControlButton>
    </span>
  );
}

function MsEditor({ c }: { c: Ctx }) {
  return (
    <div className="s-editor rs-editor" role="group" aria-label="Korkein sallittu taso">
      <ul className="rs-choices">
        {levels.map((l) => {
          const above = msAbove(l.id);
          return (
            <li key={l.id}>
              <button type="button" id={`ms-${l.id}`} className="rs-choice" aria-pressed={c.values.ms === l.id}
                onClick={() => { c.setOpen(null); if (l.id !== c.values.ms) c.change("ms", { ...c.values, ms: l.id }); }}>
                <span className="rs-radio" aria-hidden="true" />
                <span className="rs-choice-text">
                  <strong>{l.name}</strong>
                  <span className="s-desc">{above === 0 ? "Kaikki nykyiset tilit mahtuvat." : `${above} nykyistä tiliä on tätä korkeammalla.`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AiEditor({ c }: { c: Ctx }) {
  const [sel, setSel] = useState<ProviderId[]>(c.values.ai);
  const flip = (id: ProviderId) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <div className="s-editor rs-editor" role="group" aria-label="Sallitut tekoälypalvelut">
      <ul className="rs-choices">
        {providers.map((p) => (
          <li key={p.id}>
            <button type="button" id={`ai-${p.id}`} className="rs-choice" aria-pressed={sel.includes(p.id)} onClick={() => flip(p.id)}>
              <span className="rs-check" aria-hidden="true">{sel.includes(p.id) && <Icon name="check" width={12} height={12} />}</span>
              <ProviderMark provider={p.id} size={16} />
              <span className="rs-choice-text">
                <strong>{p.name}</strong>
                <span className="s-desc">{p.users === 0 ? "Kukaan ei ole liittänyt" : `${p.users} ${p.users === 1 ? "henkilö on" : "henkilöä on"} liittänyt`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {sel.length === 0 && <p className="s-desc s-bad">Salli vähintään yksi palvelu, muuten kukaan ei voi käyttää agenttia.</p>}
      <p className="s-desc">Sivuston AI-avaimen palvelu (Anthropic) ja käyttöönoton oletus pysyvät sallittuina, kunnes vaihdat ne.</p>
      <div className="rs-actions">
        <ControlButton id="ai-save" size="row" variant="primary" isDisabled={sel.length === 0 || !sel.includes("anthropic")}
          onPress={() => { c.setOpen(null); c.change("ai", { ...c.values, ai: providers.map((p) => p.id).filter((id) => sel.includes(id)) }); }}>
          Tallenna
        </ControlButton>
        <ControlButton id="ai-cancel" size="row" variant="quiet" onPress={() => c.setOpen(null)}>Peru</ControlButton>
      </div>
    </div>
  );
}

function Confirm({ c }: { c: Ctx }) {
  const p = c.pending!;
  const off = p.k === "mail" || p.k === "own" || p.k === "read";
  return (
    <div className="s-editor rs-confirm" role="alertdialog" aria-label="Vahvista muutos">
      <Callout tone="warning" title={off ? `Poistetaanko ${meta[p.k].label.toLowerCase()} käytöstä?` : "Rajataanko?"}>
        <ul className="rs-effects">{p.eff.map((e) => <li key={e}>{e}</li>)}</ul>
      </Callout>
      <div className="rs-actions">
        <ControlButton id="confirm" size="row" variant="primary" onPress={c.confirm}>{off ? "Poista käytöstä" : "Rajaa"}</ControlButton>
        <ControlButton id="cancel" size="row" variant="quiet" onPress={c.cancel}>Peru</ControlButton>
      </div>
    </div>
  );
}

function RuleRow({ c, k, label }: { c: Ctx; k: Key; label?: string }) {
  const m = meta[k];
  const use = usageLine(k);
  const src = sourceLine(c, k);
  return (
    <div className="s-row rs-row" data-rule={k} data-narrowed={isNarrowed(k, c.values) || undefined}>
      <div className="s-lbl">
        <strong>{label ?? m.label}</strong>
        <span className="s-desc">{m.desc}</span>
        <span className="rs-meta">
          <span>Kaikilla</span>
          {src && <span>{src}</span>}
          {use && <span>{use}</span>}
        </span>
      </div>
      <div className="s-val"><Control c={c} k={k} /></div>
      {c.open === k && k === "ms" && <MsEditor c={c} />}
      {c.open === k && k === "ai" && <AiEditor c={c} />}
      {c.pending?.k === k && <Confirm c={c} />}
    </div>
  );
}

const honesty =
  "Säännöt kertovat, mitä Habitat tarjoaa tämän palvelimen ihmisille ja heidän agenteilleen. Ne eivät estä sitä, minkä agentti voi tehdä päätteessä omilla työkaluillaan.";

function Crumb({ children }: { children: ReactNode }) {
  return <p className="rs-crumb">Asetukset › Palvelimen ylläpito › {children}</p>;
}

/* ---------- Direction 1: one Säännöt page, change takes effect per row ---------- */

function RulesPage({ c }: { c: Ctx }) {
  return (
    <>
      <Crumb>Säännöt</Crumb>
      <h1 className="rs-h1">Säännöt</h1>
      <SectionLead>{honesty}</SectionLead>
      <h2 className="s-h3 rs-group">Mitä ihmiset voivat liittää</h2>
      <SectionCard>{(["mail", "own", "ms", "ai"] as Key[]).map((k) => <RuleRow key={k} c={c} k={k} />)}</SectionCard>
      <h2 className="s-h3 rs-group">Mitä agentit voivat tehdä</h2>
      <SectionCard><RuleRow c={c} k="read" /></SectionCard>
      <p className="s-desc rs-foot">Sääntö, joka on asetettu palvelimen asetustiedostossa, näkyy lukittuna eikä sitä voi muuttaa täältä.</p>
    </>
  );
}

/* ---------- Direction 2: each switch beside the capability's own setup ---------- */

function InPlace({ c, page, setPage }: { c: Ctx; page: string; setPage: (p: string) => void }) {
  const narrowed = keys.filter((k) => isNarrowed(k, c.values));
  const nav = (
    <nav className="rs-tabs" aria-label="Palvelimen ylläpito">
      {[["palvelin", "Palvelin"], ["integraatiot", "Palvelinintegraatiot"]].map(([id, n]) => (
        <button key={id} type="button" id={`nav-${id}`} aria-current={page === id ? "page" : undefined} onClick={() => setPage(id)}>{n}</button>
      ))}
    </nav>
  );
  if (page === "integraatiot")
    return (
      <>
        <Crumb>Palvelinintegraatiot</Crumb>
        {nav}
        <SectionLead>Tilit, joita tämän palvelimen ihmiset voivat yhdistää agenteilleen.</SectionLead>
        <SectionCard>
          <div className="s-row"><div className="s-lbl"><strong>Google</strong><span className="s-desc">Käytössä · sovellus asetettu 3.12.</span></div><div className="s-val"><span className="rs-ok"><Icon name="check" width={14} height={14} /> Käytössä</span></div></div>
          <div className="s-row"><div className="s-lbl"><strong>Microsoft 365</strong><span className="s-desc">Käytössä · neljä tasoa asetettu</span></div><div className="s-val"><span className="rs-ok"><Icon name="check" width={14} height={14} /> Käytössä</span></div></div>
          <RuleRow c={c} k="ms" label="Microsoft 365: korkein taso" />
          <div className="s-row"><div className="s-lbl"><strong>Dropbox</strong><span className="s-desc">Sovellusta ei ole asetettu.</span></div><div className="s-val"><ControlButton size="row">Aseta…</ControlButton></div></div>
        </SectionCard>
        <h2 className="s-h3 rs-group">Ilman sovellusta toimivat</h2>
        <SectionCard>
          <RuleRow c={c} k="mail" label="Sähköposti, kalenteri ja yhteystiedot (IMAP, CalDAV, CardDAV)" />
          <RuleRow c={c} k="own" label="Omat koneet (Tailscale)" />
        </SectionCard>
      </>
    );
  return (
    <>
      <Crumb>Palvelin</Crumb>
      {nav}
      <SectionLead>Palvelimen nimi, kieli, versio ja se, mitä ihmiset ja agentit voivat täällä käyttää.</SectionLead>
      <SectionCard>
        <div className="s-row rs-summary" data-testid="restrictions">
          <div className="s-lbl">
            <strong>Rajoitukset</strong>
            <span className="s-desc">{narrowed.length === 0 ? "Kaikki Habitatin toiminnot ovat käytössä." : `${narrowed.length} toimintoa on rajattu. ${honesty}`}</span>
            {narrowed.length > 0 && (
              <ul className="rs-sumlist">{narrowed.map((k) => <li key={k}><strong>{meta[k].label}</strong>: {valueText(k, c.values)}</li>)}</ul>
            )}
          </div>
        </div>
      </SectionCard>
      <SectionCard>
        <div className="s-row"><div className="s-lbl"><strong>Tekoäly palvelimella</strong><span className="s-desc">Palvelimen sijainti: Muu maailma · Mallien maailma: Molemmat</span></div><div className="s-val"><ControlButton size="row">Muuta</ControlButton></div></div>
        <RuleRow c={c} k="ai" label="Sallitut tekoälypalvelut" />
      </SectionCard>
      <h2 className="s-h3 rs-group">Agentit</h2>
      <SectionCard><RuleRow c={c} k="read" /></SectionCard>
    </>
  );
}

/* ---------- Direction 3: a named rule set, edited as a draft and reviewed ---------- */

function RuleSet({ c, rules, setRules, setSrc }: { c: Ctx; rules: Rules; setRules: (r: Rules) => void; setSrc: (k: Key[]) => void }) {
  const [draft, setDraft] = useState<Rules | null>(null);
  const [review, setReview] = useState(false);
  const [preset, setPreset] = useState<string | null>(null);
  const locked = (k: Key) => c.locked && k in declared;
  if (!draft) {
    return (
      <>
        <Crumb>Säännöt</Crumb>
        <h1 className="rs-h1">Säännöt</h1>
        <SectionLead>{honesty}</SectionLead>
        <SectionCard>
          <div className="s-row rs-set">
            <div className="s-lbl">
              <strong>Kaikki tämän palvelimen käyttäjät</strong>
              <span className="s-desc">5 henkilöä · koskee myös uusia käyttäjiä</span>
              <dl className="rs-setlist">
                {keys.map((k) => (
                  <div key={k} data-narrowed={isNarrowed(k, rules) || undefined}>
                    <dt>{meta[k].label}</dt>
                    <dd>{locked(k) && <Icon name="lock" width={12} height={12} />} {valueText(k, rules)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="s-val"><ControlButton id="edit-set" size="row" onPress={() => { setDraft(rules); setPreset(null); }}>Muokkaa</ControlButton></div>
          </div>
        </SectionCard>
      </>
    );
  }
  const changed = keys.filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(rules[k]));
  const dc: Ctx = {
    ...c,
    values: draft,
    base: rules,
    change: (k, next) => { setDraft(next); setPreset(null); },
  };
  if (review)
    return (
      <>
        <Crumb>Säännöt › Kaikki käyttäjät</Crumb>
        <h1 className="rs-h1">Tarkista muutokset</h1>
        <SectionCard>
          {changed.map((k) => {
            const eff = effects(k, rules, draft);
            return (
              <div key={k} className="s-row rs-review">
                <div className="s-lbl">
                  <strong>{meta[k].label}</strong>
                  <span className="rs-diff"><s>{valueText(k, rules)}</s> → <strong>{valueText(k, draft)}</strong></span>
                  {eff.length > 0 ? <ul className="rs-effects">{eff.map((e) => <li key={e}>{e}</li>)}</ul> : <span className="s-desc">Ei vaikuta kenenkään nykyiseen käyttöön.</span>}
                </div>
              </div>
            );
          })}
        </SectionCard>
        <div className="rs-actions rs-bar">
          <ControlButton id="apply" size="page" variant="primary" onPress={() => { setRules(draft); setSrc(changed); setDraft(null); setReview(false); }}>Ota käyttöön</ControlButton>
          <ControlButton id="back-edit" size="page" variant="quiet" onPress={() => setReview(false)}>Takaisin muokkaamaan</ControlButton>
        </div>
      </>
    );
  return (
    <>
      <Crumb>Säännöt › Kaikki käyttäjät</Crumb>
      <h1 className="rs-h1">Kaikki käyttäjät</h1>
      <SectionLead>Aloita valmiista pohjasta tai muuta yksittäisiä sääntöjä. Mikään ei muutu ennen kuin tarkistat ja otat muutokset käyttöön.</SectionLead>
      <div className="rs-presets" role="group" aria-label="Pohja">
        {presets.map((p) => (
          <button key={p.id} type="button" id={`preset-${p.id}`} className="rs-preset" aria-pressed={preset === p.id}
            onClick={() => { setPreset(p.id); setDraft({ ...p.rules, ...(c.locked ? declared : {}) }); }}>
            <strong>{p.name}</strong><span className="s-desc">{p.desc}</span>
          </button>
        ))}
      </div>
      <h2 className="s-h3 rs-group">Mitä ihmiset voivat liittää</h2>
      <SectionCard>{(["mail", "own", "ms", "ai"] as Key[]).map((k) => <RuleRow key={k} c={dc} k={k} />)}</SectionCard>
      <h2 className="s-h3 rs-group">Mitä agentit voivat tehdä</h2>
      <SectionCard><RuleRow c={dc} k="read" /></SectionCard>
      <div className="rs-actions rs-bar">
        <ControlButton id="review" size="page" variant="primary" isDisabled={changed.length === 0} onPress={() => setReview(true)}>
          {changed.length === 0 ? "Ei muutoksia" : `Tarkista ${changed.length} muutos${changed.length === 1 ? "" : "ta"}`}
        </ControlButton>
        <ControlButton id="discard" size="page" variant="quiet" onPress={() => setDraft(null)}>Hylkää</ControlButton>
      </div>
    </>
  );
}

/* ---------- The person's view: what a narrowed capability looks like ---------- */

function PersonView({ rules }: { rules: Rules }) {
  const [msLevel, setMsLevel] = useState<Level>("full");
  const [choosing, setChoosing] = useState(false);
  const above = levelIndex(msLevel) < levelIndex(rules.ms);
  const off = (text: string) => (
    <p className="rs-off"><Icon name="info" width={14} height={14} /> {text}</p>
  );
  const kimiAllowed = rules.ai.includes("moonshot");
  return (
    <>
      <p className="rs-crumb">Leena Korhonen · Asetukset</p>
      <h1 className="rs-h1">Tiedot agenteille</h1>
      <SectionCard>
        <div className="s-row rs-prow" data-off={above || undefined}>
          <div className="s-lbl">
            <strong>Microsoft 365</strong>
            <span className="s-desc">leena.korhonen@tammi.example · {levelName(msLevel)}</span>
            {above && off(`Tasosi on korkeampi kuin tämä palvelin sallii (enintään ${levelName(rules.ms)}). Agentit eivät käytä tiliä, ennen kuin vaihdat tason. Kirjautumisesi on tallessa.`)}
          </div>
          <div className="s-val">
            <ControlButton id="ms-change" size="row" variant={above ? "primary" : "secondary"} onPress={() => setChoosing(!choosing)}>Vaihda taso…</ControlButton>
          </div>
          {choosing && (
            <div className="s-editor">
              <ul className="rs-choices">
                {levels.filter((l) => levelIndex(l.id) >= levelIndex(rules.ms)).map((l) => (
                  <li key={l.id}>
                    <button type="button" id={`pl-${l.id}`} className="rs-choice" aria-pressed={msLevel === l.id} onClick={() => { setMsLevel(l.id); setChoosing(false); }}>
                      <span className="rs-radio" aria-hidden="true" /><span className="rs-choice-text"><strong>{l.name}</strong><span className="s-desc">Vaatii uuden kirjautumisen Microsoftiin.</span></span>
                    </button>
                  </li>
                ))}
              </ul>
              {levelIndex(rules.ms) > 0 && <p className="s-desc">Ylläpitäjä on rajannut korkeammat tasot pois tällä palvelimella.</p>}
            </div>
          )}
        </div>
        <div className="s-row rs-prow" data-off={!rules.mail || undefined}>
          <div className="s-lbl">
            <strong>Sähköposti (IMAP)</strong>
            <span className="s-desc">leena@posti.example</span>
            {!rules.mail && off("Ylläpitäjä on poistanut sähköposti-, kalenteri- ja yhteystietotilit käytöstä tällä palvelimella. Tili ja salasana ovat tallessa, mutta agentit eivät käytä niitä.")}
          </div>
          <div className="s-val">{rules.mail ? <span className="rs-ok"><Icon name="check" width={14} height={14} /> Yhdistetty</span> : <ControlButton size="row" variant="quiet">Poista tili</ControlButton>}</div>
        </div>
        <div className="s-row rs-prow" data-off={!rules.mail || undefined}>
          <div className="s-lbl">
            <strong>Kalenteri (CalDAV)</strong>
            <span className="s-desc">{rules.mail ? "Ei yhdistetty" : "Ei käytössä tällä palvelimella"}</span>
          </div>
          {rules.mail && <div className="s-val"><ControlButton size="row">Yhdistä…</ControlButton></div>}
        </div>
      </SectionCard>

      <h2 className="s-h3 rs-group">Omat koneet</h2>
      <SectionCard>
        <div className="s-row rs-prow" data-off={!rules.own || undefined}>
          <div className="s-lbl">
            <strong>Työläppäri</strong>
            <span className="s-desc">macOS · leena@tyolappari</span>
            {!rules.own && (
              <>
                {off("Ylläpitäjä on poistanut omat koneet käytöstä tällä palvelimella. Agentit eivät yhdistä koneellesi, mutta pääsy on yhä koneesi asetuksissa. Poista se koneelta tällä komennolla:")}
                <code className="rs-cmd">sed -i '' '/habitat:leena@tammi/d' ~/.ssh/authorized_keys</code>
              </>
            )}
          </div>
          <div className="s-val">{rules.own ? <span className="rs-ok"><Icon name="check" width={14} height={14} /> Yhteys toimii</span> : <span className="rs-value">Pysäytetty</span>}</div>
        </div>
      </SectionCard>

      <h2 className="s-h3 rs-group">Tekoäly</h2>
      <SectionCard>
        <div className="s-row rs-prow">
          <div className="s-lbl"><span className="rs-named"><ProviderMark provider="anthropic" size={16} /><strong>Claude-tilaus</strong></span><span className="s-desc">Oletusmalli tulee tästä</span></div>
          <div className="s-val"><span className="rs-ok"><Icon name="check" width={14} height={14} /> Käytössä</span></div>
        </div>
        <div className="s-row rs-prow" data-off={!kimiAllowed || undefined}>
          <div className="s-lbl">
            <span className="rs-named"><ProviderMark provider="moonshot" size={16} /><strong>Kimi Coding</strong></span>
            <span className="s-desc">API-avain · liitetty 2.12.</span>
            {!kimiAllowed && off(`${providerName("moonshot")} ei ole sallittu tällä palvelimella. Sen mallit eivät näy valikossa; avain on tallessa.`)}
          </div>
          <div className="s-val">{kimiAllowed ? <span className="rs-ok"><Icon name="check" width={14} height={14} /> Käytössä</span> : <ControlButton size="row" variant="quiet">Poista yhteys</ControlButton>}</div>
        </div>
      </SectionCard>

      <h2 className="s-h3 rs-group">Keskustelussa</h2>
      <div className="rs-convo">
        <p className="rs-bubble">Katso kirjaston aukioloajat ensi viikolle.</p>
        <div className="rs-tool" data-off={!rules.read || undefined}>
          <span className="rs-toolname"><Icon name="globe" width={14} height={14} /> Luetaan sivu <code>kirjasto.example/aukioloajat</code></span>
          {rules.read ? (
            <span className="s-desc">Luettu · 2 400 merkkiä, 18 linkkiä</span>
          ) : (
            <span className="rs-off"><Icon name="info" width={14} height={14} /> Verkkosivujen luku ei ole käytössä tällä palvelimella.</span>
          )}
        </div>
        <p className="rs-reply">{rules.read
          ? "Kirjasto on auki ma–pe 10–20 ja la 10–16. Su suljettu."
          : "En voi avata sivua täällä, koska ylläpitäjä on poistanut verkkosivujen luvun käytöstä. Hain verkkohaulla: hakutuloksen mukaan kirjasto on auki ma–pe 10–20; lauantain aukioloa haku ei näyttänyt."}</p>
      </div>
    </>
  );
}

/* ---------- Frame ---------- */

function App({ v }: { v: number }) {
  const [rules, setRules] = useState<Rules>(initial);
  const [src, setSrc] = useState<Record<Key, Source>>({ mail: "default", own: "default", read: "default", ms: "default", ai: "default" });
  const [locked, setLocked] = useState(false);
  const [persona, setPersona] = useState<"admin" | "person">("admin");
  const [pending, setPending] = useState<Pending>();
  const [open, setOpen] = useState<Key | null>(null);
  const [page, setPage] = useState("palvelin");
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");

  const commit = (k: Key, next: Rules) => { setRules(next); setSrc((s) => ({ ...s, [k]: "browser" })); };
  const c: Ctx = {
    values: rules,
    src,
    locked,
    open,
    setOpen: (k) => { setOpen(k); setPending(undefined); },
    change: (k, next) => {
      const eff = effects(k, rules, next);
      if (eff.length) setPending({ k, next, eff });
      else { setPending(undefined); commit(k, next); }
    },
    pending,
    confirm: () => { if (pending) commit(pending.k, pending.next); setPending(undefined); },
    cancel: () => setPending(undefined),
  };
  const lock = () => {
    const on = !locked;
    setLocked(on);
    setPending(undefined);
    setOpen(null);
    if (on) setRules((r) => ({ ...r, ...declared }));
  };
  const pickTheme = (t: string) => { document.documentElement.dataset.theme = t; setTheme(t); };

  return (
    <div className="rs-frame">
      <div className="lab" role="toolbar" aria-label="Kierroksen tila">
        <span className="lab-group">
          <span className="lab-l">Näkymä</span>
          <button id="as-admin" type="button" aria-pressed={persona === "admin"} onClick={() => setPersona("admin")}>Ylläpitäjä</button>
          <button id="as-person" type="button" aria-pressed={persona === "person"} onClick={() => setPersona("person")}>Henkilö</button>
        </span>
        <span className="lab-group">
          <button id="lock" type="button" aria-pressed={locked} onClick={lock}>Osa site.jsonissa</button>
          <button id="reset" type="button" onClick={() => { setRules(initial); setLocked(false); setPending(undefined); setOpen(null); setSrc({ mail: "default", own: "default", read: "default", ms: "default", ai: "default" }); }}>Alusta</button>
        </span>
        <span className="lab-group">
          <span className="lab-l">Teema</span>
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([id, n]) => (
            <button key={id} id={`t-${id}`} type="button" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{n}</button>
          ))}
        </span>
      </div>
      <main className="rs-page s-stack">
        {persona === "person" ? (
          <PersonView rules={rules} />
        ) : v === 0 ? (
          <RulesPage c={c} />
        ) : v === 1 ? (
          <InPlace c={c} page={page} setPage={(p) => { setPage(p); setOpen(null); setPending(undefined); }} />
        ) : (
          <RuleSet c={c} rules={rules} setRules={setRules} setSrc={(ks) => setSrc((s) => ({ ...s, ...Object.fromEntries(ks.map((k) => [k, "browser"])) }))} />
        )}
      </main>
    </div>
  );
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
