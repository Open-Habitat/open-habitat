import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { multiplayerText } from "../text/multiplayer";
import { createTracked } from "./conversations";
import { InviteDialog, useSharedOwner } from "./MultiplayerOwner";
import { readShares, Unavailable } from "./multiplayer";
import { refusalReason, WriteRefused } from "./mutations";

type StartProblem = { reason: "unavailable" | "rule" | "failed"; text: string };

function startProblem(
  error: unknown,
  t: typeof multiplayerText.en,
): StartProblem {
  const refused = error instanceof WriteRefused ? error : undefined;
  if (refused?.code === "multiplayer_unavailable")
    return { reason: "unavailable", text: t.startWithoutKey };
  if (refused?.code !== "capability_off")
    return { reason: "failed", text: t.startFailed };
  // The rule is the site's AI services or shared conversations as a whole.
  return {
    reason: "rule",
    text: refused.rule
      ? refusalReason(refused.code, 409, refused.rule)
      : t.startRule,
  };
}

export function StartMultiplayer({
  workspace,
  csrf,
  identity,
  blocked,
  noticeHost,
  row = false,
}: {
  workspace: string;
  csrf: string;
  identity: string;
  blocked: boolean;
  /** The row after the strip where a pause or a failed start is told in
   * flow, instead of covering what follows the bar. */
  noticeHost?: HTMLElement | null;
  /** A settings row instead of the old header button. */
  row?: boolean;
}) {
  const t = useText(multiplayerText);
  const navigate = useNavigate();
  const pending = useRef<AbortController | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<StartProblem>();
  const [id, setId] = useState<string>();
  const [site, setSite] = useState<"allowed" | "paused" | "missing">();
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const read = () => {
      if (pending) return;
      pending = true;
      void readShares(controller.signal)
        .then(
          (view) => {
            if (!controller.signal.aborted)
              setSite(
                view.start_configured === false
                  ? "missing"
                  : view.site_rule === "off"
                    ? "paused"
                    : "allowed",
              );
          },
          (error) => {
            if (!controller.signal.aborted)
              setSite(
                error instanceof Unavailable && error.reason === "gone"
                  ? "missing"
                  : undefined,
              );
          },
        )
        .finally(() => {
          pending = false;
        });
    };
    read();
    window.addEventListener("focus", read);
    return () => {
      controller.abort();
      window.removeEventListener("focus", read);
    };
  }, []);
  const owner = useSharedOwner(id, csrf, !!id, null);
  useEffect(() => () => pending.current?.abort(), []);
  const start = async () => {
    if (blocked || site !== "allowed" || pending.current || id) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setProblem(undefined);
    try {
      const created = await createTracked(
        workspace,
        csrf,
        `nah:${identity}:uncertain:${workspace}`,
        () => !controller.signal.aborted,
        { multiplayer: true },
        undefined,
        undefined,
        controller.signal,
      );
      if (created) setId(created.agent_id);
    } catch (error) {
      if (!controller.signal.aborted) setProblem(startProblem(error, t));
    } finally {
      pending.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  const notice = problem ? (
    <p
      role="alert"
      className="ah-c2a-problem"
      data-testid="start-multiplayer-problem"
      data-reason={problem.reason}
    >
      {problem.text}
    </p>
  ) : site === "paused" ? (
    <p className="ah-c2a-problem" data-testid="start-multiplayer-unavailable">
      {t.startRule}
    </p>
  ) : null;
  return (
    <>
      {(!blocked || busy || id) && site === "allowed" && (
        <ControlButton
          variant={row ? "quiet" : "secondary"}
          size="row"
          className={row ? "cw-open" : "ah-c2a-multiplayer"}
          data-testid="start-multiplayer"
          isDisabled={blocked || busy || !!id}
          onPress={() => void start()}
        >
          {row ? (
            <>
              <span className="cw-mark">
                <Icon name="users" />
              </span>
              <span className="cw-title">{t.start}</span>
            </>
          ) : (
            <>
              <Icon name="users" />
              <span>{t.start}</span>
            </>
          )}
        </ControlButton>
      )}
      {notice
        ? noticeHost === undefined
          ? notice
          : noticeHost
            ? createPortal(notice, noticeHost)
            : null
        : null}
      {id && (
        <InviteDialog
          agentId={id}
          owner={owner}
          onClose={() => {
            setId(undefined);
            navigate(`/workspaces/${workspace}?conversation=${id}`);
          }}
        />
      )}
    </>
  );
}
