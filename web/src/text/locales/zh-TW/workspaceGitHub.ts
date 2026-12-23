import { locale } from "../../../i18n";
import { workspaceGitHubText } from "../../workspaceGitHub";

export default locale("zh-TW", workspaceGitHubText, {
  reasons: {
    origin_conflict: "origin指向另一個程式碼儲存庫。請先檢查本地Git，再發布。",
    remote_conflict:
      "GitHub程式碼儲存庫已被使用、可見性不正確，或無法確認是否為空。",
    github_auth_unavailable: "本地GitHub授權與此使用者不匹配。",
    workspace_changed: "工作區在檢查後發生了變化。請重新整理工作區。",
  },
  unconfirmed: "無法確認GitHub或Git的狀態。",
  invalidObservation: "檢查結果無效。",
  catalogFailed: "無法讀取GitHub程式碼儲存庫。",
  importing: "正在匯入…",
  notFree: "無法確認目標位置未被占用。請檢查工作區。",
  progress: (stage, percent, bytes) =>
    `匯入：${stage}${percent === undefined ? "" : ` ${percent}%`}${bytes === undefined ? "" : ` · ${bytes}位元組`}`,
  importUncertain: "無法確定匯入結果。請先檢查本地Git，再重試。",
  imported: "程式碼儲存庫已匯入為工作區。",
  observationFailed: "檢查失敗。沒有變更任何內容。",
  stageRunning: "正在執行步驟…",
  stageUncertain: "無法確認釋出步驟是否完成。請先檢查GitHub和本地Git，再繼續。",
  stageDone: {
    create: "已建立GitHub程式碼儲存庫。請重新檢查以確認下一步。",
    origin: "已設定origin。請重新檢查以確認下一步。",
    push: "已確認推送。請重新檢查以確認下一步。",
  },
  label: "GitHub工作區",
  importTitle: "匯入GitHub程式碼儲存庫",
  showRepos: "顯示程式碼儲存庫",
  searchRepos: "搜尋程式碼儲存庫",
  repo: "程式碼儲存庫",
  chooseRepo: "選擇程式碼儲存庫",
  import: "匯入為工作區",
  continueTitle: "繼續釋出到GitHub",
  publishTitle: "釋出到GitHub",
  continueText:
    "GitHub origin沒有顯示已獲取的分支。在執行任何推送步驟之前，請檢查擁有者、程式碼儲存庫和可見性。",
  publishText:
    "每個步驟（建立、設定origin、推送）都需要重新檢查。結果不確定的步驟不會自動重複執行。",
  owner: "擁有者",
  visibility: "可見性",
  private: "私有",
  public: "公開",
  inspect: "檢查GitHub和Git",
  next: (stage, name, visibility) =>
    `下一步：${stage}。目標：${name}（${visibility}）。請輸入完全一致的名稱以確認。`,
  localGit: "本地Git：",
  clean: "沒有變更",
  changes: "有變更",
  stateUnknown: "狀態未知",
  head: (head) => `；HEAD ${head ?? "未知"}。`,
  confirm: "確認owner/repository",
  run: (stage) => `執行${stage}`,
  otherRemote: "此工作區有其他遠端儲存庫。只有沒有遠端儲存庫的工作區才能釋出。",
  remoteUnknown: "無法檢查Git的遠端儲存庫。請先重新整理資訊，再發布。",
});
