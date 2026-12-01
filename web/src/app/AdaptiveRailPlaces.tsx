import type { ReactNode } from "react";
import type { RailPlace } from "../components/AdaptiveRail";
import { browserRailWords } from "../components/ServerBrowser";
import { formatNumber, useText } from "../i18n";
import { schedulesText } from "../text/schedules";
import { serverBrowserText } from "../text/serverBrowser";
import { sharesText } from "../text/shares";
import { useExperimentalFeature } from "./accountPreferences";
import { useServerBrowserRail } from "./ServerBrowser";
import { useSharesCount } from "./SharesPage";
import { useSchedulesCount } from "./schedules";

/** The desktop rail's middle places:
 * Tuotokset with its public addresses and, while the person's server
 * browser is on, Oma selain with its state. Etusivu and Agentin käytössä
 * come from the rail itself. The phone drawer and collapsed rail use rows.
 * A render prop, so the browser's and the addresses' changes rerender the
 * rail and not the whole app. */
export function AdaptiveRailPlaces({
  on,
  identity,
  csrf,
  titleOf,
  sharesCurrent,
  schedulesCurrent = false,
  onNavigate,
  children,
}: {
  on: boolean;
  identity?: string;
  csrf?: string;
  titleOf?: (agentId: string) => string | undefined;
  sharesCurrent: boolean;
  /** Ajastukset is the open place (scheduled-agent-runs, experimental). */
  schedulesCurrent?: boolean;
  onNavigate?: (href: string) => void;
  children: (places: readonly RailPlace[] | undefined) => ReactNode;
}) {
  const shares = useText(sharesText);
  const browserTxt = useText(serverBrowserText);
  const count = useSharesCount();
  const scheduleWords = useText(schedulesText);
  const schedulesOn = useExperimentalFeature("scheduled-runs");
  const schedules = useSchedulesCount(on && schedulesOn);
  const browser = useServerBrowserRail({ identity, csrf, titleOf });
  // Keep the same child tree through layout changes: an extra wrapper on
  // desktop would remount the rail and lose focus on its collapse button.
  if (!on) return children(undefined);
  const places: RailPlace[] = [
    {
      id: "shares",
      testId: "rail-shares",
      label: shares.title,
      href: "/shares",
      onNavigate,
      current: sharesCurrent,
      count: count ? formatNumber(count) : undefined,
    },
  ];
  if (schedulesOn)
    places.push({
      id: "schedules",
      testId: "rail-schedules",
      label: scheduleWords.place,
      href: "/schedules",
      onNavigate,
      current: schedulesCurrent,
      count: schedules ? formatNumber(schedules) : undefined,
      said: schedules ? scheduleWords.placeSaid(schedules) : undefined,
    });
  if (browser && browser.summary.kind !== "off") {
    const words = browserRailWords(
      browserTxt,
      browser.summary,
      browser.windows,
      browser.busy,
      browser.conversation,
    );
    places.push({
      id: "browser",
      testId: "browser-rail-row",
      label: browserTxt.ownBrowser,
      onOpen: browser.onOpen,
      state: browser.summary.kind,
      stateText: words.shown,
      said: words.said,
    });
  }
  return children(places);
}
