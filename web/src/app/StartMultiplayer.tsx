import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { multiplayerText } from "../text/multiplayer";
import { createTracked } from "./conversations";
import { InviteDialog, useSharedOwner } from "./MultiplayerOwner";
import { WriteRefused } from "./mutations";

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
  const [problem, setProblem] = useState("");
  const [id, setId] = useState<string>();
  const owner = useSharedOwner(id, csrf, !!id, null);
  useEffect(() => () => pending.current?.abort(), []);
  const start = async () => {
    if (blocked || pending.current || id) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setProblem("");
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
      if (!controller.signal.aborted)
        setProblem(
          error instanceof WriteRefused
            ? error.code === "multiplayer_unavailable"
              ? "unavailable"
              : error.code === "capability_off"
                ? "rule"
                : "failed"
            : "failed",
        );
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
        <p role="alert" className="ah-c2a-problem">
          {problem === "unavailable"
            ? t.startWithoutKey
            : problem === "rule"
              ? t.startRule
              : t.startFailed}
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
