import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import schema from "../../../contracts/v1/site-api-limits.schema.json";
import { ControlButton, Segmented } from "../components/ControlElements";
import { NumberStepper } from "../components/NumberStepper";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { listComma } from "../i18n/facts";
import { siteAPIKeysText } from "../text/siteAPIKeys";
import { signInDeclined } from "./adminConfirmation";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";
import { siteAPIChanged } from "./siteAPIUse";

const path = "/api/v1/server/site-api-keys/limits";
const maxLimit = 1_000_000;

type Cell = {
  service: string;
  used: number;
  refused: number;
  limit: number | null;
  own: boolean;
};
export type LimitsTable = {
  today: string;
  renews: string;
  counts: "available" | "unavailable";
  services: { id: string; name: string; limit: number | null }[];
  people: { id: string; name: string; cells: Cell[] }[];
};
const ajv = new LazyAjv({ strict: false, addFormats: true }).addSchema(schema);
const table = ajv.getSchema<LimitsTable>(`${schema.$id}#/$defs/table`);
const changed = ajv.getSchema(`${schema.$id}#/$defs/changed`);

const full = (c: Cell) => c.limit !== null && c.limit > 0 && c.used >= c.limit;
const exceptional = (cells: Cell[]) => cells.some((c) => c.own || full(c));

