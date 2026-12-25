import { type ReactNode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Schedules.css";
import "../../../../web/src/components/ScheduledWake.css";
import registry from "../../../../runtime/core/providerregistry/routes.json";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { pickerRoutes } from "../../../../web/src/app/modelPickerRoutes";
import type { Schedule, ScheduleRun } from "../../../../web/src/app/schedules";
import {
  cadenceText,
  clockOf,
  duration,
  failureTimeline,
  failureTitle,
  fullTime,
  runStateLabel,
  runsSummary,
  shortDay,
} from "../../../../web/src/app/scheduleWords";
import type { ServerAIView } from "../../../../web/src/app/serverAI";
import { Callout } from "../../../../web/src/components/Callout";
import {
  ControlButton,
  Segmented,
} from "../../../../web/src/components/ControlElements";
import {
  AssistantMessage,
  UserMessage,
} from "../../../../web/src/components/Conversation";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { providerRoute } from "../../../../web/src/components/ModelField";
import {
  type ListPick,
  ModelListPicker,
} from "../../../../web/src/components/ModelListPicker";
import { modelDisplayName } from "../../../../web/src/components/modelPresentation";
import { ServiceFailureRow } from "../../../../web/src/components/ServiceFailureRow";
import { Badge } from "../../../../web/src/components/Status";
import { schedulesText } from "../../../../web/src/text/schedules";
import { initialTheme } from "../../lib/view-theme.js";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import "./round.css";

export const title = "Ajastusten varamalli";
export const check = {
  ready: ".vm-bar",
  clicks: [
    [
      "[data-choose=aamu]",
      "[data-testid='model-anthropic-claude-sonnet-5-5']",
      "[data-testid='model-openai-codex-gpt-6.1-luna']",
      "[data-save]",
      "[data-testid=segment-m2]",
      "[data-open=aamu]",
      "[data-testid=segment-m3]",
      "[data-open=aamu]",
      "[data-run='43']",
      "[data-testid=segment-m3]",
      "[data-open=kirj]",
    ],
    [
      "[data-choose=common]",
      "[data-testid='model-anthropic-claude-sonnet-5-5']",
      "[data-testid='model-openai-codex-gpt-6.1-luna']",
      "[data-save]",
      "[data-testid=segment-m2]",
      "[data-open=kuuk]",
      "[data-choose=kuuk]",
      "[data-testid=segment-m3]",
      "[data-open=aamu]",
      "[data-run='42']",
      "[data-testid=segment-m3]",
      "[data-open=kirj]",
    ],
    [
      "[data-choose=aamu]",
      "[data-testid='model-anthropic-claude-sonnet-5-5']",
      "[data-testid='model-openai-codex-gpt-6.1-luna']",
      "[data-save]",
      "[data-testid=segment-m2]",
      "[data-open=aamu]",
      "[data-testid=segment-m3]",
      "[data-open=aamu]",
      "[data-run='43']",
      "[data-testid=segment-m3]",
      "[data-open=kirj]",
      "[data-choose=kirj]",
    ],
  ],
};

setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme([
  "light",
  "dark",
  "contrast",
]);
const t = schedulesText.fi;

// ---------- Synthetic catalog and schedules ----------
const OPUS = "claude-bridge/claude-opus-5-5";
const SONNET = "claude-bridge/claude-sonnet-5-5";
const LUNA = "openai-codex/gpt-6.1-luna";
const API = "anthropic/claude-sonnet-5-5";
const models = [
  { provider: "claude-bridge", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
  {
    provider: "claude-bridge",
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
  },
  { provider: "openai-codex", id: "gpt-6.1-sol", name: "GPT-6.1 Sol" },
  { provider: "openai-codex", id: "gpt-6.1-luna", name: "GPT-6.1 Luna" },
  { provider: "kimi-coding", id: "k3", name: "Kimi K3" },
  { provider: "anthropic", id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
];
const routes = pickerRoutes({
  schema_version: 1,
  region: "global",
  world: "both",
  routes: (registry as ServerAIView["routes"]).filter((r) =>
    models.some((m) => m.provider === r.provider),
  ),
});
const providerOf = (pair: string) => pair.split("/")[0];
const pickOf = (pair?: string | null): ListPick | undefined =>
  pair
    ? { provider: providerOf(pair), model: pair.slice(pair.indexOf("/") + 1) }
    : undefined;
const nameOf = (pair: string) => modelDisplayName(pair, models);
const routeName = (pair: string) => providerRoute(providerOf(pair)) ?? "";
const metered = (pair: string) =>
  routes.find((r) => r.provider === providerOf(pair))?.group === "key";
/** A metered model never appears by its bare name: Sonnet can be either. */
const fullName = (pair: string) =>
  metered(pair)
    ? `${nameOf(pair)}, ${routeName(pair)}, maksu käytön mukaan`
    : nameOf(pair);

const at = (d: number, h: number, m: number, month = 11) =>
  new Date(2026, month, d, h, m).toISOString();
type Sid = "aamu" | "kirj" | "kuuk";
type Run = ScheduleRun & {
  /** The fallback that did, or tried to do, the run. */
  by?: string;
  how?: "start" | "middle" | "person";
};
type Moment = 1 | 2 | 3;
type Row = Schedule & { runs: Run[]; id: Sid };
type State = {
  rows: Row[];
  common: string | null;
  /** undefined follows the common choice (direction 2) or means none. */
  own: Partial<Record<Sid, string | null>>;
  since: Partial<Record<Sid, string>>;
};

const claudeLimit = (day: number): Run["failure_evidence"] => ({
  cause: "provider_usage_limit",
  model: OPUS,
  window: "five_hour",
  resets_at: at(day, 9, 10),
});
const done = (
  n: number,
  day: number,
  h: number,
  mins: number,
  extra: Partial<Run> = {},
): Run => ({
  n,
  state: "done",
  due_at: at(day, h, 30),
  started_at: at(day, h, 30),
  ended_at: at(day, h, 30 + mins),
  agent_id: `pi:${n}`,
  trigger: "schedule",
  model: OPUS,
  ...extra,
});
const failed = (
  n: number,
  day: number,
  h: number,
  mins: number,
  extra: Partial<Run> = {},
): Run =>
  done(n, day, h, mins, {
    state: "failed",
    reason: "turn_error",
    failure_evidence: claudeLimit(day),
    ...extra,
  });

function preset(direction: number, moment: Moment): State {
  const later = moment === 3;
  const person = direction === 2 && moment > 1;
  const thursday = (n: number, h: number, mins: number): Run =>
    person
      ? done(n, 17, h, mins, {
          by: LUNA,
          how: "person",
          ended_at: at(17, 8, 12),
          failure_evidence: claudeLimit(17),
        })
      : failed(n, 17, h, mins);
  const base = {
    zone: "Europe/Helsinki",
    cadence_text: "",
    state: "active" as const,
    new: false,
    run_count: 0,
    created_by: { agent_id: null, at: at(5, 9, 0), what: "created" as const },
  };
  const aamu = [
    thursday(39, 5, 0),
    done(38, 16, 5, 6),
    done(37, 15, 5, 7),
  ];
  const kirj = [thursday(18, 6, 4), done(17, 16, 6, 9), done(16, 15, 6, 8)];
  if (later) {
    aamu.unshift(
      done(43, 21, 5, 6, {
        by: LUNA,
        how: "start",
        failure_evidence: claudeLimit(21),
      }),
      done(42, 20, 5, 9, {
        by: LUNA,
        how: "middle",
        failure_evidence: claudeLimit(20),
      }),
      done(41, 19, 5, 6),
      done(40, 18, 5, 6),
    );
    kirj.unshift(failed(20, 21, 6, 0, { by: LUNA }), done(19, 18, 6, 8));
  }
  const attention = (runs: Run[]) =>
    moment === 1 || (later && runs[0].state === "failed") ? runs[0] : null;
  const rows: Row[] = [
    {
      ...base,
      id: "aamu",
      name: "Aamukatsaus",
      workspace_id: "asiakaspalvelu",
      every: "daily",
      time: "05:30",
      model: OPUS,
      notify: "always",
      prompt:
        "Kokoa yön aikana tulleet tukipyynnöt, nosta esiin kiireiset ja lähetä yhteenveto tiimin kanavalle ennen kello kuutta.",
      next_run_at: at(later ? 22 : 18, 5, 30),
      runs: aamu,
      attention_run: attention(aamu),
    },
    {
      ...base,
      id: "kirj",
      name: "Riippuvuuksien tarkistus",
      workspace_id: "kotisivu",
      every: "weekdays",
      time: "06:30",
      model: OPUS,
      notify: "attention",
      prompt:
        "Tarkista riippuvuuksien uudet versiot. Tee päivityksestä haara ja aja testit.",
      next_run_at: at(later ? 22 : 18, 6, 30),
      runs: kirj,
      attention_run: attention(kirj),
    },
    {
      ...base,
      id: "kuuk",
      name: "Kuukausikooste",
      workspace_id: "raportit",
      every: "monthly",
      day: 1,
      time: "07:30",
      model: SONNET,
      notify: "always",
      prompt: "Tee edellisen kuun tukipyynnöistä kooste kaavioineen.",
      next_run_at: at(1, 7, 30, 12),
      runs: [
        done(4, 1, 7, 12, {
          model: SONNET,
          ...(person
            ? {
                by: API,
                how: "person" as const,
                failure_evidence: { ...claudeLimit(1)!, model: SONNET },
              }
            : {}),
        }),
      ],
      attention_run: null,
    },
  ];
  if (moment === 1) return { rows, common: null, own: {}, since: {} };
  if (direction === 1)
    return { rows, common: LUNA, own: { kuuk: API }, since: {} };
  return {
    rows,
    common: null,
    own: { aamu: LUNA, kirj: LUNA, kuuk: API },
    since:
      direction === 2
        ? { aamu: at(17, 8, 6), kirj: at(17, 8, 7), kuuk: at(1, 9, 0) }
        : {},
  };
}

/** What a run of this schedule would fall back to now. */
function fallbackOf(state: State, s: Row, direction: number) {
  const own = state.own[s.id];
  const pair = own === undefined && direction === 1 ? state.common : own;
  return pair && pair !== s.model ? pair : undefined;
}

const variants = [
  {
    name: "Ajastuksessa",
    line: "Varamalli valitaan kullekin ajastukselle erikseen, sen oman mallin alta.",
  },
  {
    name: "Yhteinen",
    line: "Yksi varamalli kaikille ajastuksille, listan yläpuolelta. Yksittäinen ajastus voi poiketa siitä.",
  },
  {
    name: "Ajosta",
    line: "Varamallia ei valita etukäteen. Epäonnistunut ajo jatkuu valitsemallasi mallilla, ja valinta voi jäädä voimaan.",
  },
];
const sentenceEnd = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);
const cause = (r: Run) => sentenceEnd(failureTitle(r));
const lunaLimit = "mallipalvelun käyttökiintiö on käytetty loppuun";

// ---------- The one chooser every direction opens ----------
function Chooser({
  heading,
  intro,
  selected,
  users,
  none,
  blocked,
  onClose,
  actions,
  onSave,
  saveLabel = "Tallenna varamalli",
}: {
  heading: string;
  intro: string;
  selected?: string | null;
  /** Schedules this fallback would cover: their own route may be empty. */
  users: Row[];
  /** The row for not choosing one, or for following the common choice. */
  none?: { label: string; detail?: string; chosen: boolean };
  /** The model itself is not its own fallback. */
  blocked?: { pair: string; reason: string };
  onClose: () => void;
  onSave?: (pair: string | null) => void;
  saveLabel?: string;
  actions?: (pair?: string) => ReactNode;
}) {
  const [draft, setDraft] = useState<string | null | undefined>(
    none?.chosen ? null : (selected ?? undefined),
  );
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const same = draft
    ? users.filter((s) => providerOf(s.model ?? "") === providerOf(draft))
    : [];
  return (
    <section className="sc-model-setting vm-chooser" data-testid="chooser">
      <h3 ref={ref} tabIndex={-1}>
        {heading}
      </h3>
      <p className="sc-note">{intro}</p>
      <div className="sc-model-choice">
        <ModelListPicker
          models={models}
          routes={routes}
          ready={() => true}
          selected={pickOf(draft)}
          onSelect={(p) => setDraft(`${p.provider}/${p.model}`)}
          unavailable={(m) =>
            m.provider === "kimi-coding"
              ? t.chatOnly
              : blocked?.pair === `${m.provider}/${m.id}`
                ? blocked.reason
                : undefined
          }
          auto={
            none && {
              label: none.label,
              detail: none.detail ?? "",
              selected: draft === null,
              onSelect: () => setDraft(null),
            }
          }
          showLinks={false}
          nested
        />
      </div>
      <div className="vm-notes" aria-live="polite">
        {draft && metered(draft) ? (
          <p data-testid="metered-note">
            <strong>{routeName(draft)}: maksu käytön mukaan.</strong> Varamallin
            ajot laskutetaan sinulta.
          </p>
        ) : null}
        {same.length && draft ? (
          <p data-testid="same-route-note">
            <strong>Sama {routeName(draft)}</strong> kuin{" "}
            {users.length === 1
              ? "ajastuksen omalla mallilla"
              : `ajastuksilla ${same.map((s) => s.name).join(", ")}`}
            . Jos tilauksen kiintiö loppuu, varamallikaan ei ehkä toimi.
          </p>
        ) : null}
      </div>
      <div className="sc-actions">
        {actions ? (
          actions(draft ?? undefined)
        ) : (
          <ControlButton
            size="row"
            variant="primary"
            data-save=""
            isDisabled={draft === undefined}
            onPress={() => draft !== undefined && onSave?.(draft)}
          >
            {saveLabel}
          </ControlButton>
        )}
        <ControlButton size="row" variant="quiet" data-close="" onPress={onClose}>
          {t.closeModel}
        </ControlButton>
      </div>
    </section>
  );
}

// ---------- The page ----------
type Editing = { what: "fallback" | "primary"; id: Sid | "common" };
type Api = {
  direction: (n: number) => void;
  moment: (n: Moment) => void;
  open: (id?: Sid) => void;
  choose: () => void;
  run: (id: Sid, n: number) => void;
};
const params = new URLSearchParams(location.search);
// The moment survives a change of direction, so the same moment is compared.
let currentMoment = ([1, 2, 3].find((n) => String(n) === params.get("m")) ??
  1) as Moment;
let page: Omit<Api, "direction"> | undefined;
const narrowQuery = () => matchMedia("(max-width: 800px)");

function Page({ direction }: { direction: number }) {
  const [moment, setMoment] = useState<Moment>(currentMoment);
  const [state, setState] = useState(() => preset(direction, currentMoment));
  const [narrow, setNarrow] = useState(() => narrowQuery().matches);
  // On a phone the first moment opens where the choice is made.
  const start = (m: Moment): Sid | undefined =>
    m === 1 && direction !== 1 ? "aamu" : undefined;
  const [chosen, setChosen] = useState<Sid | undefined>(start(currentMoment));
  const [editing, setEditing] = useState<Editing>();
  const [conversation, setConversation] = useState<{ id: Sid; n: number }>();
  const [said, setSaid] = useState("");
  const live = useRef(true);
  const generation = useRef(0);
  useEffect(() => {
    live.current = true;
    const m = narrowQuery();
    const change = () => setNarrow(m.matches);
    m.addEventListener("change", change);
    return () => {
      live.current = false;
      m.removeEventListener("change", change);
    };
  }, []);
  const go = (m: Moment) => {
    generation.current++;
    currentMoment = m;
    setMoment(m);
    setState(preset(direction, m));
    setChosen(start(m));
    setEditing(undefined);
    setConversation(undefined);
    setSaid("");
    const url = new URL(location.href);
    url.searchParams.set("m", String(m));
    replaceURL(null, "", url);
  };
  const open = (id?: Sid) => {
    setChosen(id);
    setEditing(undefined);
    setConversation(undefined);
  };
  page = {
    moment: go,
    open,
    choose: () => {
      const id = chosen ?? "aamu";
      setConversation(undefined);
      if (direction !== 1) setChosen(id);
      setEditing({ what: "fallback", id: direction === 1 ? "common" : id });
    },
    run: (id, n) => {
      setChosen(id);
      setConversation({ id, n });
    },
  };
  const closeEditor = () => {
    const id = editing?.id;
    const what = editing?.what;
    setEditing(undefined);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          what === "primary" ? "[data-primary]" : `[data-choose=${id}]`,
        )
        ?.focus(),
    );
  };
  const patch = (id: Sid, fn: (s: Row) => Row) =>
    setState((v) => ({
      ...v,
      rows: v.rows.map((s) => (s.id === id ? fn(s) : s)),
    }));

  // This morning Claude's quota is out; on the third morning ChatGPT's too.
  const out = (pair: string) =>
    providerOf(pair) === "claude-bridge" ||
    (moment === 3 && providerOf(pair) === "openai-codex");
  const now = moment === 3 ? at(21, 8, 5) : at(17, 8, 5);
  const later = moment === 3 ? at(21, 8, 11) : at(17, 8, 11);
  const settle = (id: Sid, n: number, result: Partial<Run>) => {
    const mine = generation.current;
    setTimeout(() => {
      if (!live.current || mine !== generation.current) return;
      patch(id, (s) => {
        const runs = s.runs.map((r) => (r.n === n ? { ...r, ...result } : r));
        const run = runs.find((r) => r.n === n);
        return {
          ...s,
          runs,
          attention_run: run?.state === "failed" ? run : null,
        };
      });
    }, 1500);
  };
  const outcome = (primary: string, by?: string): Partial<Run> => {
    const limit = {
      ...claudeLimit(moment === 3 ? 21 : 17)!,
      model: primary,
    };
    if (!out(primary)) return { state: "done", ended_at: later };
    if (by && !out(by))
      return { state: "done", ended_at: later, by, failure_evidence: limit };
    return {
      state: "failed",
      reason: "turn_error",
      ended_at: now,
      by,
      failure_evidence: limit,
    };
  };
  const runNow = (s: Row) => {
    const n = (s.runs[0].n ?? 0) + 1;
    patch(s.id, (x) => ({
      ...x,
      runs: [
        {
          n,
          state: "running",
          due_at: now,
          started_at: now,
          agent_id: `pi:${n}`,
          trigger: "person",
          model: s.model,
        },
        ...x.runs,
      ],
    }));
    setSaid(t.runStarted);
    settle(s.id, n, {
      ...outcome(s.model ?? "", fallbackOf(state, s, direction)),
      how: "start",
    });
  };
  /** Direction 3: the failed run itself goes on with another model. */
  const continueRun = (s: Row, r: Run, pair: string, keep: boolean) => {
    if (keep)
      setState((v) => ({
        ...v,
        own: { ...v.own, [s.id]: pair },
        since: { ...v.since, [s.id]: now },
      }));
    patch(s.id, (x) => ({
      ...x,
      attention_run: null,
      runs: x.runs.map((y) => (y.n === r.n ? { ...y, state: "running" } : y)),
    }));
    setEditing(undefined);
    setSaid(
      keep
        ? `Ajo jatkuu mallilla ${nameOf(pair)}. Se on nyt myös ajastuksen varamalli.`
        : `Ajo jatkuu mallilla ${nameOf(pair)}. Seuraaviin ajoihin valinta ei vaikuta.`,
    );
    settle(s.id, r.n ?? 0, { ...outcome(s.model ?? "", pair), how: "person" });
  };
  const saveFallback = (id: Sid | "common", pair: string | null) => {
    setState((v) =>
      id === "common"
        ? { ...v, common: pair }
        : {
            ...v,
            own: {
              ...v.own,
              [id]: direction === 1 && pair === null ? undefined : pair,
            },
            since: { ...v.since, [id]: undefined },
          },
    );
    setSaid(
      pair
        ? "Varamalli tallennettu."
        : id !== "common" && direction === 1
          ? "Ajastus käyttää yhteistä varamallia."
          : "Varamalli poistettu.",
    );
    closeEditor();
  };

  const s =
    state.rows.find((x) => x.id === chosen) ??
    (narrow ? undefined : state.rows[0]);
  const runRow = state.rows.find((x) => x.id === conversation?.id);
  const run = runRow?.runs.find((r) => r.n === conversation?.n);
  const attention = state.rows.filter((x) => x.attention_run).length;
  const active = state.rows.filter((x) => x.state === "active").length;
  return (
    <>
      <header className="vm-bar" data-direction={direction + 1}>
        <p>
          <strong>{variants[direction].name}.</strong> {variants[direction].line}
        </p>
        <div className="vm-moment">
          <Segmented
            label="Hetki"
            size="row"
            value={`m${moment}`}
            onChange={(v) => go(Number(v[1]) as Moment)}
            options={[
              { id: "m1", label: "1 Valinta" },
              { id: "m2", label: "2 Ajastus" },
              { id: "m3", label: "3 Aamulla" },
            ]}
          />
          <span>
            Nyt on {fullTime(now)}.{" "}
            {moment === 1
              ? "Claude-tilauksen kiintiö loppui yöllä, ja kaksi ajoa jäi tekemättä."
              : moment === 2
                ? "Varamalli on valittu."
                : "Claude-tilauksen kiintiö loppui taas yöllä."}
          </span>
        </div>
      </header>
      <section className="sc-page vm-page" data-moment={moment}>
        {run && runRow ? (
          <Conversation
            s={runRow}
            run={run}
            onBack={() => setConversation(undefined)}
          />
        ) : (
          <>
            {!narrow || !s ? (
              <header>
                <h1>{t.title}</h1>
                <p className="sc-note">{t.lead(active, attention)}</p>
              </header>
            ) : null}
            {said ? (
              <p className="sc-said" role="status">
                {said}
              </p>
            ) : null}
            {direction === 1 && (!narrow || !s) ? (
              <div className="vm-common" data-testid="common-fallback">
                <ModelLine
                  label="Yhteinen varamalli"
                  pair={state.common ?? undefined}
                  empty="Ei valittu"
                  detail="Kaikille ajastuksille, joilla ei ole omaa valintaa."
                  action={state.common ? "Vaihda" : "Valitse"}
                  expanded={editing?.id === "common"}
                  onPress={() =>
                    editing?.id === "common"
                      ? closeEditor()
                      : setEditing({ what: "fallback", id: "common" })
                  }
                  attrs={{ "data-choose": "common" }}
                />
                {editing?.id === "common" ? (
                  <Chooser
                    heading="Valitse ajastusten yhteinen varamalli"
                    intro="Varamalli tekee ajon, kun ajastuksen omaa mallia ei voi käyttää."
                    selected={state.common}
                    users={state.rows.filter(
                      (x) => state.own[x.id] === undefined,
                    )}
                    none={{ label: "Ei varamallia", chosen: !state.common }}
                    onClose={closeEditor}
                    onSave={(pair) => saveFallback("common", pair)}
                  />
                ) : null}
              </div>
            ) : null}
            <div className="sc-layout">
              {!narrow || !s ? (
                <ul className="sc-list" aria-label={t.list}>
                  {state.rows.map((x) => (
                    <ListRow
                      key={x.id}
                      s={x}
                      fallback={fallbackOf(state, x, direction)}
                      current={s?.id === x.id}
                      onOpen={() => open(x.id)}
                    />
                  ))}
                </ul>
              ) : null}
              {s ? (
                <div className="sc-detail-pane">
                  <Detail
                    key={`${s.id}-${moment}`}
                    s={s}
                    direction={direction}
                    state={state}
                    narrow={narrow}
                    runsOpen={moment === 3}
                    editing={editing?.id === s.id ? editing : undefined}
                    onEdit={(what) =>
                      editing?.id === s.id && editing.what === what
                        ? closeEditor()
                        : setEditing({ what, id: s.id })
                    }
                    onCloseEditor={closeEditor}
                    onBack={() => open()}
                    onRun={() => runNow(s)}
                    onPause={() => {
                      const pause = s.state === "active";
                      patch(s.id, (x) => ({
                        ...x,
                        state: pause ? "paused" : "active",
                      }));
                      setSaid(pause ? t.paused(s.name) : t.resumed(s.name));
                    }}
                    onAcknowledge={() => {
                      patch(s.id, (x) => ({ ...x, attention_run: null }));
                      setSaid(t.failure.acknowledged);
                    }}
                    onPrimary={(pair) => {
                      patch(s.id, (x) => ({ ...x, model: pair }));
                      setSaid(t.modelSaved);
                      closeEditor();
                    }}
                    onFallback={(pair) => saveFallback(s.id, pair)}
                    onNoFallback={() => {
                      setState((v) => ({
                        ...v,
                        own: { ...v.own, [s.id]: null },
                      }));
                      setSaid("Tällä ajastuksella ei ole varamallia.");
                      closeEditor();
                    }}
                    onContinue={(r, pair, keep) => continueRun(s, r, pair, keep)}
                    onOpenRun={(n) => setConversation({ id: s.id, n })}
                  />
                </div>
              ) : null}
            </div>
          </>
        )}
      </section>
    </>
  );
}

