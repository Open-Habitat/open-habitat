import { locale } from "../../../i18n";
import { gitlabText } from "../../gitlab";

export default locale("zh-TW", gitlabText, {
  api: {
    ok: "權杖可用",
    token_rejected: "GitLab拒絕了此權杖",
    token_expired: "權杖已過期",
    insufficient_scope: "權杖缺少read_api",
    account_mismatch: "權杖屬於另一個帳號",
    unreachable: "無法連線到GitLab伺服器。",
    tls_untrusted: "無法驗證伺服器的證書",
    redirect_refused: "伺服器重定向到了另一個地址",
    forbidden_destination: "不能連線到此地址",
    not_gitlab: "此地址沒有GitLab回應",
  },
  push: {
    yes: "複製、拉取和推送都使用此權杖。你的代理也可以使用它。",
    no: "複製和拉取使用此權杖。無法推送：權杖缺少write_repository。",
    unknown:
      "複製和拉取使用此權杖。GitLab未說明此權杖是否可以推送；首次推送時才能確定。",
  },
  pushDone: {
    yes: "可用",
    no: "不可用：權杖缺少write_repository",
    unknown: "未知：首次推送時才能確定",
  },
  glabLogin: "glab登入",
  check: "檢查",
  replace: "更換權杖…",
  disconnectOpen: "斷開連線…",
  ambiguous:
    "glab的設定中有兩個此伺服器的條目。在你移除其中一個之前，兩個都不會使用。",
  keyring:
    "glab將此伺服器的權杖儲存在作業系統的金鑰環中，而Habitat不會讀取金鑰環。你仍然可以通過glab使用它。",
  oauth:
    "此glab登入是通過瀏覽器（OAuth）完成的，因此Habitat不會使用它。你仍然可以通過glab使用它。",
  insecure:
    "glab被設定為跳過此伺服器的證書檢查或使用代理，因此Habitat不會使用此登入。",
  unsupported: "Habitat無法使用此glab登入。你仍然可以通過glab使用它。",
  repos: "Git程式碼儲存庫",
  lapsed:
    "GitLab不再接受此權杖，因此在你更換權杖之前無法拉取和推送。本地工作可以繼續。",
  gitForeign:
    "你的Git設定為此伺服器配置了另一個憑證助理，因此Habitat不會在Git中使用此權杖。",
  gitNotYet: "Git尚未使用此權杖。Git設定恢復正常之前無法複製。",
  repair: "修復Git設定",
  broken: "不可用",
  pushWorks: "可以推送",
  readOnly: "唯讀",
  pushUnknown: "能否推送未知",
  accessToken: "存取權杖",
  reading: "正在從GitLab讀取…",
  rejected: "GitLab不再接受此權杖。",
  noDetails: "目前未能獲取權杖的詳細資訊。",
  noScopes: "GitLab未提供此權杖的權限或有效期。",
  fine: "細粒度權杖",
  noRights: "沒有權限",
  expiredOn: (date) => `已於${date}過期`,
  validUntil: (date) => `有效期至${date}`,
  noExpiry: "沒有到期日期",
  renewBefore: (date) =>
    `請在${date}之前在GitLab中建立新權杖，並在此處更換，以免複製的程式碼儲存庫無法繼續同步。`,
  apiNote:
    "此權杖具有api權限：你的代理還可以通過glab，以你的名義變更GitLab中的合併請求、議題和設定。",
  expired: "已過期",
  expiresIn: (days) => `${days}天后過期`,
  valid: "有效",
  addressHint:
    "請輸入GitLab的HTTPS地址，例如https://gitlab.com或https://gitlab.example.com。",
  taken: (server, user) =>
    `伺服器${server}上已連線帳號${user}。glab在每個伺服器上只保留一個帳號：請先更換其權杖或斷開連線。`,
  tokenMissing: "請輸入存取權杖。",
  replaced: "已更換權杖",
  connected: "已連線帳號",
  replaceTitle: "更換GitLab存取權杖",
  connectTitle: "連線GitLab",
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。頁面會重新讀取目前情況；請先檢視，再決定是否重試。",
  close: "關閉",
  token: "權杖",
  validUntilCap: (date) => `有效期至${date}`,
  noExpiryCap: "沒有到期日期",
  noValidity: "GitLab未提供有效期",
  cannotPush:
    "你可以複製和獲取變更，但代理無法推送。如果需要推送，請建立具有read_api和write_repository權限的權杖，並更換現有權杖。",
  apiDone:
    "此權杖具有api權限。它可以使用，但會允許你的代理變更GitLab中你有權變更的一切內容。權限範圍更小的權杖已足以進行複製和推送。",
  projectsListed: "GitLab的專案現在會顯示在「新增工作區」頁面的列表中。",
  savedNotGit:
    "權杖已儲存，但Git尚未使用它，因此Git設定恢復正常之前無法複製專案。",
  newWorkspace: "新增工作區…",
  done: "完成",
  createToken: "在GitLab中建立權杖",
  addressFirst: "請先輸入地址，之後該連結會開啟對應GitLab的權杖頁面。",
  replaceFor: (user, server) => (
    <>
      請輸入帳號{user}在伺服器{server}
      上的新權杖。如果GitLab不接受新權杖，舊權杖會繼續有效。
    </>
  ),
  address: "GitLab伺服器地址",
  personalToken: "個人存取權杖",
  hideToken: "隱藏權杖",
  showToken: "顯示權杖",
  hide: "隱藏",
  show: "顯示",
  whereToken: (open) => `從哪裡獲取權杖？${open ? "−" : "+"}`,
  inGitLab: "在GitLab中：Edit profile → Access tokens",
  prefilled: (code) => (
    <>
      該連結會開啟已預先填寫的頁面：名稱為Open Habitat，權限為
      {code("read_api")}和{code("write_repository")}
      。請選擇到期日期（GitLab通常最多允許一年），然後建立權杖。
    </>
  ),
  scopesExplained: (code) => (
    <>
      {code("read_api")}用於顯示你的專案，{code("write_repository")}
      允許複製和推送。{code("api")}
      也可以使用，但代理會因此能夠變更GitLab中你有權變更的一切內容。
    </>
  ),
  groupTokens: "群組權杖、專案權杖和細粒度權杖也填寫在同一個輸入框中。",
  agentNote: "你的代理也可以使用你連線的GitLab帳號。",
  connect: "連線",
  cancel: "取消",
  checking: "正在檢查…",
  replaceToken: "更換權杖",
  connectAccount: "連線帳號",
  disconnectTitle: "斷開GitLab帳號",
  disconnectEffect:
    "權杖會從此伺服器上你的glab設定中移除。已複製的工作區會保留，但拉取和推送時不再使用此權杖。權杖不會在GitLab中撤銷：如果不再需要，請在GitLab的Access tokens頁面撤銷它。已經取得此權杖的代理可以繼續使用它，直到你將其撤銷。",
  disconnect: "斷開連線",
  e_forbidden: "不能連線到此地址。請輸入GitLab伺服器自己的地址。",
  e_unreachable:
    "伺服器沒有回應。請檢查地址。如果GitLab位於公司內網，此伺服器的管理員需要允許與其連線。",
  e_tls:
    "無法驗證伺服器的證書，而Habitat不會跳過檢查。如果GitLab使用公司自己的證書頒發機構，此伺服器的管理員可以將其新增到受信任列表中。",
  e_redirect: "伺服器重定向到了另一個地址。請輸入GitLab的最終地址。",
  e_notGitlab:
    "此地址沒有GitLab回應。請輸入你在瀏覽器中開啟GitLab時使用的地址，例如https://gitlab.example.com。",
  e_token: "權杖無效。請原樣貼上在GitLab中建立的權杖。",
  e_rejected: "GitLab拒絕了此權杖。它可能已被撤銷，或未完整複製。",
  e_expired: "權杖已過期。請在GitLab中建立新權杖，並貼上到此處。",
  e_scope:
    "權杖缺少read_api權限，因此Habitat無法檢視你的專案。請建立具有read_api和write_repository權限的權杖。",
  e_account: "權杖所屬的GitLab帳號與此連線的帳號不同。",
  e_exists:
    "此伺服器上已連線了一個帳號，或同一權杖已在使用。glab在每個伺服器上只保留一個帳號：請先更換其權杖或斷開連線。",
  e_insecure:
    "你的glab設定中包含針對此伺服器、但Habitat不使用的設定（例如跳過證書檢查或使用代理）。請從glab的設定中移除它們，然後重試。",
  e_ambiguous: "glab的設定中有兩個此伺服器的條目。請移除其中一個，然後重試。",
  e_busyGlab: "glab正在變更其設定。請稍後重試。",
  e_write: "無法儲存glab的設定。沒有變更任何內容。",
  e_changed: "連線已變更。頁面將重新整理。",
  e_unavailable: "GitLab在此伺服器上不可用。",
  e_refused: "請求未被接受。沒有變更任何內容。",
  e_cloning: "正在使用此連線進行複製。請停止複製或等待其完成，然後重試。",
  e_foreign: "你的Git設定已為此伺服器配置了另一個憑證助理。Habitat不會覆蓋它。",
  e_busy: "另一項變更正在進行。請稍後重試。",
  e_glabOnly: "無法從此處變更這個glab登入。",
  e_checkUnread: "未收到GitLab連線檢查的結果。",
  e_noReply: "沒有收到回應。頁面將重新整理；請先檢查狀態，再決定是否重試。",
  e_noDisconnectReply:
    "沒有收到斷開連線的結果。頁面將重新整理；請先檢查狀態，再決定是否重試。",
  disconnected: (host) =>
    `已斷開GitLab ${host}的連線。已複製的工作區會保留；如有需要，請同時在GitLab中撤銷權杖。`,
});
