import { useCallback, useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { OfferMark } from "../components/OfferCard";
import { ViewFrame } from "../components/ViewPanel";
import { useText } from "../i18n";
import { internalSharesText } from "../text/internalShares";
import {
  openReceivedShare,
  type ReceivedShare,
  useReceivedShares,
} from "./internalShares";
import "./ReceivedShare.css";

export function ReceivedShareRows({
  onOpen,
}: {
  onOpen: (id: string) => void;
}) {
  const t = useText(internalSharesText);
  const received = useReceivedShares()?.list?.received;
  if (!received?.length) return null;
  return (
    <section
      className="sh-received"
      aria-label={t.received}
      data-testid="received-shares"
    >
      <h2>{t.received}</h2>
      <ul className="sh-rows">
        {received.map((share) => (
          <li key={share.id}>
            <button
              type="button"
              className="sh-row"
              onClick={() => onOpen(share.id)}
              data-testid="received-share-row"
            >
              <OfferMark
                kind={share.kind === "view" ? "view" : "folder"}
                size="s"
              />
              <span className="sh-row-text">
                <strong>{share.title}</strong>
                <span className="sh-meta">{t.from(share.owner)}</span>
              </span>
              <Icon name="forward" />
            </button>
          </li>
        ))}
      </ul>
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
  const context = useReceivedShares();
  const csrf = context?.csrf;
  const share = context?.list?.received.find((s) => s.id === id);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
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
        {share && (
          <div>
            <h2>{share.title}</h2>
            <p>
              {t.from(share.owner)} · {t.readOnly}
            </p>
          </div>
        )}
      </header>
      {share && csrf ? (
        <ShareFrame key={`${csrf}:${share.id}`} share={share} csrf={csrf} />
      ) : (
        <p role="status">{context?.list ? t.openFailed : t.opening}</p>
      )}
    </section>
  );
}

function ShareFrame({ share, csrf }: { share: ReceivedShare; csrf: string }) {
  const t = useText(internalSharesText);
  const [result, setResult] = useState<{ src: string } | "failed">();
  const request = useRef<AbortController | null>(null);
  const open = useCallback(() => {
    request.current?.abort();
    const next = new AbortController();
    request.current = next;
    setResult(undefined);
    void openReceivedShare(csrf, share.id, next.signal).then(
      (src) => {
        if (!next.signal.aborted) setResult({ src });
      },
      () => {
        if (!next.signal.aborted) setResult("failed");
      },
    );
  }, [csrf, share.id]);
  useEffect(() => {
    open();
    return () => request.current?.abort();
  }, [open]);
  if (!result) return <p role="status">{t.opening}</p>;
  if (result === "failed") return <p role="alert">{t.openFailed}</p>;
  return share.kind === "view" ? (
    <ViewFrame title={share.title} src={result.src} onReopen={open} />
  ) : (
    <iframe
      src={result.src}
      title={share.title}
      sandbox="allow-downloads"
      referrerPolicy="no-referrer"
      data-testid="received-file-frame"
    />
  );
}
