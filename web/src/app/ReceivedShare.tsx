import { useCallback, useEffect, useRef, useState } from "react";
import { Callout } from "../components/Callout";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { OfferMark } from "../components/OfferCard";
import { useShareMoment } from "../components/ShareFollow";
import { ViewFrame } from "../components/ViewPanel";
import { useText } from "../i18n";
import { factSeparator, gapAfter } from "../i18n/facts";
import { internalSharesText } from "../text/internalShares";
import { shareFollowText } from "../text/shareFollow";
import {
  dismissEndedShare,
  type EndedShare,
  openReceivedShare,
  type ReceivedShare,
  shareNews,
  useReceivedShares,
} from "./internalShares";
import { noteShareSeen, useSharesSeen } from "./shareSeen";
import "./ReceivedShare.css";

/** When what the share shows last changed, in one phrase. */
function useShareState() {
  const f = useText(shareFollowText);
  const moment = useShareMoment();
  return (share: ReceivedShare, tookBack: boolean) => {
    if (!share.update) return undefined;
    const { at } = moment(share.update.changed_at);
    return tookBack
      ? f.ownerWentBack(share.owner, at)
      : share.update.version === 1
        ? f.shared(at)
        : f.updated(at);
  };
}

function useEndedLine() {
  const f = useText(shareFollowText);
  const moment = useShareMoment();
  return (share: EndedShare) => {
    const { at } = moment(share.ended_at);
    return share.reason === "deleted"
      ? f.endedDeleted(at)
      : f.endedWithdrawn(share.owner, at);
  };
}