function ModelLine({
  label,
  pair,
  empty,
  detail,
  action,
  expanded,
  onPress,
  attrs,
}: {
  label: string;
  pair?: string;
  empty?: string;
  detail?: string;
  action?: string;
  expanded: boolean;
  onPress: () => void;
  attrs: Record<string, string>;
}) {
  return (
    <div className="vm-line">
      <span className="vm-label">{label}</span>
      <span className="vm-value">
        {pair ? (
          <>
            <strong>{nameOf(pair)}</strong>{" "}
            <span>
              {routeName(pair)}
              {metered(pair) ? " · maksu käytön mukaan" : ""}
            </span>
          </>
        ) : (
          <strong>{empty}</strong>
        )}
        {detail ? <small>{detail}</small> : null}
      </span>
      {action ? (
        <ControlButton
          size="row"
          variant="secondary"
          aria-expanded={expanded}
          aria-label={`${action}: ${label.toLowerCase()}`}
          onPress={onPress}
          {...attrs}
        >
          {action}
        </ControlButton>
      ) : null}
    </div>
  );
}

function Badges({ s, inDetail }: { s: Row; inDetail?: boolean }) {
  const running = s.runs[0].state === "running";
  return (
    <span className="sc-badges">
      {running ? <Badge label={t.runningBadge} tone="info" /> : null}
      {s.state === "paused" ? (
        <Badge label={t.health.paused} tone="neutral" />
      ) : s.attention_run ? (
        inDetail ? null : (
          <Badge label={t.health.failed} tone="danger" />
        )
      ) : running ? null : (
        <Badge label={t.health.ok} tone="success" />
      )}
    </span>
  );
}

