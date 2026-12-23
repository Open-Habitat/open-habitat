import { locale } from "../../../i18n";
import { helperArchiveText } from "../../helperArchive";

export default locale("zh-TW", helperArchiveText, {
  incomplete: "有些協助代理的狀態無法讀取，因此這份清單可能不完整。",
  loading: "正在讀取協助代理的狀態…",
  close: "關閉",
  branch: "開啟分支",
  branchTitle: "協助代理的分支",
  branchUnavailable: "無法取得分支的詳細資料。",
  restored: "已從封存還原 · 協助代理也一併還原，但沒有啟動",
  working: (n) => `第${n}輪未完成 · 保留在分支上`,
  unlanded: (n) => `第${n}輪已回報 · 工作在分支上，未合併`,
  unconfirmed: "尚未確認合併",
  landed: "已回報的各輪工作都已合併",
  source: "來源分支",
  worktree: "工作樹",
});
