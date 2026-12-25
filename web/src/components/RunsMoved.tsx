import { useText } from "../i18n";
import { runsMovedText } from "../text/runsMoved";

/** Habitat's line in the old conversation after another took its runs. */
export type RunsMovedFact = {
  to: string;
  to_title?: string;
  runs: { run_id: string; title?: string }[];
};

export function RunsMovedMarker({
  fact,
  workspaceId,
}: {
  fact: RunsMovedFact;
  workspaceId?: string;
}) {
  const t = useText(runsMovedText);
  const names = fact.runs.map((run) => run.title || run.run_id).join(", ");
  const destination = t.destination(fact.to_title || undefined);
  return (
    <aside className="ah-pi-extension" role="note" data-testid="runs-moved">
      <span>{t.habitat} </span>
      <span>{t.moved(names, fact.runs.length)} </span>
      {workspaceId ? (
        <a href={`/workspaces/${workspaceId}?conversation=${fact.to}`}>
          {destination}
        </a>
      ) : (
        <span>{destination}</span>
      )}
    </aside>
  );
}
