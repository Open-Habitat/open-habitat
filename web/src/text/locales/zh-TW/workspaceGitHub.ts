import { locale } from "../../../i18n";
import { workspaceGitHubText } from "../../workspaceGitHub";

export default locale("zh-TW", workspaceGitHubText, {
  reasons: {
    origin_conflict: "origin指向另一個儲存庫。發布前請檢查本機的Git。",
    remote_conflict:
      "這個GitHub儲存庫已在使用、可見度不正確，或無法確認是空的。",
    github_auth_unavailable: "本機的GitHub授權與這位使用者不符。",
    workspace_changed: "工作區在檢查之後又有變更。請重新整理工作區。",
  },
  unconfirmed: "無法確認GitHub或Git的狀態。",
  invalidObservation: "檢查結果無效。",
  catalogFailed: "無法讀取GitHub儲存庫。",
  importing: "正在匯入…",
  notFree: "無法確認目的地是否可用。請檢查工作區。",
  progress: (stage, percent, bytes) =>
    `匯入：${stage}${percent === undefined ? "" : ` ${percent}%`}${bytes === undefined ? "" : ` · ${bytes}位元組`}`,
  importUncertain: "無法確認匯入的結果。請先檢查本機的Git，再重試。",
  imported: "儲存庫已匯入為工作區。",
  observationFailed: "檢查失敗。沒有變更任何內容。",
  stageRunning: "正在執行步驟…",
  stageUncertain:
    "無法確認發布步驟是否完成。繼續之前，請檢查GitHub和本機的Git。",
  stageDone: {
    create: "已建立GitHub儲存庫。請重新檢查，確認下一步。",
    origin: "已設定origin。請重新檢查，確認下一步。",
    push: "已確認推送。請重新檢查，確認下一步。",
  },
  label: "GitHub工作區",
  importTitle: "匯入GitHub程式碼儲存庫",
  showRepos: "顯示儲存庫",
  searchRepos: "搜尋儲存庫",
  repo: "儲存庫",
  chooseRepo: "選擇儲存庫",
  import: "匯入為工作區",
  continueTitle: "繼續發布到GitHub",
  publishTitle: "發布到GitHub",
  continueText:
    "GitHub origin沒有已擷取的分支。執行推送步驟之前，請檢查擁有者、儲存庫和可見度。",
  publishText:
    "每個步驟（建立、設定origin、推送）都需要重新檢查。結果不確定的步驟不會自動重做。",
  owner: "擁有者",
  visibility: "可見度",
  private: "私人",
  public: "公開",
  inspect: "檢查GitHub和Git",
  next: (stage, name, visibility) =>
    `下一步：${stage}。目的地：${name}（${visibility}）。請輸入完全相同的名稱以確認。`,
  localGit: "本機Git：",
  clean: "沒有變更",
  changes: "有變更",
  stateUnknown: "狀態不明",
  head: (head) => `；HEAD ${head ?? "不明"}。`,
  confirm: "確認擁有者/儲存庫",
  run: (stage) => `執行${stage}`,
  otherRemote: "這個工作區有其他遠端。沒有遠端的工作區才能發布。",
  remoteUnknown: "無法檢查Git的遠端。發布前請重新整理資訊。",
});
