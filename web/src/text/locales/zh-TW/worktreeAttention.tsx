import { locale } from "../../../i18n";
import { worktreeAttentionText } from "../../worktreeAttention";

export default locale("zh-TW", worktreeAttentionText, {
  count: (n, size) => `${n} · ${size}`,
  intro: "代理在這個工作區中的工作副本。這裡顯示需要你處理的項目。",
  nothing: "沒有需要你處理的項目。",
  kind: {
    helper: "協助代理",
    worker: "工作代理",
    ended: "工作代理，已結束",
    none: "工作樹",
  },
  from: (conversation, tag) => (
    <>
      來自{conversation} {tag}
    </>
  ),
  archived: "已封存",
  active: "進行中",
  helperWaiting: "協助代理保留這個工作副本，供下一輪使用。",
  helperLanded: "每一輪的工作都已合併。",
  helperWorking: "協助代理正在這裡進行這一輪的工作。",
  helperAttention:
    "協助代理的工作停滯了或尚未合併，因此不會自行釋出工作副本。代理會在對話中處理。",
  workerWorking: "工作代理正在這裡執行任務。完成後，主代理會合併成果。",
  workerWaiting: "工作代理已完成，正在等代理合併或捨棄成果。",
  workerAttention: "工作代理停滯了。代理會在對話中決定如何處理。",
  archivedNobody: "這個對話已封存，因此在你還原之前，不會有人處理。",
  ended: "工作代理已結束，沒有人再使用這個工作副本。",
  none: "沒有代理保留這個工作樹。",
  merged: "成果已合併，因此刪除不會失去任何內容。",
  ahead: (n) => `刪除工作副本後，其中的${n}個提交仍會留在分支上。`,
  dirty: "其中有尚未儲存的變更。",
  missing: "目錄已刪除，但Git中仍有記錄。",
  releases: (when) => `將於${when}自動釋出。`,
  releasesSoon: "即將自動釋出。",
  today: (time) => `今天${time}`,
  tomorrow: (time) => `明天${time}`,
  on: (date) => date,
  restore: "還原對話",
  open: "開啟對話",
  gitFacts: "Git詳細資訊",
  directory: "目錄",
  branch: "分支",
  size: "大小",
  run: "Taskfleet執行",
  aheadOf: (n, base) => `${n}個提交不在分支${base}上`,
  mergedInto: "已合併",
  rest: (n) => `另外${n}個不需要你處理`,
  restRelease: (names) => `${names}會自動釋出`,
  restWaiting: (names) => `${names}正在等代理`,
  restWorking: (names) => `${names}工作中`,
});
