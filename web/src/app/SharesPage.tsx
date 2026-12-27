import {
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { useLocation, useNavigate } from "react-router";
import {
  ControlButton,
  LinkRow,
  Segmented,
} from "../components/ControlElements";
import { OfferThumb, offerFacts, offerKind } from "../components/FileOffer";
import { Icon } from "../components/Icon";
import { OfferActions, OfferMark } from "../components/OfferCard";
import { OfferedFileView, OfferFolder } from "../components/OfferPanel";
import { PlaceHeader } from "../components/PlaceHeader";
import { ShareFollowLines } from "../components/ShareFollow";
import { CopyButton } from "../components/ViewLink";
import { type ViewSummary, viewFacts } from "../components/ViewOffer";
import { ViewFrame } from "../components/ViewPanel";
import { formatDate, formatNumber, useText } from "../i18n";
import { internalSharesText } from "../text/internalShares";
import { shareFollowText } from "../text/shareFollow";
import { sharesText } from "../text/shares";
import { viewLinksText } from "../text/viewLinks";
import { agentTitle } from "./agentTitle";
import {
  type FileOfferSummary,
  listFileOffers,
  offerTabPath,
  useFileOffer,
  useFileOffers,
} from "./fileOffers";
import {
  useFreshShares,
  useItemFollow,
  useItemSharing,
  useReceivedShares,
} from "./internalShares";
import { usePlaceNavigation, usePlaceSearchParams } from "./placeNavigation";
import { OpenReceivedShare, ReceivedShareRows } from "./ReceivedShare";
import {
  groupShares,
  outputCreated,
  outputID,
  outputItemID,
  outputTitle,
  type Share,
  shareCategory,
} from "./shares";
import type { Snapshot } from "./snapshot";
import {
  defaultExpiry,
  deleteViewAddressForGood,
  formatExpiry,
  isPaused,
  isPublic,
  refreshViewLinks,
  setViewDuration,
  setViewPublic,
  useViewAddressMark,
  useViewLinks,
  useViewLinksUnknown,
} from "./viewLinks";
import { conversationViews, mintViewURL, viewTabPath } from "./views";
import "../components/Shares.css";
import { factSeparator } from "../i18n/facts";

const date = (value: string) =>
  formatDate(new Date(value), {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
const fullDate = (value: string) =>
  formatDate(new Date(value), { dateStyle: "short", timeStyle: "short" });
const conversationHref = (s: Share) =>
  `/workspaces/${s.conversation?.worktree_id ?? s.conversation?.workspace_id}?conversation=${encodeURIComponent(s.conversation?.agent_id ?? "")}`;

export function SharesRail({
  current,
  collapsed,
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
  current: boolean;
  collapsed: boolean;
}) {
  const t = useText(sharesText);
  const news = useFreshShares();
  const newsText = useText(shareFollowText).news(t.title, news);
  return (
    <div className="ah-rail-home-row">
      <LinkRow
        href="/shares"
        onNavigate={onNavigate}
        data-testid="rail-shares"
        kind="home"
        current={current}
        className="ah-rail-home"
        aria-label={news ? newsText : collapsed ? t.title : undefined}
        tooltip={collapsed ? t.title : undefined}
      >
        <Icon name="outputs" />
        <span className="ah-rail-home-label">{t.title}</span>
        {news ? (
          <span
            className="ah-rail-count ah-rail-count-attention"
            aria-hidden="true"
          >
            {formatNumber(news)}
          </span>
        ) : null}
      </LinkRow>
    </div>
  );
}

export function SharesPage({
  snapshot,
  csrf,
  notice,
}: {
  snapshot: Pick<Snapshot, "agents" | "workspaces">;
  csrf?: string;
  /** Said above the list; an opened output has the page to itself. */
  notice?: ReactNode;
}) {
  const t = useText(sharesText);
  const navigatePlace = usePlaceNavigation();
  const links = useViewLinks();
  const [params, setParams] = usePlaceSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const page = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const rowVisit = useRef<{
    row: HTMLButtonElement;
    from?: string;
    scrollTop?: number;
    entry?: string;
  }>(null);
  const wasSingleDetail = useRef(false);
  const visitedSingleDetail = useRef(false);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const element = page.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    // The full list track in Shares.css and a readable preview must both fit.
    // A rail toggle can change that without any window resize.
    const measure = () => setCompact(element.clientWidth < 460 + 360);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [loadedViews, setViews] = useState<{
    key: string;
    views: ViewSummary[];
    offers: FileOfferSummary[];
  }>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const addresses =
    links && typeof links === "object" ? links.addresses : undefined;
  const ids = useMemo(
    () => [
      ...new Set([
        ...(addresses?.flatMap((a) => (a.offer_id ? [a.offer_id] : [])) ?? []),
        ...(loadedViews?.offers.map((o) => o.offer_id) ?? []),
      ]),
    ],
    [addresses, loadedViews],
  );
  const offers = useFileOffers(ids, retry);
  const viewKey = (addresses ?? [])
    .flatMap((a) => (a.view_id ? [a.view_id] : []))
    .sort()
    .join(",");
  const views = loadedViews?.views;
  useEffect(() => {
    void retry;
    const abort = new AbortController();
    void refreshViewLinks(abort.signal).catch(() => {});
    return () => abort.abort();
  }, [retry]);
  useEffect(() => {
    void retry;
    const abort = new AbortController();
    setFailed(false);
    void Promise.all([
      conversationViews(undefined, abort.signal),
      listFileOffers(abort.signal),
    ])
      .then(([values, offers]) => {
        if (!abort.signal.aborted)
          setViews({ key: viewKey, views: values ?? [], offers });
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [viewKey, retry]);
  const items: (ViewSummary | FileOfferSummary)[] = [
    ...(views ?? []),
    ...(loadedViews?.offers ?? []),
    ...offers.flatMap((o) => (o.state === "ready" ? [o.manifest.offer] : [])),
  ];
  // A newly observed address is not proof its target is gone. Keep known
  // rows mounted while reading the facts of additions in the background.
  const knownViews = new Set(loadedViews?.key.split(",") ?? []);
  const shownAddresses = (addresses ?? []).filter((a) => {
    if (a.view_id)
      return (
        knownViews.has(a.view_id) ||
        !!views?.some((v) => v.view_id === a.view_id)
      );
    const state = offers[ids.indexOf(a.offer_id ?? "")]?.state;
    return state === "ready" || state === "removed";
  });
  const groups = groupShares(shownAddresses, items, snapshot);
  const rows = groups.flatMap((g) => g.rows);
  const shareList = useReceivedShares()?.list;
  const named = new Set(
    shareList?.named
      ? shareList.owned
          .filter((s) => s.recipients.some((p) => !p.removed))
          .map((s) => s.item_id)
      : [],
  );
  const category = (s: Share) => shareCategory(s, named.has(outputItemID(s)));
  const counts = { all: rows.length, public: 0, named: 0, private: 0, past: 0 };
  for (const row of rows) counts[category(row)]++;
  const rawFilter = params.get("filter");
  const filter =
    rawFilter === "public" ||
    rawFilter === "private" ||
    rawFilter === "past" ||
    (rawFilter === "named" && counts.named > 0)
      ? rawFilter
      : "all";
  const filtered = groups
    .map((g) => ({
      ...g,
      rows: g.rows.filter((s) => filter === "all" || category(s) === filter),
    }))
    .filter((g) => g.rows.length);
  const selected = params.get("share")
    ? filtered
        .flatMap((g) => g.rows)
        .find((s) => outputID(s) === params.get("share"))
    : filtered[0]?.rows[0];
  const explicit =
    !!params.get("share") &&
    !!selected &&
    outputID(selected) === params.get("share");
  const loading = !failed && (links === undefined || !views);
  const unavailable =
    failed ||
    links === "unavailable" ||
    offers.some((o) => o.state === "unavailable");
  const receivedId = params.get("received");
  const singleDetail = compact && explicit && !receivedId;
  useLayoutEffect(() => {
    const opening = rowVisit.current;
    if (
      explicit &&
      opening?.from &&
      !opening.entry &&
      opening.from !== location.key
    )
      opening.entry = location.key;
    if (singleDetail && !wasSingleDetail.current) {
      visitedSingleDetail.current = true;
      backButton.current?.focus({ preventScroll: true });
    } else if (!explicit && visitedSingleDetail.current) {
      visitedSingleDetail.current = false;
      if (opening?.scrollTop !== undefined && list.current)
        list.current.scrollTop = opening.scrollTop;
      const target = opening?.row.isConnected ? opening.row : list.current;
      target?.focus({ preventScroll: true });
    }
    wasSingleDetail.current = singleDetail;
  }, [explicit, singleDetail, location.key]);
  const listParams: Record<string, string> = filter === "all" ? {} : { filter };
  return (
    <section className="sh-page" data-testid="shares-page" ref={page}>
      <PlaceHeader title={t.title} onClose={() => navigatePlace("/shares")}>
        {!loading && !unavailable ? (
          <p>
            {t.summary(
              counts.public,
              counts.private,
              counts.past,
              counts.named,
            )}
          </p>
        ) : null}
      </PlaceHeader>
      {receivedId ? null : notice}
      {receivedId ? (
        <OpenReceivedShare id={receivedId} onClose={() => setParams({})} />
      ) : loading ? (
        <>
          <ReceivedShareRows onOpen={(id) => setParams({ received: id })} />
          <p role="status">{t.loading}</p>
        </>
      ) : unavailable && (!views || links === "unavailable") ? (
        <div role="alert">
          <p>{t.failed}</p>
          <ControlButton size="row" onPress={() => setRetry((n) => n + 1)}>
            {t.retry}
          </ControlButton>
        </div>
      ) : (
        <div
          className="sh-layout"
          data-compact={compact || undefined}
          data-detail={explicit || undefined}
        >
          <div className="sh-list" ref={list} tabIndex={-1}>
            <ReceivedShareRows onOpen={(id) => setParams({ received: id })} />
            {unavailable ? (
              <div role="alert">
                <p>{t.failed}</p>
                <ControlButton
                  size="row"
                  onPress={() => setRetry((n) => n + 1)}
                >
                  {t.retry}
                </ControlButton>
              </div>
            ) : shownAddresses?.length !== addresses?.length ? (
              <p role="status">{t.loading}</p>
            ) : null}
            {rows.length > 0 && (
              <Segmented
                size="row"
                data-testid="shares-filter"
                label={t.title}
                value={filter}
                options={(Object.keys(t.filters) as (keyof typeof t.filters)[])
                  .filter((id) => id !== "named" || counts.named > 0)
                  .map((id) => ({
                    id,
                    label: compact
                      ? t.filters[id]
                      : `${t.filters[id]} ${formatNumber(counts[id])}`,
                  }))}
                onChange={(value) =>
                  setParams(value === "all" ? {} : { filter: value })
                }
              />
            )}
            {rows.length === 0 ? (
              <div className="sh-empty">
                <Icon name="globe" />
                <h2>{t.empty}</h2>
                <p>{t.emptyHelp}</p>
              </div>
            ) : (
              <ol className="sh-timeline">
                {filtered.map((g) => {
                  const first = g.rows[0];
                  const workspace = snapshot.workspaces.find(
                    (w) => w.workspace_id === g.conversation?.workspace_id,
                  );
                  return (
                    <li
                      key={g.id}
                      data-testid="shares-conversation"
                      data-conversation-id={g.id}
                      className="sh-group"
                    >
                      <span
                        className="sh-dot"
                        data-public={
                          g.rows.some((s) => shareCategory(s) === "public") ||
                          undefined
                        }
                      />
                      <header
                        className="sh-group-head"
                        data-testid="shares-conversation-heading"
                      >
                        <h2>
                          {g.conversation ? (
                            <LinkRow
                              href={conversationHref(first)}
                              kind="inline"
                            >
                              {agentTitle(g.conversation.title)}
                            </LinkRow>
                          ) : g.id === "removed" ? (
                            t.gone
                          ) : (
                            t.unknown
                          )}
                        </h2>
                        <time dateTime={g.changed} title={fullDate(g.changed)}>
                          {date(g.changed)}
                        </time>
                        <div className="sh-meta">
                          {workspace?.display_name ?? workspace?.name}{" "}
                          {g.conversation?.archive === "archived"
                            ? t.archived
                            : ""}{" "}
                          · {t.count(g.rows.length)}
                        </div>
                      </header>
                      <ul className="sh-rows">
                        {g.rows.map((s) => (
                          <li key={outputID(s)}>
                            <button
                              type="button"
                              data-testid="shares-row"
                              data-address-id={s.address?.address_id}
                              className="sh-row"
                              aria-current={selected === s ? "true" : undefined}
                              onClick={(event) => {
                                const next = {
                                  ...listParams,
                                  share: outputID(s),
                                };
                                rowVisit.current = {
                                  row: event.currentTarget,
                                  from: compact ? location.key : undefined,
                                  scrollTop: compact
                                    ? list.current?.scrollTop
                                    : undefined,
                                };
                                setParams(next, { replace: !compact });
                              }}
                            >
                              <ShareThumb share={s} />
                              <span className="sh-row-text">
                                <strong
                                  className={!s.item ? "sh-gone" : undefined}
                                >
                                  {outputTitle(s)}
                                </strong>
                                <span className="sh-meta">
                                  {t.shared(
                                    formatDate(new Date(outputCreated(s)), {
                                      weekday: "short",
                                      day: "numeric",
                                      month: "numeric",
                                      hour: "numeric",
                                      minute: "numeric",
                                    }),
                                  )}
                                  {factSeparator()}
                                  <ShareFacts share={s} short />
                                </span>
                                <ShareState share={s} />
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            )}
            {rows.length > 0 && !filtered.length && <p>{t.noMatches}</p>}
          </div>
          {selected && (!compact || explicit) && (
            <div className="sh-detail">
              <ShareDetail
                key={outputItemID(selected)}
                backButton={backButton}
                share={selected}
                csrf={csrf}
                maxDays={links && typeof links === "object" ? links.maxDays : 0}
                onRemoved={() => setParams(listParams)}
                onBack={() => {
                  // Deep links and reconstructed entries have no known list
                  // behind them; an unconditional Back could leave Outputs.
                  if (rowVisit.current?.entry === location.key)
                    void navigate(-1);
                  else setParams(listParams);
                }}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
function ShareFacts({
  share,
  short = false,
}: {
  share: Share;
  short?: boolean;
}) {
  const offer = useFileOffer(outputItemID(share));
  if (!share.item) return null;
  return (
    <>
      {("view_id" in share.item
        ? viewFacts(share.item)
        : offerFacts(share.item, offer)
      )
        .slice(0, short ? 1 : undefined)
        .join(factSeparator())}
    </>
  );
}
function ShareThumb({ share }: { share: Share }) {
  const offer = useFileOffer(outputItemID(share));
  const item = offer.state === "ready" ? offer.manifest.items[0] : undefined;
  return (
    <span className="sh-thumb">
      {!share.item ? (
        <Icon name="slash" />
      ) : "view_id" in share.item ? (
        <OfferMark kind="view" size="s" />
      ) : item ? (
        <OfferThumb offerId={share.item.offer_id} item={item} />
      ) : (
        <OfferMark kind={offerKind(share.item, offer)} size="s" />
      )}
    </span>
  );
}
function ShareState({ share }: { share: Share }) {
  const t = useText(sharesText);
  const l = useText(viewLinksText);
  const unknown = useViewLinksUnknown();
  const internal = useText(internalSharesText);
  const current = useReceivedShares()?.list;
  const count = current?.named
    ? (current.owned
        .find((s) => s.item_id === outputItemID(share))
        ?.recipients.filter((p) => !p.removed).length ?? 0)
    : 0;
  const category = shareCategory(share, count > 0);
  const paused = !!share.address && isPaused(share.address);
  return (
    <span
      className="sh-state"
      data-testid="shares-state"
      data-state={category}
      data-paused={paused || undefined}
    >
      <Icon
        name={
          !share.item
            ? "slash"
            : category === "public"
              ? "globe"
              : category === "past"
                ? "clock"
                : category === "named"
                  ? "users"
                  : "lock"
        }
      />
      {unknown
        ? l.checking
        : !share.item
          ? t.gone
          : share.address?.state === "expired_by_rule"
            ? l.expiredByRule
            : category === "public"
              ? (paused ? l.paused : l.publicUntil)(
                  formatExpiry(share.address?.public_until ?? ""),
                )
              : category === "past"
                ? t.ended(formatExpiry(share.address?.public_until ?? ""))
                : category === "named"
                  ? internal.namedCount(count)
                  : l.isPrivate}
    </span>
  );
}
function ShareDetail({
  share,
  csrf,
  maxDays,
  backButton,
  onBack,
  onRemoved,
}: {
  share: Share;
  csrf?: string;
  maxDays: number;
  backButton: Ref<HTMLButtonElement>;
  onBack: () => void;
  onRemoved: () => void;
}) {
  const t = useText(sharesText);
  const l = useText(viewLinksText);
  const id = outputItemID(share);
  const internal = useItemSharing(id);
  const follow = useItemFollow(id);
  const mark = useViewAddressMark(id);
  const unknown = useViewLinksUnknown();
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const present = useRef(true);
  useEffect(() => {
    present.current = true;
    return () => {
      present.current = false;
    };
  }, []);
  const pub = !!share.address && isPublic(share.address);
  const paused =
    share.address && isPaused(share.address)
      ? share.address.public_until
      : undefined;
  const act = (write: Promise<void>) => {
    setError("");
    void write.catch((error: Error) =>
      setError(error.message || l.addressesUnknown),
    );
  };
  return (
    <div className="sh-pane">
      <ControlButton
        size="row"
        className="sh-back"
        ref={backButton}
        data-testid="shares-back"
        onPress={onBack}
      >
        <Icon name="back" />
        {t.title}
      </ControlButton>
      {share.conversation && (
        <div className="sh-meta">
          {t.from}{" "}
          <LinkRow kind="inline" href={conversationHref(share)}>
            {agentTitle(share.conversation.title)}
          </LinkRow>
        </div>
      )}
      <header>
        <h2>{outputTitle(share)}</h2>
        <div className="sh-meta">
          <ShareFacts share={share} /> ·{" "}
          {t.shared(fullDate(outputCreated(share)))}
        </div>
      </header>
      <div className="sh-publication">
        <ShareState share={share} />
        {share.item && <ShareFollowLines follow={follow} />}
        {pub && maxDays > 0 && !unknown && share.item && share.address && (
          <div className="sh-url" data-testid="shares-address">
            <input
              aria-label={t.address}
              readOnly
              value={share.address.share_url}
            />
            <CopyButton
              iconOnly
              text={share.address.share_url}
              data-testid="shares-copy"
            />
          </div>
        )}
        <div className="sh-actions">
          <OfferActions
            label={outputTitle(share)}
            publish={
              share.item && (maxDays > 0 || internal || paused)
                ? {
                    public: pub && maxDays > 0,
                    until:
                      pub && maxDays > 0
                        ? share.address?.public_until
                        : undefined,
                    paused,
                    expiredByRule: share.address?.state === "expired_by_rule",
                    maxDays,
                    sharing: internal,
                    pending: mark === "busy" || !csrf,
                    unknown: unknown || mark === "uncertain",
                    onPublic: (on) => {
                      if (csrf)
                        act(
                          setViewPublic(csrf, id, on, defaultExpiry(maxDays)),
                        );
                    },
                    onDuration: (days) => {
                      if (csrf) act(setViewDuration(csrf, id, days));
                    },
                  }
                : undefined
            }
            onTab={
              share.item
                ? () =>
                    window.open(
                      share.item && "view_id" in share.item
                        ? viewTabPath(id)
                        : offerTabPath(id),
                      "_blank",
                      "noopener,noreferrer",
                    )
                : undefined
            }
          >
            {share.address && (
              <ControlButton
                className="ah-offer-ib"
                data-testid="shares-remove"
                aria-label={l.remove}
                title={l.remove}
                variant="quiet"
                size="row"
                isDisabled={!csrf || mark === "busy"}
                onPress={() => setRemoving(true)}
              >
                <Icon name="trash" />
              </ControlButton>
            )}
          </OfferActions>
        </div>
        {pub && maxDays > 0 && <p className="sh-hint">{t.hint}</p>}
      </div>
      {error && <p role="alert">{error}</p>}
      {share.item && <SharePreview share={share} csrf={csrf} />}
      <ModalOverlay
        isOpen={removing}
        onOpenChange={setRemoving}
        className="ah-overlay"
        isDismissable
      >
        <Modal className="ah-modal">
          <AriaDialog
            className="ah-dialog"
            role="alertdialog"
            data-testid="view-address-remove-dialog"
            aria-label={l.removeTitle}
          >
            <Heading slot="title">{l.removeTitle}</Heading>
            <p>{l.removeDesc(outputTitle(share))}</p>
            <div className="ah-dialog-actions">
              <ControlButton
                size="page"
                data-testid="cancel"
                slot="close"
                autoFocus
              >
                {l.cancel}
              </ControlButton>
              <ControlButton
                size="page"
                data-testid="view-address-remove-confirm"
                variant="danger"
                onPress={() => {
                  setRemoving(false);
                  if (csrf && share.address)
                    act(
                      deleteViewAddressForGood(csrf, share.address).then(() => {
                        if (present.current) onRemoved();
                      }),
                    );
                }}
              >
                {l.removeConfirm}
              </ControlButton>
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}
function SharePreview({ share, csrf }: { share: Share; csrf?: string }) {
  const t = useText(sharesText);
  const offer = useFileOffer(outputItemID(share));
  const [src, setSrc] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [path, setPath] = useState<string>();
  const id =
    share.item && "view_id" in share.item ? share.item.view_id : undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a reopen deliberately requests a fresh one-time grant.
  useEffect(() => {
    if (!id || !csrf) return;
    let current = true;
    void mintViewURL(csrf, id)
      .then((url) => {
        if (current) setSrc(url);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [id, csrf, attempt]);
  if (id)
    return src ? (
      <ViewFrame
        src={src}
        title={outputTitle(share)}
        onReopen={() => {
          setSrc(undefined);
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    ) : (
      <p role="status">{failed ? t.failed : t.loading}</p>
    );
  if (offer.state !== "ready") return <p role="status">{t.loading}</p>;
  const { manifest } = offer;
  const item = path
    ? manifest.items.find((i) => i.path === path)
    : manifest.items.length === 1 && !manifest.offer.folder
      ? manifest.items[0]
      : undefined;
  return item ? (
    <>
      <ControlButton
        size="row"
        data-testid="offer-panel-back"
        onPress={() => setPath(undefined)}
        isDisabled={!path}
      >
        <Icon name="back" />
        {manifest.offer.title}
      </ControlButton>
      <OfferedFileView offerId={manifest.offer.offer_id} item={item} />
    </>
  ) : (
    <OfferFolder
      offer={manifest.offer}
      items={manifest.items}
      onOpen={setPath}
      onTab={(path) =>
        window.open(
          offerTabPath(manifest.offer.offer_id, path),
          "_blank",
          "noopener,noreferrer",
        )
      }
    />
  );
}
