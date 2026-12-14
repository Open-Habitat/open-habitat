import { useState, useRef, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "../../../styles.css";
import "../../../../web/src/app.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { settingsSections } from "../../../../web/src/app/settingsIndex";
import { Surface } from "../../../../web/src/components/Surface";
import {
  ControlButton,
  Segmented,
} from "../../../../web/src/components/ControlElements";
import { DefaultModelRow } from "../../../../web/src/components/DefaultModelRow";
import {
  ModelField,
  providerRoute,
} from "../../../../web/src/components/ModelField";
import { ModelListPicker } from "../../../../web/src/components/ModelListPicker";
import { modelDisplayName } from "../../../../web/src/components/modelPresentation";
import { LetterMark } from "../../../../web/src/components/Integrations";
import { Icon } from "../../../../web/src/components/Icon";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import "./round.css";

export const title = "Asetukset · Tekoäly · Varamalli";
export const check = {
  ready: "[data-testid=default-model-trigger]",
  clicks: [
    [
      "[data-testid=backup-trigger]",
      "[data-testid=model-openai-codex-gpt-6-astra]:visible",
      "[data-testid=model-commit]:visible",
      "[data-testid=backup-trigger]",
      "[data-clear]",
    ],
    ["[value=gpt-6-astra]", "[value=gpt-6-luna]", "[value=none]"],
    [
      "[data-pair]",
      "[data-testid=model-openai-codex-gpt-6-astra]:visible",
      "[data-testid=model-commit]:visible",
      "[data-pair]",
      "[data-clear]",
    ],
  ],
};
setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme([
  "light",
  "dark",
  "contrast",
]);
const models = [
  { provider: "claude-bridge", id: "claude-sonnet-5", name: "Claude Sonnet 5" },
  { provider: "openai-codex", id: "gpt-6-astra", name: "GPT-6 Astra" },
  { provider: "openai-codex", id: "gpt-6-luna", name: "GPT-6 Luna" },
].map((m) => ({ ...m, thinking_levels: ["off", "low", "medium", "high"] }));
type Model = (typeof models)[number];
const nameOf = (m: Model) => modelDisplayName(m.id, models);
const company = (m: Model) =>
  m.provider === "claude-bridge" ? "Anthropic" : "OpenAI";
function notice(primary: Model, backup?: Model) {
  return backup
    ? `Jos ${nameOf(primary)} ei ole käytettävissä, ${company(backup)} saa keskustelun. Ei API-maksuja.`
    : `Jos ${nameOf(primary)} ei ole käytettävissä, keskustelu odottaa. Voit valita kullekin mallille oman varamallin.`;
}
function Mark({ model }: { model: Model }) {
  const [, mark, tone] = providerRoute(model.provider)!;
  return <LetterMark mark={mark} tone={tone} small />;
}

type Pair = {
  primary: Model;
  backup?: Model;
  backupFor: (model: Model) => Model | undefined;
  thinking: string;
  choose: (m: Model, level: string) => void;
  save: (m?: Model) => void;
};
function List({
  pair,
  fallback,
  close,
}: {
  pair: Pair;
  fallback: boolean;
  close: () => void;
}) {
  const [draft, setDraft] = useState(fallback ? pair.backup : pair.primary);
  const [level, setLevel] = useState(pair.thinking);
  const saved = draft && pair.backupFor(draft);
  return (
    <div className="ah-pi-model-selector subscriptions-only">
      <ModelListPicker
        models={models.filter((m) => !fallback || m !== pair.primary)}
        ready={() => true}
        showLinks={false}
        selected={draft && { provider: draft.provider, model: draft.id }}
        onSelect={(pick) => setDraft(models.find((m) => m.id === pick.model))}
        thinking={fallback ? undefined : level}
        onThinking={fallback ? undefined : setLevel}
        beforeActions={
          fallback ? (
            <p className="md-note" role="status">
              {draft
                ? notice(pair.primary, draft)
                : `Valinta koskee vain mallia ${nameOf(pair.primary)}. Vain tilaukset, ei API-maksuja.`}
            </p>
          ) : draft && draft !== pair.primary ? (
            <p className="md-note" role="status">
              {nameOf(draft)} ·{" "}
              {saved
                ? `Varamalli: ${nameOf(saved)} (${company(saved)})`
                : "Ei varamallia"}
            </p>
          ) : undefined
        }
        commitLabel={fallback ? "Valitse varamalli" : "Valitse"}
        onCommit={() => {
          if (!draft) return;
          if (fallback) pair.save(draft);
          else pair.choose(draft, level);
          close();
        }}
      />
      {fallback && (
        <div className="clear">
          <ControlButton
            size="row"
            data-clear=""
            onPress={() => {
              pair.save();
              close();
            }}
          >
            Ei varamallia
          </ControlButton>
        </div>
      )}
    </div>
  );
}

function Inline({ pair }: { pair: Pair }) {
  return (
    <div className="s-row inline-pair">
      <div className="s-lbl">
        <strong>Varamalli</strong>
        <span className="s-desc" aria-live="polite">
          {notice(pair.primary, pair.backup)}
        </span>
      </div>
      <div className="md-rows" role="radiogroup" aria-label="Varamalli">
        {[undefined, ...models.filter((m) => m !== pair.primary)].map((m) => (
          <label key={m?.id ?? "none"} className="md-row">
            <input
              type="radio"
              name="backup"
              value={m?.id ?? "none"}
              checked={pair.backup === m}
              onChange={() => pair.save(m)}
            />
            {m ? (
              <>
                <Mark model={m} />
                <span>
                  {nameOf(m)}{" "}
                  <span className="s-desc">
                    {company(m)} · {providerRoute(m.provider)![0]}
                  </span>
                </span>
              </>
            ) : (
              <span>Ei varamallia</span>
            )}
          </label>
        ))}
      </div>
    </div>
  );
}

function ModelRows({ direction, pair }: { direction: number; pair: Pair }) {
  const shared = direction === 2;
  const container = useRef<HTMLDivElement>(null);
  const viaSummary = useRef(false);
  const [fallback, setFallback] = useState(false);
  const fields = {
    model: pair.primary.id,
    provider: pair.primary.provider,
    thinking: pair.thinking,
    models,
  };
  if (shared)
    return (
      <div
        ref={container}
        onClickCapture={(e) => {
          if ((e.target as Element).closest(".dm-field"))
            setFallback(viaSummary.current);
        }}
      >
        <ModelField
          {...fields}
          label="Oletusmalli ja varamalli"
          description="Uusille keskusteluille"
          rowId="default-model"
          testId="default-model"
        >
          {(close, open) =>
            open && (
              <>
                <Segmented
                  size="row"
                  label="Muokkaa"
                  value={fallback ? "backup" : "main"}
                  options={[
                    { id: "main", label: "Oletusmalli" },
                    { id: "backup", label: "Varamalli" },
                  ]}
                  onChange={(v) => setFallback(v === "backup")}
                />
                <List
                  key={String(fallback)}
                  pair={pair}
                  fallback={fallback}
                  close={close}
                />
              </>
            )
          }
        </ModelField>
        <div className="pair-summary">
          <button
            type="button"
            data-pair
            onClick={() => {
              viaSummary.current = true;
              container.current
                ?.querySelector<HTMLButtonElement>(".dm-field")
                ?.click();
              viaSummary.current = false;
            }}
          >
            {pair.backup
              ? `Varamalli: ${nameOf(pair.backup)}`
              : "Valitse varamalli"}{" "}
            <Icon name="updown" />
          </button>
          <span className="s-desc" aria-live="polite">
            {notice(pair.primary, pair.backup)}
          </span>
        </div>
      </div>
    );
  return (
    <>
      <DefaultModelRow {...fields}>
        {(close, open) =>
          open && <List pair={pair} fallback={false} close={close} />
        }
      </DefaultModelRow>
      {direction === 0 ? (
        <ModelField
          label="Varamalli"
          rowId="backup"
          testId="backup"
          description={
            <span aria-live="polite">{notice(pair.primary, pair.backup)}</span>
          }
          emptyLabel="Ei varamallia"
          provider={pair.backup?.provider}
          model={pair.backup?.id}
          models={models}
        >
          {(close, open) => open && <List pair={pair} fallback close={close} />}
        </ModelField>
      ) : (
        <Inline pair={pair} />
      )}
    </>
  );
}

function Navigation() {
  return (
    <nav className="s-nav" inert>
      <h1>Asetukset</h1>
      <div className="s-search">
        <div className="s-search-field">
          <Icon name="search" />
          <input placeholder="Hae asetuksista" readOnly />
          <span className="s-search-key">/</span>
        </div>
      </div>
      {settingsSections.slice(0, 15).map((s) => (
        <span
          className="s-nav-i"
          key={s.id}
          aria-current={s.id === "tekoaly" ? "page" : undefined}
        >
          <Icon name={s.icon} />
          {s.label}
        </span>
      ))}
    </nav>
  );
}
function Settings({ direction }: { direction: number }) {
  const [primary, setPrimary] = useState(models[0]);
  const [thinking, setThinking] = useState("medium");
  const [backups, setBackups] = useState<Record<string, Model | undefined>>({});
  const [work, setWork] = useState("hidden");
  const pair: Pair = {
    primary,
    thinking,
    backup: backups[primary.id],
    backupFor: (m) => backups[m.id],
    choose: (m, t) => {
      setPrimary(m);
      setThinking(t);
    },
    save: (m) => setBackups({ ...backups, [primary.id]: m }),
  };
  useEffect(() => {
    const picker = document.querySelector<HTMLElement>(".proto-picker")!;
    const position = () => {
      if (document.querySelector(".dm-row[data-open]"))
        picker.dataset.position = "top";
      else delete picker.dataset.position;
    };
    const observer = new MutationObserver(position);
    observer.observe(document.getElementById("root")!, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-open"],
    });
    return () => {
      observer.disconnect();
      delete picker.dataset.position;
    };
  }, []);
  return (
    <main>
      <div className="phone-heading" inert>
        <Icon name="menu" />
        Asetukset
        <Icon name="home" />
      </div>
      <section className="ah-account-settings s-page detail">
        <Navigation />
        <div className="s-main" data-settings-page="tekoaly">
          <span className="s-back">← Asetukset</span>
          <h2>Tekoäly</h2>
          <div className="s-stack">
            <p className="s-intro">
              Mallit, joita agentit käyttävät, ja tilaukset tai avaimet, joilla
              ne saadaan.
            </p>
            <Surface pad="none" divided className="s-card">
              <ModelRows direction={direction} pair={pair} />
              <div className="s-row">
                <div className="s-lbl">
                  <strong>Agentin työ</strong>
                  <span className="s-desc">
                    Ajattelu ja työkalut keskustelussa oletuksena.
                  </span>
                </div>
                <div className="s-val">
                  <Segmented
                    size="row"
                    label="Agentin työ"
                    value={work}
                    onChange={setWork}
                    options={[
                      { id: "hidden", label: "Piilossa" },
                      { id: "visible", label: "Näkyvissä" },
                    ]}
                  />
                </div>
              </div>
            </Surface>
            <section>
              <h3 className="s-h3">Tilaukset</h3>
              <Surface pad="none" divided className="s-card">
                {[models[1], models[0]].map((m) => (
                  <div key={m.provider} className="s-row subscription">
                    <Mark model={m} />
                    <div className="s-lbl">
                      <strong>{providerRoute(m.provider)![0]}</strong>
                      <span className="s-desc">
                        {company(m)} laskuttaa sinua.
                      </span>
                    </div>
                    <span className="connected">
                      <Icon name="check" /> Yhdistetty
                    </span>
                  </div>
                ))}
              </Surface>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const variants = ["Rivi", "Lista", "Pari"].map((name, direction) => {
  const item = document.createElement("button");
  item.className = "proto-picker-item";
  item.textContent = name;
  picker.append(item);
  return () => <Settings direction={direction} />;
});
document.body.append(picker);
// An opaque Habitat frame cannot rewrite the enclosing view's URL.
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "SecurityError")) throw e;
    }
  },
});