export function ReceivedShareRows({
  onOpen,
}: {
  onOpen: (id: string) => void;
}) {
  const t = useText(internalSharesText);
  const f = useText(shareFollowText);
  const context = useReceivedShares();
  const seen = useSharesSeen(context?.identity ?? "");
  const stateOf = useShareState();
  const endedLine = useEndedLine();
  const [busy, setBusy] = useState<string>();
  const received = context?.list?.received ?? [];
  const ended = context?.list?.ended ?? [];
  if (!context || (!received.length && !ended.length)) return null;
  const dismiss = (id: string) => {
    setBusy(id);
    void dismissEndedShare(context.csrf, id)
      .catch(() => {
        // The row stays, so it can be pressed again.
      })
      .finally(() => {
        setBusy(undefined);
        context.refresh();
      });
  };
  return (
    <section
      className="sh-received"
      aria-label={t.received}
      data-testid="received-shares"
    >
      <h2>{t.received}</h2>
      {received.length ? (
        <ul className="sh-rows">
          {received.map((share) => {
            const { fresh, tookBack } = shareNews(share, seen[share.id]);
            const state = stateOf(share, tookBack);
            return (
              <li key={share.id}>
                <button
                  type="button"
                  className="sh-row"
                  onClick={() => onOpen(share.id)}
                  data-testid="received-share-row"
                  data-new={fresh || undefined}
                >
                  <OfferMark
                    kind={share.kind === "view" ? "view" : "folder"}
                    size="s"
                  />
                  <span className="sh-row-text">
                    <strong>{share.title}</strong>
                    <span className="sh-meta">{t.from(share.owner)}</span>
                    {state ? (
                      <span
                        className="sh-received-state"
                        data-new={fresh || undefined}
                      >
                        {fresh && seen[share.id] === undefined
                          ? f.fresh(state)
                          : state}
                      </span>
                    ) : null}
                  </span>
                  <Icon name="forward" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {ended.length ? (
        <>
          <h3>{f.endedHead}</h3>
          <ul className="sh-rows">
            {ended.map((share) => (
              <li
                key={share.id}
                className="sh-received-ended"
                data-testid="ended-share-row"
                data-reason={share.reason}
              >
                <div className="sh-row">
                  <OfferMark
                    kind={share.kind === "view" ? "view" : "folder"}
                    size="s"
                  />
                  <span className="sh-row-text">
                    <strong>{share.title}</strong>
                    <span className="sh-meta">{t.from(share.owner)}</span>
                    <span className="sh-received-state">
                      {endedLine(share)}
                    </span>
                  </span>
                </div>
                <ControlButton
                  size="row"
                  variant="quiet"
                  data-testid="dismiss-ended-share"
                  aria-label={f.dismiss(share.title)}
                  title={f.dismiss(share.title)}
                  isDisabled={busy === share.id}
                  onPress={() => dismiss(share.id)}
                >
                  <Icon name="cross" />
                </ControlButton>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

export function OpenReceivedShare({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const t = useText(internalSharesText);
  const f = useText(shareFollowText);
  const context = useReceivedShares();
  const seen = useSharesSeen(context?.identity ?? "");
  const stateOf = useShareState();
  const endedLine = useEndedLine();
  const csrf = context?.csrf;
  const share = context?.list?.received.find((s) => s.id === id);
  const ended = context?.list?.ended.find((s) => s.id === id);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  const shown = share ?? ended;
  const state = share
    ? stateOf(share, shareNews(share, seen[share.id]).tookBack)
    : undefined;
  return (
    <section
      data-testid="received-share-detail"
      className="sh-received-detail"
      aria-label={t.received}
    >
      <header>
        <ControlButton
          ref={close}
          size="row"
          variant="quiet"
          onPress={onClose}
          aria-label={t.close}
        >
          <Icon name="back" /> {t.received}
        </ControlButton>
        {shown && (
          <div>
            <h2>{shown.title}</h2>
            <p>
              {[t.from(shown.owner), state ?? (share ? t.readOnly : undefined)]
                .filter(Boolean)
                .join(factSeparator())}
            </p>
            {share?.update ? (
              <p>
                {share.update.follows
                  ? f.updatesItself(share.owner)
                  : f.viewOnly}
              </p>
            ) : null}
          </div>
        )}
      </header>
      {share && csrf ? (
        <ShareFrame
          key={`${csrf}:${share.id}`}
          share={share}
          csrf={csrf}
          identity={context.identity}
          seen={seen[share.id]}
        />
      ) : ended ? (
        <div data-testid="received-share-ended" role="status">
          <Callout tone="neutral" title={endedLine(ended)}>
            {f.endedHelp(ended.owner)}
          </Callout>
        </div>
      ) : (
        <p role="status">{context?.list ? t.openFailed : t.opening}</p>
      )}
    </section>
  );
}

function ShareFrame({
  share,
  csrf,
  identity,
  seen,
}: {
  share: ReceivedShare;
  csrf: string;
  identity: string;
  seen?: number;
}) {
  const t = useText(internalSharesText);
  const f = useText(shareFollowText);
  const moment = useShareMoment();
  const [result, setResult] = useState<
    { src: string; version?: number } | "failed"
  >();
  // Read once, before opening marks the current version as seen.
  const [stepped] = useState(() => shareNews(share, seen).tookBack);
  const request = useRef<AbortController | null>(null);
  const open = useCallback(() => {
    request.current?.abort();
    const next = new AbortController();
    request.current = next;
    setResult(undefined);
    void openReceivedShare(csrf, share.id, next.signal).then(
      (opened) => {
        if (next.signal.aborted) return;
        setResult(opened);
        if (opened.version) noteShareSeen(identity, share.id, opened.version);
      },
      () => {
        if (!next.signal.aborted) setResult("failed");
      },
    );
  }, [csrf, share.id, identity]);
  useEffect(() => {
    open();
    return () => request.current?.abort();
  }, [open]);
  if (!result) return <p role="status">{t.opening}</p>;
  if (result === "failed") return <p role="alert">{t.openFailed}</p>;
  const { update } = share;
  const { at } = moment(update?.changed_at ?? new Date().toISOString());
  // What is on screen never changes under the reader: the frame keeps the
  // version it opened and this line offers the current one. A list read
  // before the opening may still name an older version.
  const behind =
    !!update && !!result.version && update.version > result.version;
  return (
    <>
      {behind ? (
        <div
          className="sh-received-update"
          role="status"
          data-testid="share-update-bar"
        >
          <span>
            <strong>
              {update.stepped_back
                ? f.ownerWentBack(share.owner, at)
                : f.updated(at)}
            </strong>{" "}
            {update.stepped_back
              ? f.readingGone
              : update.change
                ? f.readingChange(update.change.replace(/[.!?…]$/u, ""))
                : f.reading}
          </span>
          <ControlButton
            size="row"
            variant="primary"
            data-testid="share-show-current"
            onPress={open}
          >
            {f.showCurrent}
          </ControlButton>
        </div>
      ) : stepped && update?.stepped_back ? (
        <p className="ah-share-changed">
          <Icon name="restore" /> <span>{f.readGone}</span>
        </p>
      ) : update?.change ? (
        <p className="ah-share-changed" data-testid="share-change">
          <Icon name="refresh" />{" "}
          <span>
            <strong>{f.changed}</strong>
            {gapAfter(f.changed)}
            {update.change}
          </span>
        </p>
      ) : null}
      {share.kind === "view" ? (
        <ViewFrame title={share.title} src={result.src} onReopen={open} />
      ) : (
        <iframe
          src={result.src}
          title={share.title}
          sandbox="allow-downloads"
          referrerPolicy="no-referrer"
          data-testid="received-file-frame"
        />
      )}
    </>
  );
}