function ListRow({
  s,
  fallback,
  current,
  onOpen,
}: {
  s: Row;
  fallback?: string;
  current: boolean;
  onOpen: () => void;
}) {
  const latest = s.runs[0];
  return (
    <li>
      <button
        type="button"
        className="sc-row"
        data-open={s.id}
        aria-current={current ? "true" : undefined}
        onClick={onOpen}
      >
        <span className="sc-row-name">{s.name}</span>
        <span className="sc-row-state">
          <Badges s={s} />
        </span>
        <span className="sc-row-meta">
          <Icon name="clock" />
          <span>{cadenceText(s)}</span>
          <span aria-hidden="true">·</span>
          <code>{s.workspace_id}</code>
        </span>
        <span className="sc-row-meta">
          {nameOf(s.model ?? "")}
          {fallback ? ` · varalla ${fullName(fallback)}` : ""}
        </span>
        {latest.state === "done" && latest.by ? (
          <span className="sc-row-meta vm-used">
            Viimeisin ajo varamallilla {fullName(latest.by)}
          </span>
        ) : null}
        <span className="sc-row-meta">
          {s.state === "active" && s.next_run_at
            ? `${t.nextRun} ${fullTime(s.next_run_at)}`
            : t.noRuns.person("tänään")}
        </span>
      </button>
    </li>
  );
}