/** The table as the host has it now; `reload` reads it again. */
export function useSiteAPILimits(enabled: boolean) {
  const [value, setValue] = useState<LimitsTable>();
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    // `turn` only asks for another read.
    if (!enabled || turn < 0) return;
    const controller = new AbortController();
    void (async () => {
      const response = await fetch(path, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("unavailable");
      const reply = await readJSON(response, 4 * 1024 * 1024);
      if (!table(reply)) throw new Error("invalid reply");
      if (!controller.signal.aborted) {
        setValue(reply);
        setFailed(false);
      }
    })().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [enabled, turn]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  return { value, failed, reload };
}

/** What the key list says of the limits before the table is opened. */
export function limitsSummary(
  v: LimitsTable,
  t: (typeof siteAPIKeysText)["fi"],
): string {
  const cells = v.people.flatMap((p) => p.cells);
  const parts = [
    t.summaryDefaults(v.services.filter((s) => s.limit !== null).length),
  ];
  const own = cells.filter((c) => c.own).length;
  if (own) parts.push(t.summaryOwn(own));
  const off = cells.filter((c) => c.limit === 0).length;
  if (off) parts.push(t.summaryOff(off));
  const fullNow = v.people.flatMap((p) =>
    p.cells
      .filter(full)
      .map(
        (c) =>
          `${p.name} (${v.services.find((s) => s.id === c.service)?.name ?? ""})`,
      ),
  );
  if (fullNow.length)
    parts.push(
      t.summaryFull(
        fullNow.slice(0, 3).join(listComma()) +
          (fullNow.length > 3 ? " …" : ""),
      ),
    );
  return parts.join(" · ");
}

type Chosen = { person?: string; service: string };

export function SiteAPILimits({
  csrf,
  limits,
  focus,
  cell,
}: {
  csrf?: string;
  limits: ReturnType<typeof useSiteAPILimits>;
  focus?: string;
  /** The cell whose editor is open from the start, as the report asks. */
  cell?: { person: string; service: string };
}) {
  const t = useText(siteAPIKeysText);
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [rows, setRows] = useState<"all" | "own">("all");
  const [chosen, setChosen] = useState<Chosen | undefined>(cell);
  const [column, setColumn] = useState(cell?.service ?? focus);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const v = limits.value;
  if (!v)
    return (
      <p
        ref={root as never}
        role={limits.failed ? "alert" : "status"}
        className="s-desc"
        data-testid="site-api-limits-state"
      >
        {limits.failed ? t.limitsUnavailable : t.limitsLoading}
      </p>
    );
  const number = (n: number) => n.toLocaleString();
  const limitText = (n: number | null) =>
    n === null ? t.noLimit : `${number(n)} ${t.perDay}`;
  const narrow = width < 600;
  const shownService = v.services.find((s) => s.id === column) ?? v.services[0];
  const people =
    rows === "all" ? v.people : v.people.filter((p) => exceptional(p.cells));
  const exceptions = v.people.filter((p) => exceptional(p.cells)).length;
  const pick = (next: Chosen) =>
    setChosen((now) =>
      now && now.person === next.person && now.service === next.service
        ? undefined
        : next,
    );
  const pressed = (person: string | undefined, service: string) =>
    !!chosen && chosen.person === person && chosen.service === service;
  const face = (c: Cell) =>
    c.limit === 0 ? (
      <span className="sl-num sl-off">
        {t.notInUse}
        {c.own && <span className="sl-own">{t.own}</span>}
      </span>
    ) : c.limit === null ? (
      <span className="sl-num">
        {number(c.used)}
        <small> · {t.noLimit}</small>
        {c.own && <span className="sl-own">{t.own}</span>}
      </span>
    ) : (
      <>
        <span className="sl-num">
          {number(c.used)}
          <small> / {number(c.limit)}</small>
          {full(c) && <span className="sl-full">{t.full}</span>}
          {c.own && <span className="sl-own">{t.own}</span>}
        </span>
        <span className="s-bar">
          <span
            style={{ width: `${Math.min(100, (100 * c.used) / c.limit)}%` }}
          />
        </span>
      </>
    );
  const cellButton = (
    p: LimitsTable["people"][number],
    c: Cell,
    className: string,
    name?: string,
  ) => (
    <button
      type="button"
      className={className}
      data-testid="site-api-limit-cell"
      data-person={p.id}
      data-service={c.service}
      data-full={full(c) || undefined}
      data-off={c.limit === 0 || undefined}
      data-own={c.own || undefined}
      aria-pressed={pressed(p.id, c.service)}
      aria-label={t.cellLabel(
        p.name,
        v.services.find((s) => s.id === c.service)?.name ?? "",
        c.used,
        limitText(c.limit),
        c.own,
        full(c),
      )}
      onClick={() => pick({ person: p.id, service: c.service })}
    >
      {name !== undefined && <span className="sl-prow-name">{name}</span>}
      {name !== undefined ? (
        <span className="sl-prow-val">{face(c)}</span>
      ) : (
        face(c)
      )}
    </button>
  );
  const defaultButton = (
    s: LimitsTable["services"][number],
    className: string,
    name?: string,
  ) => (
    <button
      type="button"
      className={className}
      data-testid="site-api-limit-default"
      data-service={s.id}
      aria-pressed={pressed(undefined, s.id)}
      aria-label={t.defaultCellLabel(s.name, limitText(s.limit))}
      onClick={() => pick({ service: s.id })}
    >
      {name !== undefined && <span className="sl-prow-name">{name}</span>}
      <span className="sl-num">{limitText(s.limit)}</span>
    </button>
  );
  return (
    <div className="sl-limits" ref={root} data-testid="site-api-limits">
      {v.counts === "unavailable" && (
        <p className="s-bad" role="alert" data-testid="site-api-limits-counts">
          {t.countsUnavailable}
        </p>
      )}
      <div className="sl-tools">
        <Segmented
          data-testid="site-api-limits-rows"
          label={t.show}
          size="row"
          value={rows}
          onChange={setRows}
          options={[
            { id: "all", label: t.showAll(v.people.length) },
            { id: "own", label: t.showExceptions(exceptions) },
          ]}
        />
        <span className="s-desc">{t.legend}</span>
      </div>
      {narrow && shownService ? (
        <>
          <fieldset className="sl-chips" aria-label={t.key}>
            {v.services.map((s) => (
              <button
                key={s.id}
                type="button"
                className="sl-chip"
                data-testid="site-api-limit-key"
                aria-pressed={s.id === shownService.id}
                onClick={() => {
                  setColumn(s.id);
                  setChosen(undefined);
                }}
              >
                {s.name}
              </button>
            ))}
          </fieldset>
          <ul className="sl-plist">
            <li>
              {defaultButton(shownService, "sl-prow sl-defrow", t.defaultLimit)}
            </li>
            {people.map((p) => {
              const c = p.cells.find((c) => c.service === shownService.id);
              return c ? (
                <li key={p.id}>{cellButton(p, c, "sl-prow", p.name)}</li>
              ) : null;
            })}
          </ul>
        </>
      ) : (
        <div className="sl-tablewrap">
          <table
            className="sl-table"
            style={{ "--sl-cols": v.services.length } as CSSProperties}
            aria-label={t.tableLabel}
          >
            <colgroup>
              <col className="sl-whocol" />
              {v.services.map((s) => (
                <col key={s.id} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="sl-who">
                  {t.person}
                </th>
                {v.services.map((s) => (
                  <th
                    scope="col"
                    key={s.id}
                    data-focus={s.id === column || undefined}
                  >
                    {s.name}
                  </th>
                ))}
              </tr>
              <tr className="sl-defrow">
                <th scope="row" className="sl-who">
                  {t.defaultRow}
                </th>
                {v.services.map((s) => (
                  <td key={s.id} data-focus={s.id === column || undefined}>
                    {defaultButton(s, "sl-cell")}
                  </td>
                ))}
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="sl-who">
                    {p.name}
                  </th>
                  {p.cells.map((c) => (
                    <td
                      key={c.service}
                      data-focus={c.service === column || undefined}
                    >
                      {cellButton(p, c, "sl-cell")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows === "own" && people.length === 0 && (
        <p className="s-desc" role="status">
          {t.noPeople}
        </p>
      )}
      {chosen ? (
        <LimitEditor
          key={`${chosen.person ?? ""}/${chosen.service}`}
          csrf={csrf}
          table={v}
          chosen={chosen}
          limitText={limitText}
          done={() => setChosen(undefined)}
          saved={() => {
            limits.reload();
            // The bell and a conversation's notice follow the new limit.
            siteAPIChanged();
          }}
        />
      ) : (
        <p className="s-desc">{t.hint}</p>
      )}
    </div>
  );
}

/** The editor of the chosen cell. A change is written when its button is
 * pressed and the table is read again; nothing is shown as changed before
 * the host has it. */
function LimitEditor({
  csrf,
  table: v,
  chosen,
  limitText,
  done,
  saved,
}: {
  csrf?: string;
  table: LimitsTable;
  chosen: Chosen;
  limitText: (n: number | null) => string;
  done: () => void;
  saved: () => void;
}) {
  const t = useText(siteAPIKeysText);
  const service = v.services.find((s) => s.id === chosen.service);
  const person = v.people.find((p) => p.id === chosen.person);
  const cell = person?.cells.find((c) => c.service === chosen.service);
  const current = person ? (cell?.limit ?? null) : (service?.limit ?? null);
  const [kind, setKind] = useState<"none" | "limit">(
    current === null ? "none" : "limit",
  );
  const [draft, setDraft] = useState(current ?? 50);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  if (!service || (chosen.person && !cell)) return null;
  async function write(change: { limit: number | null } | { reset: true }) {
    if (!csrf || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setFailed(false);
    try {
      const response = await jsonWrite(
        "server.site-api-limits",
        `${path}/set`,
        { service: chosen.service, person: chosen.person, ...change },
        csrf,
        { signal: controller.signal },
      );
      if (controller.signal.aborted || signInDeclined(response)) return;
      if (!response.ok || !changed(await readJSON(response, 4 * 1024)))
        throw new Error("request not confirmed");
      saved();
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const wanted = kind === "none" ? null : draft;
  const title = person
    ? t.editPerson(person.name, service.name)
    : t.editDefault(service.name);
  return (
    <Surface
      className="s-card sl-editor"
      role="group"
      aria-label={title}
      aria-busy={busy}
      data-testid="site-api-limit-editor"
    >
      <div className="sl-editor-head">
        <strong>{title}</strong>
        <span className="s-desc">
          {person && cell
            ? t.editPersonNote(
                cell.used,
                cell.refused,
                cell.own
                  ? t.followsOwn
                  : t.followsDefault(limitText(service.limit)),
              )
            : t.editDefaultNote}
        </span>
        {person && cell?.limit === 0 && (
          <span className="s-desc">{t.takenAway}</span>
        )}
      </div>
      <span className="sl-controls">
        <Segmented
          data-testid="site-api-limit-kind"
          label={t.limitKind}
          size="row"
          value={kind}
          isDisabled={busy}
          onChange={setKind}
          options={[
            { id: "none", label: t.kindNone },
            { id: "limit", label: t.kindLimit },
          ]}
        />
        {kind === "limit" && (
          <NumberStepper
            label={t.limitValue}
            testId="site-api-limit-value"
            value={draft}
            min={0}
            max={maxLimit}
            step={10}
            unit={t.perDay}
            disabled={busy}
            onChange={setDraft}
          />
        )}
        <ControlButton
          variant="primary"
          size="row"
          data-testid="site-api-limit-save"
          isDisabled={
            !csrf || busy || (wanted === current && (!person || !!cell?.own))
          }
          onPress={() => void write({ limit: wanted })}
        >
          {t.saveLimit}
        </ControlButton>
        {person && cell?.limit !== 0 && (
          <ControlButton
            size="row"
            data-testid="site-api-limit-off"
            isDisabled={!csrf || busy}
            onPress={() => void write({ limit: 0 })}
          >
            {t.takeAway}
          </ControlButton>
        )}
        {person && cell?.own && (
          <ControlButton
            size="row"
            data-testid="site-api-limit-reset"
            isDisabled={!csrf || busy}
            onPress={() => void write({ reset: true })}
          >
            {t.toDefault(limitText(service.limit))}
          </ControlButton>
        )}
        <ControlButton
          size="row"
          data-testid="site-api-limit-done"
          isDisabled={busy}
          onPress={done}
        >
          {t.done}
        </ControlButton>
      </span>
      {failed && (
        <p className="s-bad" role="alert" data-testid="site-api-limit-error">
          {t.limitFailed}
        </p>
      )}
    </Surface>
  );
}
