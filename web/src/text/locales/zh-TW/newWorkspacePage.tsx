import { locale } from "../../../i18n";
import { newWorkspacePageText } from "../../newWorkspacePage";

const failures = {
  start: "未能開始複製",
  retry: "重新嘗試失敗",
  cancel: "未能取消",
  dismiss: "未能關閉通知",
  remove: "未能移除",
};

export default locale("zh-TW", newWorkspacePageText, {
  partial: "未完成的目錄有一部分未能移除。請重試。",
  refusals: {
    busy: "另一個複製正在進行。請等待它完成。",
    conflict: "目標目錄已存在。請檢視工作區列表。",
    empty: "程式碼儲存庫是空的，因此還不能複製為工作區。",
    gitea: "Gitea連線目前不可用。請在「設定 › 程式碼託管服務」中檢查。",
    gitlab:
      "GitLab連線目前不可用：權杖可能已過期，或Git設定尚未完成。請在「設定 › 程式碼託管服務」中檢查。",
    rewritten:
      "你的Git設定（url.insteadOf）將此程式碼儲存庫的地址重定向到了別處，因此未開始複製。請移除針對該伺服器地址的重定向，然後重試。",
    auth: "GitHub憑證不可用。請在「設定 › 程式碼託管服務」中連線GitHub。",
    login: "請重新登入，然後重試。",
  },
  failed: (action) => `${failures[action]}。請先檢視上方的情況，再重試。`,
  giteaFailure: {
    token_rejected: "Gitea拒絕了權杖",
    insufficient_scope: "權杖缺少程式碼儲存庫的讀取權限",
    unreachable: "伺服器沒有回應",
    tls_untrusted: "無法驗證伺服器的證書",
    redirect_refused: "伺服器重定向到了另一個地址",
    forbidden_destination: "不能連線到此地址",
    not_gitea: "伺服器的回應不符合預期",
    native_unavailable: "無法讀取tea的設定",
    account_mismatch: "權杖現在屬於另一個Gitea帳號",
  },
  gitlabFailure: {
    token_rejected: "GitLab拒絕了權杖",
    token_expired: "權杖已過期，因此不顯示專案",
    insufficient_scope: "權杖缺少read_api權限",
    unreachable: "伺服器沒有回應",
    tls_untrusted: "無法驗證伺服器的證書",
    redirect_refused: "伺服器重定向到了另一個地址",
    forbidden_destination: "不能連線到此地址",
    not_gitlab: "伺服器的回應不符合預期",
    native_unavailable: "無法讀取glab的設定",
    account_mismatch: "權杖現在屬於另一個GitLab帳號",
  },
  incomplete: {
    limit: "程式碼儲存庫的數量超過了一次讀取的上限",
    interrupted: "讀取中斷",
    inconsistent: "列表在讀取過程中發生了變化",
  },
  lookupAuth: "GitHub連線恢復正常之前，無法查詢或複製程式碼儲存庫。",
  asWorkspace: "工作區",
  cannotStart: "目前無法開始複製。",
  localGitHubFailure: "GitHub操作未完成。",
  oneAtATime: (name) => `正在複製${name}。一次只能進行一個複製。`,
  gitlabExpired:
    "GitLab權杖已過期。請先在「程式碼託管服務」中更換，再進行複製。",
  checkConnection: "檢查連線",
  codeHosts: "程式碼託管服務",
  giteaFailed: "目前無法獲取Gitea程式碼儲存庫。其他程式碼儲存庫仍會顯示。",
  giteaSourceFailed: (host, user, why) =>
    `未能獲取Gitea ${host}（${user}）的程式碼儲存庫：${why ?? "原因未知"}。`,
  giteaIncomplete: (host, user, why) =>
    `Gitea ${host}（${user}）的列表不完整：${why ?? "未能讀取全部程式碼儲存庫"}。`,
  gitlabFailed: "目前無法獲取GitLab專案。其他程式碼儲存庫仍會顯示。",
  gitlabSourceFailed: (host, why) =>
    `GitLab ${host}：${why ?? "未能獲取專案"}。請檢查連線：`,
  gitlabElsewhere: (host, count, origin) =>
    `GitLab ${host}：有${count}個專案未列出，因為伺服器給出的專案地址是${origin ?? "另一個地址"}，而Habitat不會向那裡傳送權杖。需要由GitLab管理員修正external_url。`,
  gitlabIncomplete: (host, why) =>
    `GitLab ${host}的列表不完整：${why ?? "未能讀取全部專案"}。`,
  title: "新增工作區",
  intro: (sources, src) => (
    <>
      {sources === "all"
        ? "從GitHub、Gitea或GitLab複製程式碼儲存庫"
        : sources === "gitlab"
          ? "從GitHub或GitLab複製程式碼儲存庫"
          : sources === "gitea"
            ? "從GitHub或Gitea複製程式碼儲存庫"
            : "複製GitHub程式碼儲存庫"}
      ，或在你家目錄的{src}資料夾中建立空目錄。
    </>
  ),
  clones: "複製",
  clonesFailed: "目前無法獲取複製狀態。顯示的內容可能已過時。",
  source: "工作區來源",
  cloneRepo: "複製程式碼儲存庫",
  cloneGitHub: "從GitHub複製",
  newDirectory: "新增目錄",
  details: "程式碼儲存庫詳情",
  gitlabLoading: "正在從GitLab獲取專案…",
  gitlabMissing: "在此GitLab連線的專案中找不到該專案。",
  giteaLoading: "正在從Gitea獲取程式碼儲存庫…",
  giteaMissing: "在此Gitea連線的程式碼儲存庫中找不到該程式碼儲存庫。",
  searching: (name) => `正在查詢${name}…`,
  notFound: (name) => `程式碼儲存庫${name}不存在，或你無權存取。`,
  needsGitHub: (fix) => `複製需要GitHub連線。請使用通知中的「${fix}」。`,
  unreachable: "無法連線到GitHub。請稍後重試。",
  invalidName: "請檢查名稱：只能使用小寫字母、數字和. _ -",
  workspacesUnknown: "無法檢查工作區。請重新整理檢視。",
  createUncertain: "無法確認是否已建立。請先檢視工作區列表，再重試。",
  name: "名稱",
  namePlaceholder: "my-project",
  nameSlot: "名稱",
  createHint: (path) => <>將建立{path}並初始化為Git程式碼儲存庫。</>,
  creating: "正在建立…",
  create: "建立工作區",
});
