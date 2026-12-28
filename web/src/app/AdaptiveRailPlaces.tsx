import type { ReactNode } from "react";
import type { RailPlace } from "../components/AdaptiveRail";
import { browserRailWords } from "../components/ServerBrowser";
import { formatNumber, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { schedulesText } from "../text/schedules";
import { serverBrowserText } from "../text/serverBrowser";
import { serverResourcesText } from "../text/serverResources";
import { shareFollowText } from "../text/shareFollow";
import { sharesText } from "../text/shares";
import { useFreshShares } from "./internalShares";
import { useServerBrowserRail } from "./ServerBrowser";
import { useServerResources } from "./ServerResources";
import { useSchedulesCount } from "./schedules";
import { readingReasons } from "./serverResources";

/** The desktop rail's middle places:
 * Tuotokset, Ajastukset when enabled, and Oma selain while the person's
 * server browser is on. Etusivu and Agentin käytössä come from the rail
 * itself. The phone drawer and collapsed rail use rows.
 * A render prop, so count and browser state changes rerender the rail
 * and not the whole app. */
export function AdaptiveRailPlaces({
  on,
  identity,
  csrf,
  titleOf,
  sharesCurrent,
  schedulesCurrent = false,
  serverCurrent = false,
  onNavigate,
  children,
}: {
  on: boolean;
  identity?: string;
  csrf?: string;
  titleOf?: (agentId: string) => string | undefined;
  sharesCurrent: boolean;
  /** Ajastukset is the open place. */
  schedulesCurrent?: boolean;
  /** Palvelin is the open place. */
  serverCurrent?: boolean;
  onNavigate?: (href: string) => void;
  children: (places: readonly RailPlace[] | undefined) => ReactNode;
}) {
  const shares = useText(sharesText);
  const resources = useServerResources();
  const serverTxt = useText(serverResourcesText);
  const serverReasons = readingReasons(resources.state.reading);
  const serverReason = serverReasons
    .map((reason) => serverTxt.warningReason[reason])
    .join(factSeparator());
  const news = useFreshShares();
  const newsText = useText(shareFollowText).news(shares.title, news);
  const browserTxt = useText(serverBrowserText);
  const scheduleWords = useText(schedulesText);
  const schedules = useSchedulesCount(on);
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
      count: news ? formatNumber(news) : undefined,
      said: news ? newsText : undefined,
    },
  ];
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
  if (resources.featureOn) {
    places.push({
      id: "server",
      testId: "place-server",
      label: serverTxt.place,
      href: "/server",
      onNavigate,
      current: serverCurrent,
      stateText: serverReasons.length ? serverTxt.warningOnly : undefined,
      alert: serverReasons.length ? serverTxt.warningOnly : undefined,
      said: serverReasons.length
        ? serverTxt.placeSaid(serverReason)
        : serverTxt.place,
    });
  }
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