function Detail({
  s,
  direction,
  state,
  narrow,
  runsOpen,
  editing,
  onEdit,
  onCloseEditor,
  onBack,
  onRun,
  onPause,
  onAcknowledge,
  onPrimary,
  onFallback,
  onNoFallback,
  onContinue,
  onOpenRun,
}: {
  s: Row;
  direction: number;
  state: State;
  narrow: boolean;
  runsOpen: boolean;
  editing?: Editing;
  onEdit: (what: Editing["what"]) => void;
  onCloseEditor: () => void;
  onBack: () => void;
  onRun: () => void;
  onPause: () => void;
  onAcknowledge: () => void;
  onPrimary: (pair: string) => void;
  onFallback: (pair: string | null) => void;
  onNoFallback: () => void;
  onContinue: (r: Run, pair: string, keep: boolean) => void;
  onOpenRun: (n: number) => void;
}) {
  const own = state.own[s.id];
  const fallback = fallbackOf(state, s, direction);
  const running = s.runs[0].state === "running";
  const failure = s.attention_run as Run | null;
  const latest = s.runs[0];
  const since = state.since[s.id];
  // The direction's own choice, or the common one it would follow.
  const chosen = own === undefined && direction === 1 ? state.common : own;
  const clash = !!chosen && chosen === s.model;
  const choosing = editing?.what === "fallback";
  const fromRun = direction === 2 && !!failure;
  const chooser = !choosing ? null : fromRun && failure ? (
    <Chooser
      heading="Jatka ajoa toisella mallilla"
      intro={
        duration(failure) === "alle minuutin"
          ? "Agentti ei ehtinyt aloittaa. Uusi malli tekee ajon samassa keskustelussa."
          : "Agentti ehti jo aloittaa. Uusi malli jatkaa samasta keskustelusta eikä aloita alusta."
      }
      users={[s]}
      blocked={{ pair: s.model ?? "", reason: "Ei käytettävissä" }}
      onClose={onCloseEditor}
      actions={(pair) => (
        <>
          <ControlButton
            size="row"
            variant="primary"
            data-save=""
            isDisabled={!pair}
            onPress={() => pair && onContinue(failure, pair, true)}
          >
            Jatka ja käytä jatkossakin
          </ControlButton>
          <ControlButton
            size="row"
            variant="secondary"
            data-once=""
            isDisabled={!pair}
            onPress={() => pair && onContinue(failure, pair, false)}
          >
            Jatka vain tämä ajo
          </ControlButton>
        </>
      )}
    />
  ) : (
    <Chooser
      heading="Valitse ajastukselle varamalli"
      intro={`Varamalli tekee ajon, kun ${nameOf(s.model ?? "")} ei ole käytettävissä.`}
      selected={own}
      users={[s]}
      none={
        direction === 1
          ? {
              label: `Yhteinen: ${state.common ? fullName(state.common) : "ei valittu"}`,
              chosen: own === undefined,
            }
          : { label: "Ei varamallia", chosen: !own }
      }
      blocked={{ pair: s.model ?? "", reason: "Ajastuksen oma malli" }}
      onClose={onCloseEditor}
      onSave={onFallback}
    />
  );
  return (
    <article className="sc-detail" aria-labelledby="vm-title">
      {narrow ? (
        <ControlButton
          className="sc-back"
          variant="quiet"
          size="row"
          presentation="back"
          data-testid="schedule-back"
          onPress={onBack}
        >
          {t.back}
        </ControlButton>
      ) : null}
      <header className="sc-detail-head">
        <div className="sc-detail-title">
          <h2 id="vm-title">{s.name}</h2>
          <Badges s={s} inDetail />
        </div>
        <div className="sc-actions">
          <ControlButton
            size="row"
            variant="secondary"
            data-run-now=""
            isDisabled={running}
            onPress={onRun}
          >
            <Icon name="run" />
            {t.runNow}
          </ControlButton>
          <ControlButton
            size="row"
            variant="secondary"
            data-pause=""
            onPress={onPause}
          >
            <Icon name={s.state === "active" ? "stop" : "restore"} />
            {s.state === "active" ? t.pause : t.resume}
          </ControlButton>
        </div>
      </header>
      {failure ? (
        <Failure
          s={s}
          run={failure}
          action={
            <>
              {direction === 2 ? (
                <ControlButton
                  size="row"
                  variant="primary"
                  data-choose={s.id}
                  aria-expanded={choosing}
                  onPress={() => onEdit("fallback")}
                >
                  Jatka toisella mallilla
                </ControlButton>
              ) : null}
              <ControlButton
                size="row"
                variant="secondary"
                data-acknowledge=""
                onPress={onAcknowledge}
              >
                {t.failure.acknowledge}
              </ControlButton>
            </>
          }
        />
      ) : latest.state === "done" && latest.by ? (
        <Callout
          tone="neutral"
          heading="h3"
          role="note"
          data-testid="fallback-used"
          title={`Viimeisimmän ajon teki varamalli ${fullName(latest.by)}`}
          action={
            <ControlButton
              size="row"
              variant="secondary"
              onPress={() => onOpenRun(latest.n ?? 0)}
            >
              Avaa ajo
            </ControlButton>
          }
        >
          {nameOf(latest.model ?? "")}: {cause(latest)}. Seuraava ajo alkaa taas
          omalla mallilla, jos se on käytettävissä.
        </Callout>
      ) : null}
      {fromRun ? chooser : null}
      <div className="vm-models">
        <ModelLine
          label={t.facts.model}
          pair={s.model}
          action="Vaihda"
          expanded={editing?.what === "primary"}
          onPress={() => onEdit("primary")}
          attrs={{ "data-primary": "" }}
        />
        {editing?.what === "primary" ? (
          <Chooser
            heading={t.chooseModel}
            intro={t.modelOnlyHere}
            selected={s.model}
            users={[]}
            blocked={
              fallback
                ? { pair: fallback, reason: "Ajastuksen varamalli" }
                : undefined
            }
            onClose={onCloseEditor}
            onSave={(pair) => pair && onPrimary(pair)}
            saveLabel={t.saveModel}
          />
        ) : null}
        {/* Direction 3 has no empty row: there is nothing to prepare. */}
        {direction !== 2 || own ? (
          <ModelLine
            label="Varamalli"
            pair={fallback}
            empty={own === null || clash ? "Ei varamallia" : "Ei valittu"}
            detail={
              clash
                ? "Yhteinen varamalli on tämän ajastuksen oma malli."
                : direction === 1
                  ? own === undefined
                    ? "Yhteinen kaikille ajastuksille"
                    : "Vain tällä ajastuksella"
                  : since
                    ? `Valitsit epäonnistuneesta ajosta ${shortDay(since)}`
                    : fallback
                      ? undefined
                      : "Ajo epäonnistuu, jos mallia ei voi käyttää."
            }
            action={
              // While a run waits for a model, its own button is the way.
              fromRun
                ? undefined
                : direction === 1 && own === undefined
                ? "Valitse oma"
                : own
                  ? "Vaihda"
                  : "Valitse"
            }
            expanded={choosing}
            onPress={() => onEdit("fallback")}
            attrs={{ "data-choose": s.id }}
          />
        ) : null}
        {direction === 1 && choosing && own !== null ? (
          <ControlButton
            size="inline"
            variant="quiet"
            data-none=""
            onPress={onNoFallback}
          >
            Ei varamallia tälle ajastukselle
          </ControlButton>
        ) : null}
        {fromRun ? null : chooser}
      </div>
      <section className="sc-hero" aria-label={t.title}>
        <div
          className="sc-when"
          data-paused={s.state !== "active" ? "" : undefined}
        >
          <Icon name="clock" className="sc-when-icon" aria-hidden="true" />
          <div>
            <p className="sc-when-main">{cadenceText(s)}</p>
            <p className="sc-when-sub">
              {s.state === "active" && s.next_run_at ? (
                <>
                  {t.nextRun} <strong>{fullTime(s.next_run_at)}</strong>
                </>
              ) : (
                t.noRuns.person("tänään")
              )}
              {" · "}
              {t.inWorkspace} <code>{s.workspace_id}</code>
            </p>
          </div>
        </div>
        <section className="sc-prompt">
          <h3 className="sc-label">{t.promptLabel}</h3>
          <ol className="ah-feed sc-feed">
            <li data-kind="user">
              <Prompt s={s} />
            </li>
          </ol>
        </section>
      </section>
      <details className="sc-item" open={runsOpen}>
        <summary>
          {t.panes.runs}
          <small>{runsSummary(s)}</small>
        </summary>
        <div className="sc-panel">
          <div className="sc-pane">
            <ol className="sc-runs">
              {s.runs.map((r) => (
                <RunRow key={r.n} r={r} onOpen={() => onOpenRun(r.n ?? 0)} />
              ))}
            </ol>
            <p className="sc-note">{t.runsNote}</p>
          </div>
        </div>
      </details>
    </article>
  );
}

