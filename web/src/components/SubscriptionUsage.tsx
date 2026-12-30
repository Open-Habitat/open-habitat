import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSession } from "../app/accountPreferences";
import { settingsHref } from "../app/settingsRoute";
import {
  followedMeter,
  lastUsageRingCount,
  meterPace,
  type Subscription,
  type UsageMeter,
  usageAttentionOrder,
  useSubscriptionUsage,
} from "../app/subscriptionUsage";
import { useLanguage, useText } from "../i18n";
import { clauseComma, factSeparator, fullStop, sentences } from "../i18n/facts";
import { claudeSignInText } from "../text/claudeSignIn";
import { subscriptionUsageText } from "../text/subscriptionUsage";
import { ControlButton, LinkRow } from "./ControlElements";
import { Icon } from "./Icon";
import { ProviderMark } from "./ProviderMark";
import { SectionLead } from "./ServerSection";
import { Surface } from "./Surface";
import "./SubscriptionUsage.css";

function useUsageWords() {
  const t = useText(subscriptionUsageText);
  const claude = useText(claudeSignInText);
  const language = useLanguage();
  const date = new Intl.DateTimeFormat(language, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const percent = new Intl.NumberFormat(language, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  return {
    t,
    claude,
    pct: (n: number) => percent.format(n / 100),
    at: (iso: string | number) => date.format(new Date(iso)),
    label: (m: UsageMeter) => {
      if (m.label) return m.label;
      const period =
        m.kind === "weekly_all" || m.kind === "weekly_scoped"
          ? m.scope
            ? t.week
            : t.weekly
          : m.kind === "session"
            ? t.session
            : m.kind === "monthly"
              ? t.monthly
              : m.kind === "primary"
                ? t.primary
                : m.kind === "secondary"
                  ? t.secondary
                  : t.window;
      return m.scope ? t.scoped(period, m.scope) : period;
    },
  };
}

function isOld(s: Subscription) {
  return s.state === "stale";
}

function providerName(s: Subscription) {
  switch (s.provider) {
    case "claude":
      return "Claude";
    case "codex":
      return "Codex";
    case "opencode-go":
      return "OpenCode Go";
    case "antigravity":
      return "Antigravity";
    default:
      return s.provider;
  }
}

/** Why a connected subscription shows no figures. */
function claudeSignInEnded(s: Subscription) {
  return s.provider === "claude" && s.state === "signed_out";
}

function problem(
  s: Subscription,
  { t, claude }: ReturnType<typeof useUsageWords>,
) {
  if (s.state === "signed_out")
    return claudeSignInEnded(s) ? claude.ended : t.refused;
  if (s.state !== "unknown") return undefined;
  return s.reason === "login_unreadable" ? t.unreadable : t.noReport;
}

function UsageRing({ sub, size }: { sub: Subscription; size: 24 | 36 }) {
  const c = size / 2;
  const r = c - 1.5;
  const meter = followedMeter(sub);
  const pace = meter && meterPace(meter, sub.measured_at);
  const mark = pace?.mark;
  const angle = (((mark ?? 0) * 3.6 - 90) * Math.PI) / 180;
  const pt = (radius: number) => [
    c + radius * Math.cos(angle),
    c + radius * Math.sin(angle),
  ];
  const [x1, y1] = pt(c - 3.25);
  const [x2, y2] = pt(c + 1.75);
  const old = isOld(sub);
  const menuWarning =
    size === 24 && pace?.tone !== undefined && pace.tone !== "calm";
  const brand =
    sub.provider === "claude"
      ? "anthropic"
      : sub.provider === "codex"
        ? "openai"
        : sub.provider === "antigravity"
          ? "google"
          : undefined;
  return (
    <span
      className="usage-ring"
      data-provider={sub.provider}
      data-tone={pace?.tone}
      data-old={old || undefined}
      aria-hidden="true"
    >
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        overflow="visible"
      >
        <circle
          className="usage-track"
          data-dashed={!meter || undefined}
          cx={c}
          cy={c}
          r={r}
          strokeWidth="3"
        />
        {!!meter?.percent && (
          <circle
            className="usage-arc"
            cx={c}
            cy={c}
            r={r}
            strokeWidth="3"
            pathLength="100"
            strokeDasharray={`${meter.percent} 100`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
        {mark !== undefined && (
          <line className="usage-hairline" x1={x1} y1={y1} x2={x2} y2={y2} />
        )}
      </svg>
      <span className="usage-logo">
        {brand ? (
          <ProviderMark provider={brand} size={size === 24 ? 10 : 18} />
        ) : sub.provider === "opencode-go" ? (
          <span className="usage-letter">Go</span>
        ) : null}
      </span>
      {(old ||
        menuWarning ||
        sub.state === "unknown" ||
        sub.state === "signed_out") && (
        <span className="usage-badge">
          {old ? <Icon name="clock" /> : sub.state === "unknown" ? "?" : "!"}
        </span>
      )}
    </span>
  );
}

function MenuUsageRing({
  sub,
  summary,
}: {
  sub: Subscription;
  summary: string;
}) {
  const [anchor, setAnchor] = useState<{
    left: number;
    right: number;
    y: number;
  }>();
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!card.current || !anchor) return;
    const { offsetWidth: width, offsetHeight: height } = card.current;
    const beside = anchor.right + 8;
    const left =
      beside + width <= innerWidth - 8 ? beside : anchor.left - width - 8;
    card.current.style.left = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px`;
    card.current.style.top = `${Math.max(8, Math.min(anchor.y - height / 2, innerHeight - height - 8))}px`;
  }, [anchor]);
  return (
    <span
      className="usage-menu-ring"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        const ring = event.currentTarget.getBoundingClientRect();
        const menu =
          event.currentTarget
            .closest(".ah-account-menu")
            ?.getBoundingClientRect() ?? ring;
        setAnchor({
          left: menu.left,
          right: menu.right,
          y: ring.top + ring.height / 2,
        });
      }}
      onPointerLeave={() => setAnchor(undefined)}
    >
      <UsageRing sub={sub} size={24} />
      {anchor &&
        createPortal(
          <div ref={card} className="usage-hover-card" aria-hidden="true">
            {summary}
          </div>,
          document.body,
        )}
    </span>
  );
}

export function useUsageMenu(active: boolean) {
  const { identity } = useSession();
  const [opening, setOpening] = useState<{
    identity?: string;
    count: number;
  }>();
  const { subscriptions, failed } = useSubscriptionUsage(active);
  // Only the next opening uses the learned shape. This one must not change
  // the target under the pointer, even if the answer is empty.
  const count = opening?.identity === identity ? (opening?.count ?? 1) : 1;
  const onOpen = () =>
    setOpening({ identity, count: lastUsageRingCount(identity) ?? 1 });
  const words = useUsageWords();
  const { t, claude, label, at, pct } = words;
  const rows = subscriptions?.toSorted(usageAttentionOrder).map((sub) => {
    const meter = followedMeter(sub);
    const pace = meter && meterPace(meter, sub.measured_at);
    const name = providerName(sub);
    const old = isOld(sub);
    const note =
      sub.state === "signed_out"
        ? claudeSignInEnded(sub)
          ? claude.ended
          : `${name}: ${t.refused}`
        : old && sub.measured_at
          ? t.menuOld(name, at(sub.measured_at))
          : pace?.full
            ? `${name}: ${t.full}${meter?.resets_at && Date.parse(meter.resets_at) > Date.now() ? ` · ${t.opens(at(meter.resets_at))}` : ""}`
            : pace?.runout !== undefined && meter
              ? t.menuOut(name, label(meter), at(pace.runout))
              : undefined;
    const summary = [
      name,
      ...sub.meters.map((m) => {
        const p = meterPace(m, sub.measured_at);
        return [
          `${label(m)} ${p.full ? t.full : pct(m.percent)}`,
          m.resets_at &&
            (old || Date.parse(m.resets_at) <= Date.now()
              ? t.oldReset(at(m.resets_at))
              : t.renews(at(m.resets_at))),
          p.mark !== undefined && t.passed(pct(Math.round(p.mark))),
        ]
          .filter(Boolean)
          .join(clauseComma());
      }),
      note ??
        problem(sub, words) ??
        (sub.measured_at ? t.measured(at(sub.measured_at)) : ""),
    ]
      .filter(Boolean)
      .join(" · ");
    return { sub, summary };
  });
  return {
    onOpen,
    item:
      count > 0
        ? {
            displayLabel: t.usage,
            label: rows?.length
              ? [t.usage, ...rows.map((x) => x.summary)].join(factSeparator())
              : sentences(
                  t.usage + fullStop(),
                  failed ? t.unknown : rows ? t.noSubscriptions : t.loading,
                ),
            description: (
              <span className="usage-menu-rings">
                {rows?.length
                  ? rows.map(({ sub, summary }) => (
                      <MenuUsageRing
                        key={sub.provider}
                        sub={sub}
                        summary={summary}
                      />
                    ))
                  : Array.from({ length: count }, (_, i) => `slot-${i}`).map(
                      (slot) => (
                        <span
                          key={slot}
                          className="usage-menu-placeholder"
                          aria-hidden="true"
                        />
                      ),
                    )}
              </span>
            ),
          }
        : undefined,
  };
}

function SubscriptionCard({ sub }: { sub: Subscription }) {
  const words = useUsageWords();
  const { t, claude, pct, at, label } = words;
  const message = problem(sub, words);
  const followed = followedMeter(sub);
  const old = isOld(sub);
  const pace = followed && meterPace(followed, sub.measured_at);
  const name = providerName(sub);
  return (
    <Surface
      as="section"
      className="usage-card"
      aria-label={name}
      data-state={sub.state}
      data-testid={`usage-card-${sub.provider}`}
    >
      <header>
        <UsageRing sub={sub} size={36} />
        <strong>{name}</strong>
      </header>
      {sub.meters.length > 0 && (
        <p className="usage-glance" data-tone={old ? undefined : pace?.tone}>
          {old
            ? t.paceUnknown
            : pace?.full
              ? `${name}: ${t.full}`
              : pace?.runout !== undefined
                ? t.out(at(pace.runout))
                : pace?.calm
                  ? t.calm
                  : t.paceUnknown}
        </p>
      )}
      {message && <p>{message}</p>}
      {claudeSignInEnded(sub) && (
        <LinkRow
          kind="inline"
          href={settingsHref("tekoaly", "claude")}
          data-testid="usage-claude-sign-in"
        >
          {claude.signInAgainClaude}
        </LinkRow>
      )}
      {sub.state === "fresh" && sub.meters.length === 0 && <p>{t.empty}</p>}
      {sub.meters.length > 0 && (
        <ul className="usage-meters">
          {sub.meters.map((m, i) => {
            const p = meterPace(m, sub.measured_at);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: provider rows have no unique ID and these rows hold no local state.
              <li key={`${m.kind}-${i}`}>
                <span className="usage-meter-label">
                  {label(m)}
                  {sub.meters.length > 1 && followed === m && (
                    <small>{t.followed}</small>
                  )}
                </span>
                {/* biome-ignore lint/a11y/useSemanticElements: this meter draws an independent elapsed-time marker over the bar. */}
                <span
                  className="usage-bar"
                  data-tone={p.tone}
                  role="meter"
                  aria-label={`${name}: ${label(m)}`}
                  aria-valuenow={m.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className="usage-fill"
                    style={{ inlineSize: `${m.percent}%` }}
                  />
                  {p.mark !== undefined && (
                    <span
                      className="usage-bar-mark"
                      style={{ "--usage-at": `${p.mark}%` } as CSSProperties}
                    />
                  )}
                </span>
                <span className="usage-percent">
                  {p.full ? t.full : pct(m.percent)}
                </span>
                <span className="usage-meter-meta">
                  {[
                    m.resets_at &&
                      (old || Date.parse(m.resets_at) <= Date.now()
                        ? t.oldReset(at(m.resets_at))
                        : p.full
                          ? t.opens(at(m.resets_at))
                          : t.renews(at(m.resets_at))),
                    p.mark !== undefined && t.passed(pct(Math.round(p.mark))),
                    p.early && t.early,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {p.runout !== undefined && !old && (
                    <span className="usage-forecast">
                      {t.out(at(p.runout))}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {sub.measured_at && (
        <p className="usage-meta">
          {old && <Icon name="clock" />}
          <time dateTime={sub.measured_at}>
            {old ? t.old(at(sub.measured_at)) : t.measured(at(sub.measured_at))}
          </time>{" "}
          · {t.source}
        </p>
      )}
    </Surface>
  );
}

export function SubscriptionUsage() {
  const { subscriptions, failed, refresh } = useSubscriptionUsage(true);
  const { t } = useUsageWords();
  return (
    <div className="s-stack" data-testid="subscription-usage">
      <SectionLead>{t.lead}</SectionLead>
      <div className="usage-section-heading">
        <h3 className="s-h3">{t.subscriptions}</h3>
        <ControlButton
          data-testid="usage-refresh"
          size="row"
          onPress={refresh}
          isDisabled={!subscriptions && !failed}
        >
          <Icon name="refresh" />
          {t.refresh}
        </ControlButton>
      </div>
      {failed ? (
        <p role="alert" data-testid="usage-failed">
          {t.unknown}
        </p>
      ) : !subscriptions ? (
        <p role="status">{t.loading}</p>
      ) : subscriptions.length === 0 ? (
        <p role="status" data-testid="usage-none">
          {t.noSubscriptions}
        </p>
      ) : (
        subscriptions
          .toSorted(usageAttentionOrder)
          .map((sub) => <SubscriptionCard key={sub.provider} sub={sub} />)
      )}
      {!!subscriptions?.length && <p className="usage-meta">{t.legend}</p>}
      <details className="usage-how">
        <summary>{t.how}</summary>
        <p>{t.howBody}</p>
      </details>
    </div>
  );
}
