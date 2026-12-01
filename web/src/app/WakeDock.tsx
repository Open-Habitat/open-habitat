import { useState } from "react";
import { WakeChip } from "../components/WakeChip";
import { useText } from "../i18n";
import { scheduledWakeText } from "../text/scheduledWake";
import { changeWake } from "./conversations";
import type { Agent } from "./snapshot";
import { pendingWakeModels } from "./wakesArchive";

/** Writes wait for the daemon's published change. */
export function WakeDock({
  agent,
  csrf,
}: {
  agent?: Pick<Agent, "agent_id" | "wakes" | "archive">;
  csrf?: string;
}) {
  const t = useText(scheduledWakeText);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ agent: string; text: string }>();
  if (!agent || agent.archive === "archived") return null;
  const wakes = pendingWakeModels(agent);
  if (!wakes.length) return null;
  const run = (wakeId: string, action: "move" | "cancel", at?: Date) => {
    if (!csrf || busy) return;
    setBusy(true);
    setProblem(undefined);
    void changeWake(agent.agent_id, wakeId, action, csrf, at)
      .catch(() => setProblem({ agent: agent.agent_id, text: t.changeFailed }))
      .finally(() => setBusy(false));
  };
  return (
    <WakeChip
      key={agent.agent_id}
      wakes={wakes}
      busy={busy || !csrf}
      problem={problem?.agent === agent.agent_id ? problem.text : undefined}
      onMove={(id, at) => run(id, "move", at)}
      onCancel={(id) => run(id, "cancel")}
    />
  );
}