const Prompt = ({ s }: { s: Row }) => (
  <UserMessage
    speaker={t.scheduler}
    sourceText={s.prompt}
    onCopy={() => void navigator.clipboard?.writeText(s.prompt).catch(() => {})}
  >
    <Markdown text={s.prompt} />
  </UserMessage>
);

function RunRow({ r, onOpen }: { r: Run; onOpen: () => void }) {
  const icon =
    r.state === "done" ? "check" : r.state === "failed" ? "warning" : "run";
  return (
    <li data-state={r.state}>
      <button
        type="button"
        className="sc-run"
        data-run={r.n}
        aria-label={t.openRun(
          t.runName(r.n ?? 0),
          fullTime(r.due_at),
          runStateLabel(r),
        )}
        aria-describedby={`vm-run-${r.n}`}
        onClick={onOpen}
      >
        <span className="sc-run-icon" aria-hidden="true">
          {r.state === "running" ? (
            <span className="sc-pulse" />
          ) : (
            <Icon name={icon} />
          )}
        </span>
        <span className="sc-run-when">
          {shortDay(r.due_at)} {clockOf(r.due_at)}
        </span>
        <span className="sc-run-state">{runStateLabel(r)}</span>
        <span className="sc-run-what" id={`vm-run-${r.n}`}>
          {r.state === "running" ? null : r.by ? (
            <>
              <span className="vm-by">
                {r.state === "failed"
                  ? "Kumpaakaan mallia ei voinut käyttää"
                  : r.how === "middle"
                    ? `Varamalli ${nameOf(r.by)} jatkoi kesken ajon`
                    : r.how === "person"
                      ? `Jatkoit mallilla ${fullName(r.by)}`
                      : `Varamalli ${fullName(r.by)}`}
              </span>
              <span className="sc-run-model">
                {nameOf(r.model ?? "")}: {cause(r)}
              </span>
              {r.state === "failed" ? (
                <span className="sc-run-model">
                  {nameOf(r.by)}: {lunaLimit}
                </span>
              ) : null}
            </>
          ) : r.state === "failed" ? (
            failureTitle(r)
          ) : (
            duration(r)
          )}
        </span>
      </button>
    </li>
  );
}

