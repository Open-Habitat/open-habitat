import { Link } from "react-router";
import { Callout } from "../components/Callout";
import { controlClassName } from "../components/ControlElements";
import { UsageFigure } from "../components/ServerSection";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { Surface } from "../components/Surface";
import { formatNumber, useText } from "../i18n";
import { colon } from "../i18n/facts";
import { siteAPIKeysText } from "../text/siteAPIKeys";
import { useExperimentalFeature } from "./accountPreferences";
import { clockTime } from "./integrations";
import { settingsHref } from "./settingsRoute";
import { atLimit, useSiteAPIOwnUse } from "./siteAPIUse";
import "./SiteAPIKeys.css";

/** When today's counts start again, in words: tonight at midnight. */
function useRenewal() {
  const t = useText(siteAPIKeysText);
  return (renews: string) => t.tonightAt(clockTime(renews));
}

/** Settings › Usage › Server services: the person's own use of each site
 * API key and the limit that applies to them. They see their own totals
 * only, and that the administrator decides the limit; there is nothing to
 * request here. */
export function SiteAPIOwnUse() {
  const t = useText(siteAPIKeysText);
  const renewal = useRenewal();
  const own = useSiteAPIOwnUse(true);
  const v = own.value;
  const number = (n: number) => formatNumber(n);
  return (
    <section
      className="s-stack"
      data-testid="site-api-own-use"
      data-settings-row="site-api-own-use"
      tabIndex={-1}
      aria-label={t.ownTitle}
    >
      <h3 className="s-h3">{t.ownTitle}</h3>
      <p className="s-desc">{t.ownLead}</p>
      {!v ? (
        <p
          role={own.failed ? "alert" : "status"}
          className={own.failed ? "s-bad" : "s-desc"}
          data-testid="site-api-own-state"
        >
          {own.failed ? t.ownUnavailable : t.ownLoading}
        </p>
      ) : (
        <>
          {v.counts === "unavailable" && (
            <p className="s-bad" role="alert" data-testid="site-api-own-counts">
              {t.ownCountsUnavailable}
            </p>
          )}
          {v.services.length === 0 && (
            <p className="s-desc" role="status">
              {t.ownNone}
            </p>
          )}
          <div className="so-list">
            {v.services.map((s) => {
              const full = v.counts === "available" && atLimit(s);
              return (
                <Surface
                  key={s.name}
                  className="s-card so-card"
                  data-testid="site-api-own-service"
                  data-full={full || undefined}
                  data-working={s.working ? undefined : "false"}
                >
                  <div className="so-head">
                    <strong>{s.name}</strong>
                    <span className="s-desc">{s.purpose}</span>
                  </div>
                  <div className="so-figure">
                    {s.limit === null ? (
                      <span data-testid="site-api-own-figure">
                        {t.ownTodayNoLimit(number(s.used))}
                      </span>
                    ) : (
                      <UsageFigure
                        testId="site-api-own-figure"
                        used={s.used}
                        limit={s.limit}
                        text={t.ownToday(number(s.used), number(s.limit))}
                      />
                    )}
                    <span className="s-desc">
                      {t.ownLonger(number(s.week), number(s.month))}
                    </span>
                  </div>
                  {full ? (
                    <Callout
                      tone="warning"
                      title={t.ownFullTitle}
                      data-testid="site-api-own-full"
                    >
                      {t.ownFull(renewal(v.renews))}
                    </Callout>
                  ) : !s.working ? (
                    <Callout
                      tone="danger"
                      title={t.ownBrokenTitle}
                      data-testid="site-api-own-broken"
                    >
                      {t.ownBroken}
                    </Callout>
                  ) : null}
                  <p className="s-desc so-hosts">
                    {t.ownHosts}
                    {colon()}
                    <code>{s.hosts.join(", ")}</code>
                  </p>
                </Surface>
              );
            })}
          </div>
          {v.hidden > 0 && (
            <p className="s-desc" data-testid="site-api-own-hidden">
              {t.ownHidden(v.hidden)}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Above the composer while the person is at a daily limit: which service,
 * when it renews and who decides, with the way to their Usage page. It goes
 * when the limit is raised or the day turns; it offers no request to raise
 * the limit. */
export function SiteAPICapNotice() {
  const t = useText(siteAPIKeysText);
  const renewal = useRenewal();
  const enabled = useExperimentalFeature("site-api-keys");
  const own = useSiteAPIOwnUse(enabled);
  const v = own.value;
  if (v?.counts !== "available") return null;
  const full = v.services.filter(atLimit);
  if (!full.length) return null;
  return (
    <div className="so-notices" data-testid="site-api-cap-notices">
      {full.map((s) => (
        <ServiceFailureRow
          key={s.name}
          data-testid="site-api-cap-notice"
          status="info"
          announce="status"
          message={t.capNotice(s.name, formatNumber(s.limit ?? 0))}
          detail={t.capDetail(renewal(v.renews))}
          action={
            <Link
              data-testid="site-api-cap-usage"
              to={settingsHref("kaytto", "site-api-own-use")}
              className={controlClassName({ size: "row", text: true })}
            >
              {t.capUsage}
            </Link>
          }
        />
      ))}
    </div>
  );
}
