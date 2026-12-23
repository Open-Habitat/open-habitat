import { locale } from "../../../i18n";
import { newWorkspacePageText } from "../../newWorkspacePage";

const failures = {
  start: "無法開始複製",
  retry: "重試失敗",
  cancel: "取消失敗",
  dismiss: "關閉通知失敗",
  remove: "移除失敗",
};

export default locale("zh-TW", newWorkspacePageText, {
  partial: "未完成的目錄有一部分未能移除。請再試一次。",
  refusals: {
    busy: "正在複製另一個儲存庫。請等待完成。",
    conflict: "目的地目錄已存在。請查看工作區清單。",
    empty: "儲存庫是空的，因此還無法複製為工作區。",
    gitea: "目前無法使用Gitea連線。請到「設定 › 程式碼託管服務」檢查。",
    gitlab:
      "目前無法使用GitLab連線：權杖可能已過期，或Git設定尚未完成。請到「設定 › 程式碼託管服務」檢查。",
    rewritten:
      "你的Git設定（url.insteadOf）將這個儲存庫的位址重新導向到其他地方，因此沒有開始複製。請移除該伺服器位址的重新導向，再試一次。",
    auth: "無法使用GitHub憑證。請到「設定 › 程式碼託管服務」連接GitHub。",
    login: "請重新登入，然後再試一次。",
  },
  failed: (action) => `${failures[action]}。請先查看上方的狀況，再重試。`,
  giteaFailure: {
    token_rejected: "Gitea拒絕了權杖",
    insufficient_scope: "權杖缺少儲存庫的讀取權限",
    unreachable: "伺服器沒有回應",
    tls_untrusted: "無法驗證伺服器的TLS憑證",
    redirect_refused: "伺服器重新導向到其他位址",
    forbidden_destination: "無法連線到這個位址",
    not_gitea: "伺服器的回應不如預期",
    native_unavailable: "無法讀取tea的設定",
    account_mismatch: "權杖現在屬於另一個Gitea帳號",
  },
  gitlabFailure: {
    token_rejected: "GitLab拒絕了權杖",
    token_expired: "權杖已過期，因此不顯示專案",
    insufficient_scope: "權杖缺少read_api",
    unreachable: "伺服器沒有回應",
    tls_untrusted: "無法驗證伺服器的TLS憑證",
    redirect_refused: "伺服器重新導向到其他位址",
    forbidden_destination: "無法連線到這個位址",
    not_gitlab: "伺服器的回應不如預期",
    native_unavailable: "無法讀取glab的設定",
    account_mismatch: "權杖現在屬於另一個GitLab帳號",
  },
  incomplete: {
    limit: "儲存庫數量超過一次可讀取的上限",
    interrupted: "讀取已中斷",
    inconsistent: "清單在讀取期間有變動",
  },
  lookupAuth: "GitHub連線恢復正常前，無法查詢或複製儲存庫。",
  asWorkspace: "工作區",
  cannotStart: "目前無法開始複製。",
  localGitHubFailure: "GitHub操作未完成。",
  oneAtATime: (name) => `正在複製${name}。一次只能複製一個。`,
  gitlabExpired: "GitLab權杖已過期。請先到「程式碼託管服務」更換，再複製。",
  checkConnection: "檢查連線",
  codeHosts: "程式碼託管服務",
  giteaFailed: "目前無法取得Gitea的儲存庫。其他儲存庫仍會顯示。",
  giteaSourceFailed: (host, user, why) =>
    `無法取得Gitea ${host}（${user}）的儲存庫：${why ?? "原因不明"}。`,
  giteaIncomplete: (host, user, why) =>
    `Gitea ${host}（${user}）的清單不完整：${why ?? "未能讀取所有儲存庫"}。`,
  gitlabFailed: "目前無法取得GitLab專案。其他儲存庫仍會顯示。",
  gitlabSourceFailed: (host, why) =>
    `GitLab ${host}：${why ?? "無法取得專案"}。請檢查連線：`,
  gitlabElsewhere: (host, count, origin) =>
    `GitLab ${host}：有${count}個專案未列出，因為伺服器提供的專案位址是${origin ?? "另一個位址"}，而Habitat不會將權杖傳送到那裡。需要由GitLab管理員修正external_url。`,
  gitlabIncomplete: (host, why) =>
    `GitLab ${host}的清單不完整：${why ?? "未能讀取所有專案"}。`,
  title: "新增工作區",
  intro: (sources, src) => (
    <>
      {sources === "all"
        ? "從GitHub、Gitea或GitLab複製儲存庫"
        : sources === "gitlab"
          ? "從GitHub或GitLab複製儲存庫"
          : sources === "gitea"
            ? "從GitHub或Gitea複製儲存庫"
            : "複製GitHub儲存庫"}
      ，或在家目錄的{src}資料夾中建立空白目錄。
    </>
  ),
  clones: "複製作業",
  clonesFailed: "目前無法取得複製作業的狀態。顯示的內容可能不是最新的。",
  source: "工作區來源",
  cloneRepo: "複製儲存庫",
  cloneGitHub: "從GitHub複製",
  newDirectory: "新目錄",
  details: "儲存庫詳細資訊",
  gitlabLoading: "正在從GitLab取得專案…",
  gitlabMissing: "在這個GitLab連線的專案中找不到該專案。",
  giteaLoading: "正在從Gitea取得儲存庫…",
  giteaMissing: "在這個Gitea連線的儲存庫中找不到該儲存庫。",
  searching: (name) => `正在尋找${name}…`,
  notFound: (name) => `儲存庫${name}不存在，或你沒有存取權。`,
  needsGitHub: (fix) => `複製需要GitHub連線。請使用通知中的「${fix}」。`,
  unreachable: "無法連線到GitHub。請稍後再試。",
  invalidName: "請檢查名稱：只能使用小寫字母、數字和. _ -",
  workspacesUnknown: "無法檢查工作區。請重新整理畫面。",
  createUncertain: "無法確認是否已建立。請先查看工作區清單，再重試。",
  name: "名稱",
  namePlaceholder: "my-project",
  nameSlot: "名稱",
  createHint: (path) => <>會建立{path}，並初始化為Git儲存庫。</>,
  creating: "正在建立…",
  create: "建立工作區",
});
