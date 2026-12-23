import { locale } from "../../../i18n";
import { gitlabText } from "../../gitlab";

export default locale("zh-TW", gitlabText, {
  api: {
    ok: "權杖有效",
    token_rejected: "GitLab拒絕了這個權杖",
    token_expired: "權杖已過期",
    insufficient_scope: "權杖缺少read_api",
    account_mismatch: "權杖屬於另一個帳號",
    unreachable: "無法連線到GitLab伺服器。",
    tls_untrusted: "無法驗證伺服器的TLS憑證",
    redirect_refused: "伺服器重新導向到另一個位址",
    forbidden_destination: "無法連線到這個位址",
    not_gitlab: "這個位址沒有GitLab回應",
  },
  push: {
    yes: "複製、拉取和推送都使用這個權杖。你的代理也可以使用它。",
    no: "複製和拉取使用這個權杖。無法推送：權杖缺少write_repository。",
    unknown:
      "複製和拉取使用這個權杖。GitLab沒有說明這個權杖能否推送，第一次推送時才會知道。",
  },
  pushDone: {
    yes: "可以推送",
    no: "無法推送：權杖缺少write_repository",
    unknown: "未知：第一次推送時才會知道",
  },
  glabLogin: "glab登入",
  check: "檢查",
  replace: "更換權杖…",
  disconnectOpen: "中斷連線…",
  ambiguous:
    "glab的設定中，這台伺服器有兩筆項目。在你移除其中一筆之前，兩筆都不會使用。",
  keyring:
    "glab把這台伺服器的權杖存放在作業系統的金鑰圈，而Habitat不會讀取金鑰圈。你仍然可以透過glab使用。",
  oauth:
    "這筆glab登入是透過瀏覽器（OAuth）完成的，因此Habitat不會使用它。你仍然可以透過glab使用。",
  insecure:
    "glab設定為略過這台伺服器的TLS憑證檢查，或是使用代理伺服器，因此Habitat不會使用這筆登入。",
  unsupported: "Habitat無法使用這筆glab登入。你仍然可以透過glab使用。",
  repos: "Git程式碼儲存庫",
  lapsed:
    "GitLab不再接受這個權杖，更換之前無法拉取和推送。本機的工作可以繼續。",
  gitForeign:
    "你的Git設定已為此伺服器指定另一個憑證輔助程式，因此Habitat不會在Git中使用這個權杖。",
  gitNotYet: "Git還沒有使用這個權杖。Git設定修正之前無法複製。",
  repair: "修正Git設定",
  broken: "無法使用",
  pushWorks: "可以推送",
  readOnly: "唯讀",
  pushUnknown: "不確定能否推送",
  accessToken: "存取權杖",
  reading: "正在從GitLab讀取…",
  rejected: "GitLab不再接受這個權杖。",
  noDetails: "目前無法取得權杖的詳細資訊。",
  noScopes: "GitLab沒有提供這個權杖的權限或有效期限。",
  fine: "細部權限權杖",
  noRights: "沒有權限",
  expiredOn: (date) => `已於${date}過期`,
  validUntil: (date) => `有效期限至${date}`,
  noExpiry: "沒有到期日",
  renewBefore: (date) =>
    `請在${date}之前到GitLab建立新權杖，並在這裡更換，複製的儲存庫才不會停止運作。`,
  apiNote:
    "這個權杖具有api權限範圍：你的代理還可以透過glab，以你的名義變更GitLab中的merge request、issue和設定。",
  expired: "已過期",
  expiresIn: (days) => `${days}天後到期`,
  valid: "有效",
  addressHint:
    "請輸入GitLab的HTTPS網址，例如https://gitlab.com或https://gitlab.example.com。",
  taken: (server, user) =>
    `伺服器${server}已經連接帳號${user}。glab在每台伺服器只能保留一個帳號：請先更換它的權杖，或中斷連線。`,
  tokenMissing: "請輸入存取權杖。",
  replaced: "已更換權杖",
  connected: "已連接帳號",
  replaceTitle: "更換GitLab存取權杖",
  connectTitle: "連接GitLab",
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。頁面會重新讀取目前狀態，請先確認再重試。",
  close: "關閉",
  token: "權杖",
  validUntilCap: (date) => `有效期限至${date}`,
  noExpiryCap: "沒有到期日",
  noValidity: "GitLab沒有提供有效期限",
  cannotPush:
    "你可以複製和擷取變更，但代理無法推送。如果要推送，請建立具有read_api和write_repository的權杖並更換。",
  apiDone:
    "這個權杖具有api權限範圍。它可以使用，但也讓你的代理能變更你在GitLab中有權變更的一切。只要複製和推送的話，權限較小的權杖就足夠了。",
  projectsListed: "GitLab的專案現在會列在「新增工作區」頁面。",
  savedNotGit:
    "權杖已儲存，但Git還沒有使用它，因此Git設定修正之前無法複製專案。",
  newWorkspace: "新增工作區…",
  done: "完成",
  createToken: "在GitLab建立權杖",
  addressFirst: "請先輸入網址，連結才能開啟該GitLab的權杖頁面。",
  replaceFor: (user, server) => (
    <>
      請輸入帳號{user}在伺服器{server}
      上的新權杖。如果GitLab不接受新權杖，舊權杖仍然有效。
    </>
  ),
  address: "GitLab伺服器網址",
  personalToken: "個人存取權杖",
  hideToken: "隱藏權杖",
  showToken: "顯示權杖",
  hide: "隱藏",
  show: "顯示",
  whereToken: (open) => `要去哪裡取得權杖？${open ? "−" : "+"}`,
  inGitLab: "在GitLab中：Edit profile → Access tokens",
  prefilled: (code) => (
    <>
      連結開啟的頁面已經預先填好：名稱為Open Habitat，權限範圍為
      {code("read_api")}和{code("write_repository")}
      。請選擇到期日（GitLab通常最多允許一年），然後建立權杖。
    </>
  ),
  scopesExplained: (code) => (
    <>
      {code("read_api")}用來顯示你的專案，{code("write_repository")}
      允許複製和推送。{code("api")}
      也可以使用，但代理就能變更你在GitLab中有權變更的一切。
    </>
  ),
  groupTokens: "群組權杖、專案權杖和細部權限權杖也填在同一個欄位。",
  agentNote: "你的代理也可以使用你連接的GitLab帳號。",
  connect: "連接",
  cancel: "取消",
  checking: "正在檢查…",
  replaceToken: "更換權杖",
  connectAccount: "連接帳號",
  disconnectTitle: "中斷連線GitLab帳號",
  disconnectEffect:
    "權杖會從你在此伺服器上的glab設定中移除。已複製（clone）的工作區會保留，但拉取和推送時不再使用這個權杖。權杖在GitLab中不會撤銷：如果不再需要，請到GitLab的Access tokens頁面撤銷。已經取得權杖的代理仍可繼續使用，直到你撤銷為止。",
  disconnect: "中斷連線",
  e_forbidden: "無法連線到這個位址。請輸入GitLab伺服器本身的網址。",
  e_unreachable:
    "伺服器沒有回應。請檢查網址。如果GitLab在公司內部網路，此伺服器的管理員必須允許連線到那裡。",
  e_tls:
    "無法驗證伺服器的TLS憑證，而Habitat不會略過這項檢查。如果GitLab使用公司自己的憑證授權單位，此伺服器的管理員可以將它加入信任清單。",
  e_redirect: "伺服器重新導向到另一個位址。請輸入GitLab最終的網址。",
  e_notGitlab:
    "這個位址沒有GitLab回應。請輸入你在瀏覽器中開啟GitLab的網址，例如https://gitlab.example.com。",
  e_token: "權杖無效。請將在GitLab建立的權杖原封不動貼上。",
  e_rejected: "GitLab拒絕了這個權杖。它可能已經撤銷，或是沒有完整複製。",
  e_expired: "權杖已過期。請在GitLab建立新權杖，並貼到這裡。",
  e_scope:
    "權杖缺少read_api權限範圍，因此Habitat看不到你的專案。請建立具有read_api和write_repository的權杖。",
  e_account: "權杖所屬的GitLab帳號與此連線的帳號不同。",
  e_exists:
    "此伺服器已經連接一個帳號，或是同一個權杖已在使用中。glab在每台伺服器只能保留一個帳號：請先更換它的權杖，或中斷連線。",
  e_insecure:
    "你的glab設定中，這台伺服器有Habitat不採用的設定（例如略過TLS憑證檢查，或使用代理伺服器）。請從glab的設定中移除，然後再試一次。",
  e_ambiguous:
    "glab的設定中，這台伺服器有兩筆項目。請移除其中一筆，然後再試一次。",
  e_busyGlab: "glab正在變更設定。請稍後再試。",
  e_write: "無法儲存glab的設定。沒有任何變更。",
  e_changed: "連線已變更。頁面會重新整理。",
  e_unavailable: "此伺服器無法使用GitLab。",
  e_refused: "請求未獲接受。沒有任何變更。",
  e_cloning: "正在透過此連線複製儲存庫。請停止複製或等它完成，然後再試一次。",
  e_foreign:
    "你的Git設定已為此伺服器指定另一個憑證輔助程式。Habitat不會覆寫它。",
  e_busy: "另一項變更正在進行中。請稍後再試。",
  e_glabOnly: "無法從這裡變更這筆glab登入。",
  e_checkUnread: "沒有收到GitLab連線檢查的結果。",
  e_noReply: "沒有收到回應。頁面會重新整理，請先檢查狀態再重試。",
  e_noDisconnectReply:
    "沒有收到中斷連線的結果。頁面會重新整理，請先檢查狀態再重試。",
  disconnected: (host) =>
    `已中斷連線GitLab ${host}。已複製（clone）的工作區會保留；如有需要，也請到GitLab撤銷權杖。`,
});
