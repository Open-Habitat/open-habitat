import type { StatusItem } from "../components/StatusBell";
import { useText } from "../i18n";
import { sentences } from "../i18n/facts";
import { appText } from "../text/app";
import { worktreeRuleText } from "../text/worktreeRule";
import type { Snapshot } from "./snapshot";
import {
  type RuleControl,
  useWorktreeRule,
  WorktreeRuleNotice,
} from "./WorktreeRule";
import type { RuleRow } from "./workspaceWorktrees";

type AppText = (typeof appText)["fi"];
type RunLink = (row: RuleRow) => string | undefined;

/** The old front page's notices about the whole server, folded into the top
 * bar's bell when the new shell has no front page to carry them. */
export function useNewShellNoticeItems({
  snapshot,
  source,
  visibleCount,
  csrf,
  worktreeRuleEnabled,
  onRefresh,
  onRestored,
  runLink,
}: {
  snapshot?: Snapshot;
  source: string;
  visibleCount: number;
  csrf?: string;
  worktreeRuleEnabled: boolean;
  onRefresh: () => void;
  onRestored: () => void;
  runLink?: RunLink;
}): StatusItem[] {
  const t = useText(appText) as AppText;
  const worktreeText = useText(worktreeRuleText);
  const rule: RuleControl = useWorktreeRule(
    csrf,
    worktreeRuleEnabled && !!csrf,
  );
  const items: StatusItem[] = [];
  const annotation = snapshot?.sources.find(
    (f) => f.source === "annotation",
  )?.state;
  const history = snapshot?.sources.find(
    (f) => f.source === "pi_history",
  )?.state;
  if (snapshot && (annotation !== "confirmed" || history !== "confirmed")) {
    items.push({
      key: "archive-incomplete",
      tone: "warning",
      icon: "archive",
      group: "server",
      short: t.archiveIncompleteTitle,
      title: t.archiveIncompleteTitle,
      body: sentences(
        annotation !== "confirmed" ? t.archiveMarksUnread : "",
        history !== "confirmed" ? t.archiveHistoryUnread : "",
        t.refreshData,
      ),
      actions: [{ label: t.refreshAction, onPress: onRefresh }],
    });
  }
  if (source === "absent") {
    items.push({
      key: "catalog-missing",
      tone: "warning",
      icon: "folder",
      group: "server",
      short: t.catalogMissingTitle,
      title: t.catalogMissingTitle,
      body: t.catalogMissingDetail,
      actions: [{ label: t.refreshAction, onPress: onRefresh }],
    });
  } else if (source !== "confirmed") {
    items.push({
      key: "workspaces-partial",
      tone: "warning",
      icon: "folder",
      group: "server",
      short: t.workspacesPartialTitle,
      title: t.workspacesPartialTitle,
      body: t.workspacesPartialDetail,
      actions: [{ label: t.refreshAction, onPress: onRefresh }],
    });
  } else if (visibleCount === 0) {
    items.push({
      key: "workspaces-empty",
      tone: "info",
      icon: "folder",
      group: "server",
      short: t.workspacesEmptyTitle,
      title: t.workspacesEmptyTitle,
      body: t.workspacesEmptyDetail,
      actions: [{ label: t.refreshAction, onPress: onRefresh }],
    });
  }
  if (
    worktreeRuleEnabled &&
    csrf &&
    rule.report &&
    (rule.report.checked_at || rule.report.rows.length)
  ) {
    items.push({
      key: "worktree-rule",
      tone: "info",
      group: "server",
      short: worktreeText.checkNotice,
      title: worktreeText.checkNotice,
      content: (
        <WorktreeRuleNotice
          csrf={csrf}
          rule={rule}
          onRestored={onRestored}
          runLink={runLink}
        />
      ),
    });
  }
  return items;
}
