import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  HelperArchiveRows,
  HelperBranchDialog,
} from "../components/HelperArchive";
import { Icon } from "../components/Icon";
import { useText } from "../i18n";
import { helperArchiveText } from "../text/helperArchive";
import { liveHelper, readSpinoffs, type Spinoff } from "./spinoffs";
import { activeWorkers } from "./workerChain";

export const HelperRestoreContext = createContext<ReadonlySet<string>>(
  new Set(),
);

function HelperBranchRead({
  agent,
  run,
  close,
}: {
  agent: string;
  run: Spinoff;
  close: () => void;
}) {
  const [result, setResult] = useState<{ run?: Spinoff }>();
  useEffect(() => {
    const controller = new AbortController();
    void readSpinoffs(
      agent,
      run.run_id,
      AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    )
      .then((reply) => {
        if (!controller.signal.aborted)
          setResult({ run: reply.runs.find((r) => r.run_id === run.run_id) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({});
      });
    return () => controller.abort();
  }, [agent, run.run_id]);
  return (
    <HelperBranchDialog
      branch={result?.run}
      loading={!result}
      onClose={close}
    />
  );
}

/** A view of Taskfleet, never an archive inventory or a second native history. */
export function ArchivedHelpers({
  agent,
  restored = false,
}: {
  agent: string;
  restored?: boolean;
}) {
  const t = useText(helperArchiveText);
  const [result, setResult] = useState<{
    agent: string;
    runs: Spinoff[];
    incomplete: boolean;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    void readSpinoffs(
      agent,
      null,
      AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    )
      .then((reply) => {
        if (!controller.signal.aborted)
          setResult({
            agent,
            runs: activeWorkers(reply.runs).filter(liveHelper),
            incomplete: reply.availability !== "available",
          });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({ agent, runs: [], incomplete: true });
      });
    return () => controller.abort();
  }, [agent]);
  // Do not insert a loading row and then remove it from under the stream.
  // The inventory is supplementary; only render when it has rows to show.
  if (result?.agent !== agent) return null;
  // A read that names no helper has nothing to show, whether or not it was
  // complete: a lone "could not be read" beside an ordinary conversation is
  // a question nobody can answer.
  if (!result.runs.length) return null;
  return (
    <aside
      className={restored ? "ah-helper-restore" : undefined}
      data-testid={restored ? "helper-restore-note" : "archived-helpers"}
    >
      {restored && result.runs.length > 0 ? (
        <p>
          <Icon name="restore" /> {t.restored}
        </p>
      ) : null}
      {result.incomplete ? <p role="status">{t.incomplete}</p> : null}
      <HelperArchiveRows
        runs={result.runs}
        restored={restored}
        branchView={(run, close) => (
          <HelperBranchRead agent={agent} run={run} close={close} />
        )}
      />
    </aside>
  );
}

export function HelperRestoreNote({ agent }: { agent: string }) {
  const restored = useContext(HelperRestoreContext);
  return restored.has(agent) ? (
    <ArchivedHelpers agent={agent} restored />
  ) : null;
}

/** What the helper read behind an archive said: the live helpers it named,
 * and whether it may have missed some. */
export type ArchiveHelperRead = { runs: Spinoff[]; incomplete: boolean };

/** Reads a conversation's helpers for the archive notice, after the row has
 * already left. Archiving touches no Taskfleet run, so the read only tells
 * what goes with the conversation; nothing merges or is lost whatever it
 * says. A read that fails is reported only when helpers may exist: it named
 * some, or the conversation's own snapshot counts runs of its own. Several
 * reads may be open at once (one per archived conversation); a session
 * change drops them all, and a dropped read answers nothing. */
export function useArchiveHelperRead(binding: string | undefined) {
  const open = useRef(new Set<AbortController>());
  // biome-ignore lint/correctness/useExhaustiveDependencies: A changed session must drop the old person's reads.
  useEffect(
    () => () => {
      for (const controller of open.current) controller.abort();
      open.current.clear();
    },
    [binding],
  );
  return async (
    agent: string,
    runsKnown = false,
  ): Promise<ArchiveHelperRead | undefined> => {
    const controller = new AbortController();
    open.current.add(controller);
    try {
      const reply = await readSpinoffs(
        agent,
        null,
        AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      ).catch(() => undefined);
      if (controller.signal.aborted) return undefined;
      const runs = reply ? activeWorkers(reply.runs).filter(liveHelper) : [];
      return {
        runs,
        incomplete:
          reply?.availability !== "available" && (runs.length > 0 || runsKnown),
      };
    } finally {
      open.current.delete(controller);
    }
  };
}
