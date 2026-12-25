import { textNow } from "../i18n";
import { factSeparator, listComma } from "../i18n/facts";
import { archiveNoticeText } from "../text/archiveNotice";
import { liveHelper, type Spinoff } from "./spinoffs";
import { activeWorkers } from "./workerChain";

/** What the archive notice says went with the conversation: its named
 * helpers, an unfinished round, and a read that could not name them all. */
export function helpersArchiveDetail(
  runs: Spinoff[],
  incomplete = false,
): string | undefined {
  const t = textNow(archiveNoticeText);
  const live = activeWorkers(runs).filter(liveHelper);
  const parts: string[] = [];
  if (live.length)
    parts.push(
      t.helpersWent(
        live
          .map((r) => r.resident?.name || r.title || r.run_id)
          .join(listComma()),
      ),
    );
  const working = live.filter((r) => r.resident?.round_state === "working");
  if (working.length)
    parts.push(
      t.helpersWorking(
        working
          .map((r) => r.resident?.name || r.title || r.run_id)
          .join(listComma()),
      ),
    );
  if (incomplete) parts.push(live.length ? t.helpersPartial : t.helpersUnread);
  return parts.join(factSeparator()) || undefined;
}
