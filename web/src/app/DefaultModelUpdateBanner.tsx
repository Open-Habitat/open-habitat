import { useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { chosenModelName } from "../components/modelPresentation";
import { WarningBanner } from "../components/WarningBanner";
import { useText } from "../i18n";
import { defaultModelUpdateText } from "../text/defaultModelUpdate";
import { mutationFetch, writeOutcome } from "./mutations";
import { readModels, usePiModels } from "./PiModels";
import { useQuickModelList } from "./quickModelList";

type Action = "accept" | "dismiss" | "undo";

export function DefaultModelUpdateBanner({
  csrf,
  writable,
}: {
  csrf: string;
  writable: boolean;
}) {
  const t = useText(defaultModelUpdateText);
  const { data, defaultPending, refreshAfterWrite } = usePiModels();
  const { refresh: refreshList } = useQuickModelList();
  const notice = data?.default_update;
  const writing = useRef<AbortController | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [handled, setHandled] = useState<string>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => () => writing.current?.abort(), []);
  const noticeID = notice?.id;
  useEffect(() => {
    setHandled((id) => (id === noticeID ? id : undefined));
    setFailed((id) => (id === noticeID ? id : undefined));
  }, [noticeID]);
  if (!notice || !data || notice.id === handled) return null;

  const apply = async (action: Action) => {
    if (!writable || writing.current || defaultPending) return;
    const controller = new AbortController();
    writing.current = controller;
    setPending(true);
    setFailed(undefined);
    let saved = false;
    try {
      const response = await mutationFetch(
        "pi.default_update",
        "/api/v1/pi/models",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": csrf,
          },
          body: JSON.stringify({ default_update: action, notice: notice.id }),
          signal: controller.signal,
        },
      );
      const outcome = await writeOutcome(response);
      if (outcome.kind === "ok") {
        const receipt = await readModels(outcome.response);
        saved = receipt.default_update?.id !== notice.id;
      }
    } catch {
      // A lost reply can still be a successful write. The next read settles it.
    } finally {
      if (!controller.signal.aborted) {
        writing.current = undefined;
        setPending(false);
        if (saved) setHandled(notice.id);
        else setFailed(notice.id);
        refreshAfterWrite();
        if (action !== "dismiss") refreshList();
      }
    }
  };
  const moved = notice.kind === "moved";
  const name = (id: string) =>
    chosenModelName(`claude-bridge/${id}`, data.models);
  const disabled = !writable || pending || defaultPending;
  return (
    <WarningBanner
      data-testid="default-model-update"
      data-state={notice.kind}
      tone={moved ? "success" : "neutral"}
      placement="page"
      lifetime="acknowledgement"
      actions={
        <>
          {!moved || notice.can_undo ? (
            <ControlButton
              size="inline"
              data-testid={
                moved
                  ? "default-model-update-undo"
                  : "default-model-update-accept"
              }
              isDisabled={disabled}
              onPress={() => void apply(moved ? "undo" : "accept")}
            >
              {moved ? t.undo : t.accept}
            </ControlButton>
          ) : null}
          <ControlButton
            size="inline"
            variant="quiet"
            data-testid="default-model-update-dismiss"
            isDisabled={disabled}
            onPress={() => void apply("dismiss")}
          >
            {t.dismiss}
          </ControlButton>
        </>
      }
    >
      <p>
        {moved
          ? t.moved(name(notice.from), name(notice.to))
          : t.offer(name(notice.to))}
      </p>
      {failed === notice.id && <p role="alert">{t.retry}</p>}
    </WarningBanner>
  );
}
