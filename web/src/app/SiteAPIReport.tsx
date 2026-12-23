import { useState } from "react";
import { ControlButton, Segmented } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import {
  PeopleList,
  PeopleRow,
  SectionSubhead,
} from "../components/ServerSection";
import { formatDate, formatNumber, useText } from "../i18n";
import { siteAPIKeysText } from "../text/siteAPIKeys";
import type { LimitsTable } from "./SiteAPILimits";
import {
  dayDate,
  type Report,
  spanDays,
  type useSiteAPIReport,
} from "./siteAPIUse";

type Span = "week" | "month";
type Texts = (typeof siteAPIKeysText)["fi"];

/** When a key stopped, in the reader's notation: the day and the time. */
export const sinceTime = (iso: string) =>
  formatDate(new Date(iso), {
    day: "numeric",
    month: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const shortDay = (day: string) =>
  formatDate(dayDate(day), { day: "numeric", month: "numeric" });

/** What the key list says of the last week before the report is opened. */
export function reportSummary(v: Report, t: Texts): string {
  const week = new Set(spanDays(v.today, 7));
  let used = 0;
  let refused = 0;
  for (const r of v.rows)
    if (week.has(r.day)) {
      used += r.used;
      refused += r.refused;
    }
  const failing = v.services.find((s) => s.failing);
  return [
    ...(v.counts === "available"
      ? [t.summaryWeek(formatNumber(used), formatNumber(refused))]
      : [t.reportCountsUnavailable]),
    failing?.failing
      ? t.summaryFailing(failing.name, sinceTime(failing.failing.since))
      : t.summaryWorking,
  ].join(" · ");
}

/** One bar per day: the day's requests, marked when some were refused at
 * the limit and when the service refused the key. The label says the span's
 * figures in words; the bars add only their shape. */
function Bars({
  days,
  used,
  refused,
  denied,
  span,
  label,
}: {
  days: string[];
  used: Map<string, number>;
  refused: Map<string, number>;
  denied: Map<string, number>;
  span: Span;
  label: string;
}) {
  const t = useText(siteAPIKeysText);
  const max = Math.max(1, ...days.map((d) => used.get(d) ?? 0));
  return (
    <span className="sr-bars" data-span={span} role="img" aria-label={label}>
      {days.map((day) => {
        const n = used.get(day) ?? 0;
        return (
          <span
            key={day}
            className="sr-bar"
            title={t.barDay(
              shortDay(day),
              formatNumber(n),
              refused.get(day) ?? 0,
              denied.get(day) ?? 0,
            )}
            data-refused={refused.get(day) ? "" : undefined}
            data-denied={denied.get(day) ? "" : undefined}
          >
            <span
              className="sr-fill"
              style={{ height: `${Math.max(4, (100 * n) / max)}%` }}
            />
          </span>
        );
      })}
    </span>
  );
}

const add = (map: Map<string, number>, key: string, n: number) =>
  map.set(key, (map.get(key) ?? 0) + n);

export function SiteAPIReport({
  report,
  limits,
  focus,
  onFocus,
  onOpenKey,
  onChangeLimit,
}: {
  report: ReturnType<typeof useSiteAPIReport>;
  /** The limits table, for the limit a refused person has. */
  limits?: LimitsTable;
  /** Only this key. */
  focus?: string;
  onFocus: (service?: string) => void;
  onOpenKey: (service: string) => void;
  onChangeLimit: (person: string, service: string) => void;
}) {
  const t = useText(siteAPIKeysText);
  const [span, setSpan] = useState<Span>("week");
  const v = report.value;
  if (!v)
    return (
      <p
        role={report.failed ? "alert" : "status"}
        className="s-desc"
        data-testid="site-api-report-state"
      >
        {report.failed ? t.reportUnavailable : t.reportLoading}
      </p>
    );
  const spanName = span === "week" ? t.spanWeek : t.spanMonth;
  const days = spanDays(v.today, span === "week" ? 7 : 30);
  const inSpan = new Set(days);
  const focused = v.services.find((s) => s.id === focus);
  const services = focused ? [focused] : v.services;
  const rows = v.rows.filter(
    (r) => inSpan.has(r.day) && (!focused || r.service === focused.id),
  );
  const denied = v.denied.filter(
    (d) => inSpan.has(d.day) && (!focused || d.service === focused.id),
  );
  const number = (n: number) => formatNumber(n);
  const limitText = (n: number | null) =>
    n === null ? t.noLimit : `${number(n)} ${t.perDay}`;
  const serviceName = (id: string) =>
    id === ""
      ? t.removedKeys
      : (v.services.find((s) => s.id === id)?.name ?? "");
  const personName = (id: string) =>
    id === ""
      ? t.formerPeople
      : (v.people.find((p) => p.id === id)?.name ?? "");

  const used = rows.reduce((sum, r) => sum + r.used, 0);
  const refused = rows.reduce((sum, r) => sum + r.refused, 0);
  const users = new Set(
    rows.filter((r) => r.used > 0 && r.person).map((r) => r.person),
  );
  const failing = services.filter((s) => s.failing);

  // Who was refused at their limit, on how many days.
  const hits = new Map<
    string,
    { person: string; service: string; refused: number; days: string[] }
  >();
  for (const r of rows) {
    if (!r.refused || !r.person || !r.service) continue;
    const key = `${r.person}/${r.service}`;
    const hit = hits.get(key) ?? {
      person: r.person,
      service: r.service,
      refused: 0,
      days: [],
    };
    hit.refused += r.refused;
    hit.days.push(r.day);
    hits.set(key, hit);
  }
  // Days a service refused a key that is not, or not yet, known to have
  // stopped working.
  const refusals = services
    .filter((s) => !s.failing)
    .map((s) => {
      const mine = denied.filter((d) => d.service === s.id);
      return {
        service: s,
        denied: mine.reduce((sum, d) => sum + d.denied, 0),
        days: mine.map((d) => d.day),
      };
    })
    .filter((x) => x.denied > 0);

  const perDay = (match: (r: Report["rows"][number]) => boolean) => {
    const u = new Map<string, number>();
    const f = new Map<string, number>();
    for (const r of rows)
      if (match(r)) {
        add(u, r.day, r.used);
        add(f, r.day, r.refused);
      }
    return { used: u, refused: f };
  };
  const deniedDays = (service: string) => {
    const m = new Map<string, number>();
    for (const d of denied) if (d.service === service) add(m, d.day, d.denied);
    return m;
  };
  const byKey = [
    ...services.map((s) => s.id),
    ...(!focused && rows.some((r) => r.service === "") ? [""] : []),
  ].map((id) => {
    const mine = rows.filter((r) => r.service === id);
    return {
      id,
      service: v.services.find((s) => s.id === id),
      used: mine.reduce((sum, r) => sum + r.used, 0),
      refused: mine.reduce((sum, r) => sum + r.refused, 0),
      users: new Set(mine.filter((r) => r.used > 0).map((r) => r.person)).size,
    };
  });
  const byPerson = [...new Set(rows.map((r) => r.person))]
    .map((id) => {
      const mine = rows.filter((r) => r.person === id);
      const totals = new Map<string, number>();
      for (const r of mine) add(totals, r.service, r.used);
      const top = [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      return {
        id,
        used: mine.reduce((sum, r) => sum + r.used, 0),
        refused: mine.reduce((sum, r) => sum + r.refused, 0),
        top,
      };
    })
    .filter((p) => p.used > 0 || p.refused > 0)
    .sort((a, b) => b.used - a.used);
  const noteworthy = failing.length + hits.size + refusals.length > 0;

  return (
    <div className="sr-report" data-testid="site-api-report">
      {v.counts === "unavailable" && (
        <p className="s-bad" role="alert" data-testid="site-api-report-counts">
          {t.reportCountsUnavailable}
        </p>
      )}
      <div className="sl-tools">
        <Segmented
          data-testid="site-api-report-span"
          label={t.span}
          size="row"
          value={span}
          onChange={setSpan}
          options={[
            { id: "week", label: t.spanWeek },
            { id: "month", label: t.spanMonth },
          ]}
        />
        {focused && (
          <span className="sr-focus" data-testid="site-api-report-focus">
            {t.onlyKey(focused.name)}
            <button
              type="button"
              className="sr-x"
              data-testid="site-api-report-all"
              aria-label={t.allKeys}
              onClick={() => onFocus(undefined)}
            >
              <Icon name="cross" />
            </button>
          </span>
        )}
      </div>
      <div className="sr-figures" data-testid="site-api-report-figures">
        <div data-figure="requests">
          <span className="sr-big">{number(used)}</span>
          <span className="s-desc">{t.figureRequests(spanName)}</span>
        </div>
        <div data-figure="refused" data-warn={refused ? "" : undefined}>
          <span className="sr-big">{number(refused)}</span>
          <span className="s-desc">{t.figureRefused}</span>
        </div>
        <div data-figure="users">
          <span className="sr-big">{number(users.size)}</span>
          <span className="s-desc">{t.figureUsers(users.size)}</span>
        </div>
        <div data-figure="failing" data-fail={failing.length ? "" : undefined}>
          <span className="sr-big">{number(failing.length)}</span>
          <span className="s-desc">{t.figureFailing(failing.length)}</span>
        </div>
      </div>

      {noteworthy && (
        <>
          <SectionSubhead>{t.noteworthy}</SectionSubhead>
          <PeopleList
            columns={[t.whatHappened, t.when]}
            actions
            testId="site-api-report-noteworthy"
          >
            {failing.map((s) =>
              s.failing ? (
                <PeopleRow
                  key={`stopped-${s.id}`}
                  testId="site-api-report-stopped"
                  data-service={s.id}
                  name={t.keyStopped(s.name)}
                  detail={
                    <span className="s-desc">
                      {t.keyStoppedDetail(number(s.failing.failed))}
                    </span>
                  }
                  cells={[
                    <span key="when" className="sl-num">
                      {sinceTime(s.failing.since)}
                    </span>,
                  ]}
                  end={
                    <ControlButton
                      size="row"
                      data-testid="site-api-report-open-key"
                      onPress={() => onOpenKey(s.id)}
                    >
                      {t.openKey}
                    </ControlButton>
                  }
                />
              ) : null,
            )}
            {[...hits.values()].map((hit) => {
              const cell = limits?.people
                .find((p) => p.id === hit.person)
                ?.cells.find((c) => c.service === hit.service);
              return (
                <PeopleRow
                  key={`hit-${hit.person}-${hit.service}`}
                  testId="site-api-report-hit"
                  data-person={hit.person}
                  data-service={hit.service}
                  name={t.hitTitle(
                    personName(hit.person),
                    serviceName(hit.service),
                  )}
                  detail={
                    <span className="s-desc">
                      {t.hitDetail(
                        number(hit.refused),
                        hit.days.length,
                        cell ? limitText(cell.limit) : "–",
                      )}
                    </span>
                  }
                  cells={[
                    <span key="when" className="sl-num">
                      {hit.days.length === 1 ? shortDay(hit.days[0]) : spanName}
                    </span>,
                  ]}
                  end={
                    <ControlButton
                      size="row"
                      data-testid="site-api-report-change-limit"
                      onPress={() => onChangeLimit(hit.person, hit.service)}
                    >
                      {t.changeLimit}
                    </ControlButton>
                  }
                />
              );
            })}
            {refusals.map((x) => (
              <PeopleRow
                key={`denied-${x.service.id}`}
                testId="site-api-report-denied"
                data-service={x.service.id}
                name={t.deniedTitle(x.service.name)}
                detail={
                  <span className="s-desc">
                    {t.deniedDetail(number(x.denied), x.days.length)}
                  </span>
                }
                cells={[
                  <span key="when" className="sl-num">
                    {x.days.length === 1 ? shortDay(x.days[0]) : spanName}
                  </span>,
                ]}
                end={
                  <ControlButton
                    size="row"
                    data-testid="site-api-report-open-key"
                    onPress={() => onOpenKey(x.service.id)}
                  >
                    {t.openKey}
                  </ControlButton>
                }
              />
            ))}
          </PeopleList>
        </>
      )}

      <SectionSubhead>{t.byKey}</SectionSubhead>
      <PeopleList
        columns={[t.key, t.requests, t.refusedColumn, t.daily]}
        testId="site-api-report-keys"
      >
        {byKey.map((k) => {
          const daily = perDay((r) => r.service === k.id);
          return (
            <PeopleRow
              key={k.id || "removed"}
              testId="site-api-report-key"
              data-service={k.id}
              name={serviceName(k.id)}
              detail={
                <span className="s-desc">
                  {k.service
                    ? t.keyDetail(k.users, limitText(k.service.limit))
                    : null}
                </span>
              }
              cells={[
                <span key="used" className="sl-num">
                  {number(k.used)}
                </span>,
                <span
                  key="refused"
                  className="sl-num"
                  data-warn={k.refused ? "" : undefined}
                >
                  {number(k.refused)}
                </span>,
                <Bars
                  key="bars"
                  days={days}
                  used={daily.used}
                  refused={daily.refused}
                  denied={deniedDays(k.id)}
                  span={span}
                  label={t.barsLabel(serviceName(k.id), spanName)}
                />,
              ]}
            />
          );
        })}
      </PeopleList>
      <p className="s-desc sr-legend">
        <span className="sr-mark" data-refused="" /> {t.legendRefused} ·{" "}
        <span className="sr-mark" data-denied="" /> {t.legendDenied}
      </p>

      <SectionSubhead>{t.byPerson}</SectionSubhead>
      {byPerson.length ? (
        <PeopleList
          columns={[
            t.person,
            t.requests,
            t.refusedColumn,
            focused ? t.daily : t.most,
          ]}
          testId="site-api-report-people"
        >
          {byPerson.map((p) => {
            const daily = perDay((r) => r.person === p.id);
            return (
              <PeopleRow
                key={p.id || "former"}
                testId="site-api-report-person"
                data-person={p.id}
                name={personName(p.id)}
                cells={[
                  <span key="used" className="sl-num">
                    {number(p.used)}
                  </span>,
                  <span
                    key="refused"
                    className="sl-num"
                    data-warn={p.refused ? "" : undefined}
                  >
                    {number(p.refused)}
                  </span>,
                  focused ? (
                    <Bars
                      key="bars"
                      days={days}
                      used={daily.used}
                      refused={daily.refused}
                      denied={new Map()}
                      span={span}
                      label={t.barsLabel(personName(p.id), spanName)}
                    />
                  ) : (
                    <span key="top">{serviceName(p.top)}</span>
                  ),
                ]}
              />
            );
          })}
        </PeopleList>
      ) : (
        <p className="s-desc" role="status">
          {t.nothingUsed}
        </p>
      )}
      <p className="s-desc">{t.reportNote}</p>
    </div>
  );
}
