import { type HistoryPage, readHistory } from "./history";
import type { ProcessEvent } from "./processes";
import { readFetch } from "./transportFailure";

/** Messages per page: the person's prompts and the agent's visible replies.
 * Tool steps between them come along without counting, so even a tool-heavy
 * conversation opens with a long stretch of readable history. The daemon
 * still bounds a page by entries and bytes. */
export const historyPageMessages = 100;

const nativeRevision = /^[A-Za-z0-9_-]{24}$/;

/** Whether every taskfleet run a process event names was shown merged, with
 * no branch or worktree kept. A merged run's row cannot change what the view
 * shows: its label does not depend on kept work, and with its branch gone
 * taskfleet takes the landing from the recorded merge. An ended run that did
 * not merge can still turn out to keep work (taskfleet may not have been able
 * to check its branch), and a run missing from the event (taskfleet did not
 * answer in time) may still appear, so neither is settled here. */
function runsSettled(event: ProcessEvent): boolean {
  return event.run_ids.every((runId) =>
    event.spinoff?.some(
      (run) =>
        run.run_id === runId &&
        run.status === "done" &&
        run.landed &&
        run.state === "merged" &&
        run.preserved === false,
    ),
  );
}

/** Whether a held newest page can be revalidated instead of read again. The
 * daemon reads a process event's taskfleet runs outside the native file and
 * the view shows them as current, so a page whose events name a run that may
 * still change is read in full. A skill entry's description, also read from
 * outside (the skill's file), is a label that a revalidated page keeps until
 * the native file next changes. */
export function revalidates(page: HistoryPage): boolean {
  return (
    nativeRevision.test(page.native_revision) &&
    page.entries.every(
      (entry) =>
        !entry.blocks?.some(
          (block) => block.process_event && !runsSettled(block.process_event),
        ),
    )
  );
}

/** Network-only pager. The consumer owns the contiguous window and scroll position. */
export class ConversationPager {
  private readonly pending = new Map<AbortController, string>();

  /** `held` is the newest page the window holds, read from the tail. The
   * daemon answers 304 while the native file is unchanged since it was
   * read, and the held page is then the page. */
  private async page(
    id: string,
    before: string | undefined,
    signal?: AbortSignal,
    held?: HistoryPage,
  ): Promise<HistoryPage> {
    const controller = new AbortController();
    this.pending.set(controller, id);
    const combined = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;
    try {
      const query = new URLSearchParams({
        messages: String(historyPageMessages),
      });
      if (before !== undefined) query.set("before", before);
      const conditional =
        before === undefined &&
        held?.agent_id === id &&
        revalidates(held) &&
        !held.entries.some((entry) => entry.schedule_memory)
          ? held
          : undefined;
      if (conditional) query.set("if_revision", conditional.native_revision);
      const response = await readFetch(
        `/api/v1/agents/${encodeURIComponent(id).replace("%3A", ":")}/history?${query}`,
        {
          credentials: "same-origin",
          cache: "no-store",
          signal: combined,
          headers: {
            "X-Open-Habitat-Wire-Additions": "1",
            "X-Open-Habitat-Schedule-Continuation": "1",
          },
        },
      );
      if (response.status === 404) throw new Error("history_missing");
      if (response.status === 304) {
        if (!conditional) throw new Error("invalid page");
        return conditional;
      }
      const value = await readHistory(response);
      if (
        !("entries" in value) ||
        value.agent_id !== id ||
        typeof value.older_complete !== "boolean" ||
        typeof value.boundary_found !== "boolean" ||
        (!value.boundary_found &&
          (value.entries.length !== 0 || before === undefined)) ||
        (value.boundary_found && !value.older_complete && !value.next_before) ||
        (before !== undefined &&
          value.boundary_found &&
          !value.entries.some((e) => e.entry_key === before))
      )
        throw new Error("invalid page");
      return value;
    } finally {
      this.pending.delete(controller);
    }
  }

  tail(
    id: string,
    signal?: AbortSignal,
    held?: HistoryPage,
  ): Promise<HistoryPage> {
    return this.page(id, undefined, signal, held);
  }

  /** A lost boundary never authorizes joining disjoint pages: reload the tail. */
  async older(
    id: string,
    cursor: string,
    signal?: AbortSignal,
  ): Promise<HistoryPage> {
    const page = await this.page(id, cursor, signal);
    return page.boundary_found ? page : this.tail(id, signal);
  }

  /** Pages are newest first. A shared key is only a witness, not a merge operation. */
  async reconnect(
    id: string,
    heldKeys: ReadonlySet<string>,
    maxPages: number,
    signal?: AbortSignal,
    held?: HistoryPage,
  ): Promise<{ pages: HistoryPage[]; met: boolean }> {
    if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 100)
      throw new Error("invalid page bound");
    const pages: HistoryPage[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < maxPages; i++) {
      const page = await this.page(
        id,
        cursor,
        signal,
        cursor === undefined ? held : undefined,
      );
      if (!page.boundary_found)
        return { pages: [await this.tail(id, signal)], met: false };
      pages.push(page);
      if (page.entries.some((e) => heldKeys.has(e.entry_key)))
        return { pages, met: true };
      if (
        page.older_complete ||
        !page.next_before ||
        page.next_before === cursor
      )
        break;
      cursor = page.next_before;
    }
    return { pages, met: false };
  }

  /** Aborts every read in flight except those for the conversations in `keep`. */
  cancelAll(keep?: ReadonlySet<string>): void {
    for (const [controller, id] of this.pending) {
      if (keep?.has(id)) continue;
      controller.abort();
      this.pending.delete(controller);
    }
  }
}

export const conversationPager = new ConversationPager();