function Failure({
  s,
  run,
  action,
}: {
  s: Row;
  run: Run;
  action: ReactNode;
}) {
  const { events } = failureTimeline(
    run,
    s.state === "active" ? s.next_run_at : undefined,
  );
  return (
    <div role="note" data-testid="schedule-run-failed">
      <ServiceFailureRow
        className="sc-failure"
        status="info"
        message={
          <h3>
            {run.by
              ? "Ajo jäi tekemättä: kumpaakaan mallia ei voinut käyttää"
              : `${nameOf(run.model ?? "")} · ${failureTitle(run)}`}
          </h3>
        }
        detail={
          <>
            {run.by ? (
              <ul className="vm-both">
                <li>
                  {nameOf(run.model ?? "")}: {cause(run)}
                </li>
                <li>
                  Varamalli {nameOf(run.by)}: {lunaLimit}
                </li>
              </ul>
            ) : null}
            <ol className="sc-failure-timeline">
              {events.map(({ kind, at: when }) => (
                <li key={kind}>
                  <time dateTime={when}>{fullTime(when)}</time>
                  <span>
                    {kind === "reset" && run.by
                      ? `${nameOf(run.model ?? "")}: kiintiö uusiutuu`
                      : t.failure.event[kind]}
                  </span>
                </li>
              ))}
            </ol>
            <p>{t.failure.afterReset}</p>
          </>
        }
        action={<div className="sc-actions">{action}</div>}
      />
    </div>
  );
}

