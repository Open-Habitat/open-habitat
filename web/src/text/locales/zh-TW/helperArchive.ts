import { locale } from "../../../i18n";
import { helperArchiveText } from "../../helperArchive";

export default locale("zh-TW", helperArchiveText, {
  incomplete: "未能讀取所有協助代理的狀態，因此列表中可能缺少一些協助代理。",
  loading: "正在讀取協助代理狀態…",
  close: "關閉",
  branch: "開啟分支",
  branchTitle: "協助代理的分支",
  branchUnavailable: "無法獲取分支詳情。",
  restored: "已從封存中恢復 · 協助代理已恢復但未啟動",
  working: (n) => `第${n}輪未完成 · 保留在分支上`,
  unlanded: (n) => `第${n}輪已報告 · 工作在分支上，未合併`,
  unconfirmed: "尚未確認是否已合併",
  landed: "已報告的回合均已合併",
  source: "源分支",
  worktree: "工作樹",
});
