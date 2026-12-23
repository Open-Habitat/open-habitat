import { locale } from "../../../i18n";
import { worktreeAttentionText } from "../../worktreeAttention";

export default locale("zh-TW", worktreeAttentionText, {
  count: (n, size) => `${n} · ${size}`,
  intro: "代理在此工作區中的工作副本。目前顯示需要你處理的專案。",
  nothing: "沒有需要你處理的專案。",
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
  helperWaiting: "協助代理會保留此工作副本，供下一回合使用。",
  helperLanded: "所有回合均已合併。",
  helperWorking: "協助代理正在此處進行本回合工作。",
  helperAttention:
    "協助代理的工作已停滯或尚未合併，因此它不會自行釋放工作副本。代理會在對話中處理。",
  workerWorking: "工作代理正在此處執行任務。工作完成後，主代理會將其合併。",
  workerWaiting: "工作代理已完成任務，正在等待代理合併或捨棄其工作。",
  workerAttention: "工作代理已停滯。代理會在對話中決定如何處理。",
  archivedNobody: "對話已封存，因此在你恢復對話之前，不會有代理處理。",
  ended: "工作代理已結束，此工作副本不再有人使用。",
  none: "沒有代理保留此工作樹。",
  merged: "工作已合併，因此刪除不會丟失任何內容。",
  ahead: (n) => `如果刪除工作副本，其中的${n}個提交會保留在分支上。`,
  dirty: "其中有未儲存的變更。",
  missing: "目錄已被刪除，但Git中仍有其記錄。",
  releases: (when) => `將於${when}自動釋放。`,
  releasesSoon: "即將自動釋放。",
  today: (time) => `今天${time}`,
  tomorrow: (time) => `明天${time}`,
  on: (date) => date,
  restore: "恢復對話",
  open: "開啟對話",
  gitFacts: "Git詳細資訊",
  directory: "目錄",
  branch: "分支",
  size: "大小",
  run: "Taskfleet執行",
  aheadOf: (n, base) => `${n}個提交不在分支${base}上`,
  mergedInto: "已合併",
  rest: (n) => `另有${n}個無需你處理`,
  restRelease: (names) => `${names}會自動釋放`,
  restWaiting: (names) => `${names}正在等待代理`,
  restWorking: (names) => `${names}正在工作`,
});