// ---------- A run's conversation ----------
const replies: Record<Sid, [string, string]> = {
  aamu: [
    "Luin yön 14 tukipyyntöä. Kolme on kiireisiä: kaksi kirjautumisongelmaa ja yksi kaksinkertainen lasku. Kirjoitan seuraavaksi yhteenvedon.",
    "Yhteenveto on tiimin kanavalla. Yöllä tuli **14 tukipyyntöä**, joista kolme on kiireisiä:\n\n- kaksi asiakasta ei pääse kirjautumaan\n- yksi asiakas sai saman laskun kahdesti",
  ],
  kirj: [
    "Kolmesta riippuvuudesta on uusi versio. Tein päivitykselle haaran, ja testit ovat ajamatta.",
    "Kolme riippuvuutta on päivitetty haaraan `paivitys-riippuvuudet`. Testit menivät läpi.",
  ],
  kuuk: [
    "Laskin marraskuun tukipyynnöt.",
    "Marraskuussa tuli **212 tukipyyntöä**, 9 % vähemmän kuin lokakuussa. Kooste kaavioineen on tiedostossa `kooste-marraskuu.html`.",
  ],
};
function HabitatLine({ children }: { children: ReactNode }) {
  return (
    <aside className="ah-wake-line ah-schedule-line" role="note">
      <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
      <span className="ah-wake-line-who">{t.habitat}</span>{" "}
      <span>{children}</span>
    </aside>
  );
}
function Conversation({
  s,
  run,
  onBack,
}: {
  s: Row;
  run: Run;
  onBack: () => void;
}) {
  const [partial, answer] = replies[s.id];
  const failedRun = run.state === "failed";
  // The first model had time to work: its text stays in the conversation.
  const began =
    run.how === "middle" ||
    (s.id === "kirj" && run.n === 18 && !!run.failure_evidence);
  const reason = `${nameOf(run.model ?? "")} ei ollut käytettävissä: ${cause(run)}.`;
  return (
    <article className="vm-conversation" data-testid="run-conversation">
      <ControlButton
        className="sc-back"
        variant="quiet"
        size="row"
        presentation="back"
        data-back=""
        onPress={onBack}
      >
        {s.name}
      </ControlButton>
      <h2>
        {s.name} · {shortDay(run.due_at)}
      </h2>
      <HabitatLine>
        {run.trigger === "person"
          ? t.runLinePerson(s.name, run.n ?? 0, fullTime(run.due_at))
          : t.runLine(s.name, run.n ?? 0, fullTime(run.due_at))}
      </HabitatLine>
      <ol className="ah-feed sc-feed">
        <li data-kind="user">
          <Prompt s={s} />
        </li>
      </ol>
      {began ? (
        <AssistantMessage streamState="interrupted" onCopy={() => {}}>
          <Markdown text={partial} />
        </AssistantMessage>
      ) : null}
      {run.failure_evidence ? (
        <HabitatLine>
          {reason}{" "}
          {run.state === "running"
            ? "Ajo jatkuu toisella mallilla."
            : failedRun
              ? run.by
                ? `Varamallia ${nameOf(run.by)} ei myöskään voinut käyttää: ${lunaLimit}. Ajo päättyi tähän.`
                : "Ajo päättyi tähän."
              : run.how === "person"
                ? `Jatkoit ajoa mallilla ${fullName(run.by ?? "")}.`
                : began
                  ? `Varamalli ${nameOf(run.by ?? "")} jatkoi tästä.`
                  : `Ajon teki varamalli ${nameOf(run.by ?? "")}.`}
        </HabitatLine>
      ) : null}
      {run.state === "done" ? (
        <AssistantMessage streamState="complete" onCopy={() => {}}>
          <Markdown text={answer} />
        </AssistantMessage>
      ) : null}
    </article>
  );
}

// ---------- Picker ----------
// An opaque Habitat frame cannot rewrite the enclosing view's URL.
function replaceURL(...args: Parameters<History["replaceState"]>) {
  try {
    history.replaceState(...args);
  } catch (e) {
    if (!(e instanceof DOMException && e.name === "SecurityError")) throw e;
  }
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
for (const { name } of variants) {
  const item = document.createElement("button");
  item.className = "proto-picker-item";
  item.textContent = name;
  picker.append(item);
}
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(
  stage,
  variants.map((_, i) => () => <Page key={i} direction={i} />),
  { replaceState: replaceURL },
);

// For a video or a test: every direction and moment without a pointer.
const api: Api = {
  direction: (n) =>
    picker
      .querySelectorAll<HTMLButtonElement>(".proto-picker-item")
      [n - 1]?.click(),
  moment: (n) => flushSync(() => page?.moment(n)),
  open: (id) => flushSync(() => page?.open(id)),
  choose: () => flushSync(() => page?.choose()),
  run: (id, n) => flushSync(() => page?.run(id, n)),
};
Object.assign(window, { varamalli: api });
