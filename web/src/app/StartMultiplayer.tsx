import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { multiplayerText } from "../text/multiplayer";
import { createTracked } from "./conversations";
import { InviteDialog, useSharedOwner } from "./MultiplayerOwner";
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
}: {
  workspace: string;
  csrf: string;
  identity: string;
  blocked: boolean;
}) {
  const t = useText(multiplayerText);
  const navigate = useNavigate();
  const pending = useRef<AbortController | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<StartProblem>();
  const [id, setId] = useState<string>();
  const owner = useSharedOwner(id, csrf, !!id, null);
  useEffect(() => () => pending.current?.abort(), []);
  const start = async () => {
    if (blocked || pending.current || id) return;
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
  return (
    <>
      {(!blocked || busy || id) && (
        <ControlButton
          variant="secondary"
          size="row"
          className="ah-c2a-multiplayer"
          data-testid="start-multiplayer"
          isDisabled={blocked || busy || !!id}
          onPress={() => void start()}
        >
          <Icon name="users" />
          <span>{t.start}</span>
        </ControlButton>
      )}
      {problem && (
        <p
          role="alert"
          className="ah-c2a-problem"
          data-testid="start-multiplayer-problem"
          data-reason={problem.reason}
        >
          {problem.text}
        </p>
      )}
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
