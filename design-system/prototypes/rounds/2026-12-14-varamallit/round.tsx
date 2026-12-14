import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { ControlButton as Button } from "../../../../web/src/components/ControlElements";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import "./round.css";

export const title = "Varamallit · Missä vaihdosta päätetään?";
export const check = {
  ready: "#reset",
  clicks: [
    ["#edit0", "#sonnet", "#allow", "#save", "#goal", "#schedule", "#reset"],
    ["#pair1", "#edit1", "#opus", "#save", "#goal", "#normal", "#reset"],
    [
      "#edit0",
      "#paid",
      "#allow",
      "#save",
      "#schedule",
      "#edit0",
      "#local",
      "#off",
      "#save",
      "#reset",
    ],
  ],
};
const names = ["Tili", "Mallipari", "Aloitus"];
const sources = ["GPT-6.3 Astra", "GPT-6.1 Sol"];
const targets = {
  sonnet: ["Claude Sonnet 5.5", "Claude-tilaus", "Anthropic"],
  opus: ["Claude Opus 5.5", "Claude-tilaus", "Anthropic"],
  paid: ["Claude Sonnet 5.5", "Anthropic API", "Anthropic"],
  kimi: ["Kimi K2.5", "Kimi Code · vain keskusteluihin", "Moonshot AI"],
};
type Target = keyof typeof targets | "off";
type Rule = { target: Target; schedule: boolean };
const empty: Rule = { target: "off", schedule: false };
const places = ["Uusi keskustelu", "Etusivun toiminto", "Ajastus"];
const tasks = [
  "Kokoa huomisen lähetyslista.",
  "Tarkista tuotetekstit",
  "Aamuraportti · joka päivä klo 7.00",
];
function Source({ i }: { i: number }) {
  return (
    <div className="source">
      <ModelGlyph
        size={28}
        model={i ? "openai-codex/gpt-6.1-sol" : "openai-codex/gpt-6.3-astra"}
      />
      <div>
        <b>{sources[i]}</b>
        <small>OpenAI · ChatGPT-tilaus</small>
      </div>
    </div>
  );
}
function label({ target }: Rule) {
  return target === "off"
    ? "Ei varamallia"
    : targets[target].slice(0, 2).join(" · ");
}
function Editor({
  source,
  shared,
  own,
  place,
  scope,
  save,
  cancel,
}: {
  source: number;
  shared: Rule;
  own?: Rule;
  place: number;
  scope: string;
  save: (local: boolean, rule?: Rule) => void;
  cancel: () => void;
}) {
  const [local, setLocal] = useState(!!own);
  const [target, pick] = useState<Target>((own ?? shared).target);
  const [allow, approve] = useState(false);
  const scheduled = local && place === 2;
  const chat = target === "kimi";
  const active = target !== "off";
  return (
    <div
      className="editor"
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
      }}
    >
      <Source i={source} />
      {place >= 0 && (
        <div className="line">
          {[
            "Työtila",
            ["Vain tämä keskustelu", "Vain tämä toiminto", "Vain tämä ajastus"][
              place
            ],
          ].map((s, i) => (
            <Button
              key={s}
              size="row"
              id={i ? "local" : "shared"}
              aria-pressed={local === !!i}
              variant={local === !!i ? "primary" : "secondary"}
              onPress={() => {
                setLocal(!!i);
                approve(false);
                pick((i ? (own ?? shared) : shared).target);
              }}
            >
              {s}
            </Button>
          ))}
        </div>
      )}
      <fieldset>
        <legend>Jos ChatGPT-kiintiö on lopussa</legend>
        {(["off", ...Object.keys(targets)] as Target[]).map((t) => (
          <label key={t}>
            <input
              id={t}
              type="radio"
              name="target"
              autoFocus={target === t}
              checked={target === t}
              onChange={() => {
                pick(t);
                approve(false);
              }}
            />
            {label({ target: t, schedule: false })}
            {t === "paid" ? " · maksullinen" : ""}
          </label>
        ))}
      </fieldset>
      <div className="terms">
        <b>{local ? `${places[place]} · ${tasks[place]}` : scope}</b>
        {!local && own && <p>Tämän aloituksen oma poikkeus säilyy.</p>}
        {active ? (
          <>
            <p>
              Habitat saa lähettää pyynnön, liitteet ja työn taustatiedot
              OpenAI:n sijasta toiselle palveluntarjoajalle (
              {targets[target][2]}).{" "}
              {target === "paid"
                ? "Anthropic laskuttaa API-käytöstä erikseen. Hinta riippuu käytön määrästä."
                : "Käyttö kuluttaa toisen tilauksen kiintiötä."}
            </p>
            {chat ? (
              <p>Ei ajastuksiin. Vain itse aloittamaasi keskusteluun.</p>
            ) : (
              (!local || scheduled) && (
                <label>
                  <input
                    id="allow"
                    type="checkbox"
                    checked={allow}
                    onChange={(e) => approve(e.target.checked)}
                  />
                  {scheduled
                    ? "Salli tämän ajastuksen jokaisella ajokerralla"
                    : "Salli myös ajastuksissa"}{" "}
                  ilman uutta vahvistusta
                  {target === "paid" ? " ja maksa käytön mukaan" : ""}.
                </label>
              )
            )}
          </>
        ) : (
          <p>Jos kiintiö loppuu, työ ei ala.</p>
        )}
      </div>
      <div className="line">
        <Button
          id="save"
          size="page"
          variant="primary"
          isDisabled={scheduled && active && (chat || !allow)}
          onPress={() => save(local, { target, schedule: allow })}
        >
          {!active
            ? "Älä vaihda"
            : target === "paid"
              ? "Salli maksullinen vaihto"
              : "Salli vaihto"}
        </Button>
        <Button size="row" variant="quiet" onPress={cancel}>
          Peruuta
        </Button>
        {local && own && (
          <Button size="row" onPress={() => save(true)}>
            Poista poikkeus
          </Button>
        )}
      </div>
    </div>
  );
}
function Trial({ v }: { v: number }) {
  const [rules, setRules] = useState<Record<string, Rule>>({});
  const [place, go] = useState(0),
    [pair, choose] = useState(0),
    [edit, open] = useState<number>();
  const [mode, simulate] = useState("quota");
  const [explicit, setExplicit] = useState([false, true, false]);
  const [workspace, setWorkspace] = useState(true);
  const i = explicit[place] ? 1 : workspace ? 0 : 1;
  const reason = explicit[place]
    ? ["Oma valinta", "Tavoitteen oma malli", "Ajastuksen oma malli"][place]
    : workspace
      ? "Työtilan oletus"
      : "Pi:n oletus";
  const scope = v === 0 ? "Tilin kaikki työtilat" : "Työtila · myymala";
  const key = `${place}:${i}`;
  const rule = rules[key] ?? rules[i] ?? empty;
  const normal = mode === "normal";
  const stop = normal
    ? ""
    : rule.target === "off"
      ? "Vaihtoa ei ole sallittu."
      : place === 2 && rule.target === "kimi"
        ? "Kimi Code sallii vain keskustelut."
        : place === 2 && !rule.schedule
          ? "Ajastukselle ei ole ennakkolupaa."
          : mode === "both"
            ? "Myöskään varamalli ei ole käytettävissä."
            : "";
  function closeEditor() {
    open(undefined);
    requestAnimationFrame(() =>
      document.getElementById(`edit${edit}`)?.focus(),
    );
  }
  function button(n: number) {
    return (
      <Button
        key={n}
        size="row"
        id={`edit${n}`}
        aria-label={`Varamalli: ${sources[n]}`}
        onPress={() => open(n)}
      >
        {(v === 2 ? rule : (rules[n] ?? empty)).target === "off"
          ? "Valitse varamalli"
          : "Muuta"}
      </Button>
    );
  }
  const editor = edit !== undefined && (
    <Editor
      source={edit}
      shared={rules[edit] ?? empty}
      own={rules[key]}
      place={v === 2 ? place : -1}
      scope={scope}
      cancel={closeEditor}
      save={(local, r) => {
        const next = { ...rules };
        if (r) next[local ? key : edit] = r;
        else delete next[key];
        setRules(next);
        closeEditor();
      }}
    />
  );
  const config = v !== 2 && (
    <section>
      <small>
        {v === 0 ? "Asetukset  /  Tekoäly" : "myymala  /  Työtilan oletusmalli"}
      </small>
      <h1>{v === 0 ? "Varamallit" : "Malli ja varamalli"}</h1>
      <p>
        {v === 0
          ? "Valitse kullekin mallille korvaaja. Valinta koskee kaikkia työtilojasi, myös erikseen valittuja malleja."
          : "Avaa malli ja liitä siihen varamalli. Pari toimii aina tässä työtilassa, kun työ alkaa tällä mallilla."}
      </p>
      {editor ||
        (v === 0 ? (
          sources.map((s, n) => (
            <div className="mapping" key={s}>
              <Source i={n} />
              <div className="line spread">
                <span>
                  → {label(rules[n] ?? empty)}
                  {rules[n]?.schedule && <small>Myös ajastuksiin</small>}
                </span>
                {button(n)}
              </div>
            </div>
          ))
        ) : (
          <>
            <div className="line">
              {sources.map((s, n) => (
                <Button
                  size="row"
                  id={`pair${n}`}
                  key={s}
                  variant={pair === n ? "primary" : "secondary"}
                  aria-pressed={pair === n}
                  onPress={() => choose(n)}
                >
                  {s}
                </Button>
              ))}
            </div>
            <div className="pair">
              <Source i={pair} />
              <small>
                {pair === 0
                  ? workspace
                    ? "Työtilan oletusmalli"
                    : "Työtilan muu malli"
                  : "Pi:n oletusmalli"}
              </small>
              <div className="to">↓ Jos kiintiö loppuu</div>
              <b>{label(rules[pair] ?? empty)}</b>
              {rules[pair]?.schedule && <small>Myös ajastuksiin</small>}
              <div>{button(pair)}</div>
            </div>
          </>
        ))}
    </section>
  );
  const setup = (
    <div className="setup">
      <div className="line spread">
        <b>Kokeilu · mitään ei lähetetä</b>
        <Button
          id="reset"
          size="inline"
          onPress={() => {
            stage.innerHTML = variants[v]();
          }}
        >
          Nollaa
        </Button>
      </div>
      <div className="line">
        {[
          ["quota", "Kiintiö lopussa"],
          ["normal", "Kiintiötä jäljellä"],
          ["both", "Myös varamalli poissa"],
        ].map(([id, text]) => (
          <Button
            size="row"
            key={id}
            id={id}
            aria-pressed={mode === id}
            variant={mode === id ? "primary" : "secondary"}
            onPress={() => simulate(id)}
          >
            {text}
          </Button>
        ))}
      </div>
    </div>
  );
  return (
    <main className="fallback">
      {setup}
      <div className={v === 2 ? "single" : "split"}>
        {config}
        <section>
          <small>
            Työtila / <code>myymala</code>
          </small>
          <h1>{v === 2 ? "Miten työ alkaa?" : "Kokeile aloitusta"}</h1>
          <div className="line">
            {["chat", "goal", "schedule"].map((id, n) => (
              <Button
                key={id}
                id={id}
                size="row"
                variant={place === n ? "primary" : "secondary"}
                aria-pressed={place === n}
                onPress={() => {
                  go(n);
                  if (v === 2) open(undefined);
                }}
              >
                {["Keskustelu", "Etusivu", "Ajastus"][n]}
              </Button>
            ))}
          </div>
          <div className="work">
            <small>{places[place]}</small>
            <h2>{tasks[place]}</h2>
            <label className="choice">
              Malli kokeilussa
              <select
                id="primary"
                value={explicit[place] ? "own" : workspace ? "workspace" : "pi"}
                onChange={(e) => {
                  setExplicit(
                    explicit.map((x, n) =>
                      place === n ? e.target.value === "own" : x,
                    ),
                  );
                  if (e.target.value !== "own")
                    setWorkspace(e.target.value === "workspace");
                  if (v === 2) open(undefined);
                }}
              >
                <option value="workspace">Työtilan oletus · Astra</option>
                <option value="pi">Ei työtila‑oletusta · Pi:n Sol</option>
                <option value="own">
                  {["Oma valinta", "Tavoitteen oma", "Ajastuksen oma"][place]} ·
                  Sol
                </option>
              </select>
            </label>
            <small>
              Työtilan oletus koskee kaikkia kolmea aloitusta, ellei mallia ole
              valittu erikseen.
            </small>
            {v === 2 &&
              (editor || (
                <div className="line spread">
                  <div>
                    <small>{rules[key] ? "Oma poikkeus" : "Työtilasta"}</small>
                    {label(rule)}
                  </div>
                  {button(i)}
                </div>
              ))}
          </div>
          <div role="status" className={`outcome ${stop ? "blocked" : ""}`}>
            <small>
              {reason} · OpenAI / {sources[i]}
            </small>
            <h2>
              {stop
                ? "Työ ei ala"
                : normal
                  ? `Aloittaa: ${sources[i]}`
                  : `Aloittaa: ${label(rule)}`}
            </h2>
            <p>
              {normal
                ? "ChatGPT-tilauksessa on kiintiötä. Varamallia ei tarvita."
                : `ChatGPT-tilauksen kiintiö on lopussa. ${stop || "Vaihto on sallittu."}`}
            </p>
            {!normal && (
              <small>
                {rules[key] ? "Oma poikkeus" : scope} · {label(rule)}
                {rule.target !== "off" &&
                  ` · ${rule.schedule ? "myös ajastuksiin" : "ei ajastuksiin"}`}
              </small>
            )}
            {place === 2 && (
              <p>
                {stop
                  ? "Tämä ajokerta jää väliin."
                  : "Vahvistusta ei kysytä ajon aikana."}
              </p>
            )}
          </div>
          <small>
            Valinta tehdään ennen aloitusta. Jo alkanutta työtä ei toisteta.
          </small>
        </section>
      </div>
      <details>
        <summary>Nykyinen toiminta ja avoimet kysymykset</summary>
        <p>
          Nyt työtilan oletus ohittaa Pi:n oletuksen. Oma mallivalinta ohittaa
          molemmat. Jos etusivun tavoitteen malli puuttuu luettelosta, Habitat
          palaa oletukseen ja kertoo siitä. Se ei ole kiintiön tarkistus.
          Työtilan model_fallback antaa taustatyölle oletuksen, ei uutta
          yritystä.
        </p>
        <p>
          Tässä kokeilussa varamalli korvaa vain nimetyn mallin, kun kiintiö
          tiedetään loppuneeksi ennen työn alkua. Myös etusivun nimenomainen
          malli saa vaihtua luvalla. Ajastus tarvitsee erillisen luvan.
        </p>
        <p>
          Saako tavoitteen oman mallin korvata? Riittääkö yhteinen lupa
          maksullisille ajastuksille? Miten kiintiön loppuminen varmistetaan
          lähettämättä tehtävää?
        </p>
      </details>
    </main>
  );
}

document.documentElement.dataset.theme = initialTheme();
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    if (view !== "") flushSync(() => root.render(view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <Trial key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names
    .map((name) => `<button class="proto-picker-item">${name}</button>`)
    .join("");
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stage, variants);
