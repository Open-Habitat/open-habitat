import { locale } from "../../../i18n";
import { giteaText } from "../../gitea";

export default locale("zh-TW", giteaText, {
  api: {
    ok: "權杖有效",
    token_rejected: "Gitea拒絕了這個權杖",
    insufficient_scope: "權杖缺少讀取權限",
    account_mismatch: "權杖屬於另一個帳號",
    unreachable: "無法連線到Gitea伺服器。",
    tls_untrusted: "無法驗證伺服器的TLS憑證",
    redirect_refused: "伺服器重新導向到另一個位址",
    forbidden_destination: "無法連線到這個位址",
    not_gitea: "這個位址沒有Gitea回應",
  },
  readOnly:
    "唯讀：權杖缺少儲存庫的寫入權限（write:repository），因此無法推送。請換成具有這項權限的權杖。",
  teaLogin: "tea登入",
  check: "檢查",
  replace: "更換權杖…",
  disconnectOpen: "中斷連接…",
  ambiguous:
    "tea的設定中，這個帳號有兩筆登入。請用tea移除其中一筆，在那之前兩筆都不會使用。",
  noToken:
    "這筆tea登入沒有使用存取權杖，因此Habitat不會使用它。你仍然可以透過tea使用。",
  repos: "Git程式碼儲存庫",
  gitPush: "複製、擷取和推送都使用這個權杖。你的代理也可以使用它。",
  gitFetch: "複製和擷取使用這個權杖。你的代理也可以使用它。",
  gitForeign:
    "你的Git設定已為此伺服器指定另一個憑證輔助程式，因此Habitat不會在Git中使用這個權杖。",
  gitNotYet: "Git還沒有使用這個權杖。Git設定修正之前無法複製。",
  repair: "修正Git設定",
  pushUnknown:
    "無法確認能否推送：這個帳號沒有可以推送的儲存庫，或是Gitea沒有回應。",
  addressHint: "請輸入伺服器的HTTPS網址，例如https://git.example.org。",
  tokenMissing: "請輸入存取權杖。",
  replaced: "已更換權杖",
  connected: "已連接帳號",
  replaceTitle: "更換Gitea存取權杖",
  connectTitle: "連接Gitea",
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。頁面會重新讀取目前狀態，請先確認再重試。",
  close: "關閉",
  readOnlyClone: "這個權杖也可以用來複製和擷取。",
  canChoose: "現在可以選擇Gitea儲存庫來建立新的工作區。",
  pushWorks: "在Git中可以用同一個權杖推送。",
  savedNotGit:
    "權杖已儲存，但Git還沒有使用它，因此Git設定修正之前無法複製儲存庫。",
  done: "完成",
  replaceFor: (user, server) => (
    <>
      請輸入帳號{user}在伺服器{server}
      上的新權杖。如果Gitea不接受新權杖，舊權杖仍然有效。
    </>
  ),
  address: "Gitea伺服器網址",
  token: "個人存取權杖",
  tokenPlaceholder: "貼上在Gitea建立的權杖",
  hideToken: "隱藏權杖",
  showToken: "顯示權杖",
  hide: "隱藏",
  show: "顯示",
  whereToken: (open) => `要去哪裡取得權杖？${open ? "−" : "+"}`,
  inGitea: "在Gitea中：設定 → 應用程式",
  scopes: (code) => (
    <>
      建立新的存取權杖，並授予使用者資料的讀取權限和儲存庫的寫入權限（
      {code("read:user")}、{code("write:repository")}
      ）。有了寫入權限，你和你的代理就能用Git推送；Gitea的受保護分支和你帳號的權限仍會照常限制推送。如果只有讀取權限（
      {code("read:repository")}），可以複製和擷取，但無法推送。
    </>
  ),
  copyHere: "將權杖複製到這裡。實際的權限選項依Gitea版本而異。",
  agentNote: "你的代理也可以使用你連接的Gitea帳號。",
  connect: "連接",
  cancel: "取消",
  checking: "正在檢查…",
  replaceToken: "更換權杖",
  connectAccount: "連接帳號",
  disconnectTitle: "中斷連接Gitea帳號",
  disconnectEffect:
    "權杖會從你在此伺服器上的tea設定中移除。已複製（clone）的工作區會保留，但擷取更新時不再使用這個權杖。權杖在Gitea中不會撤銷：如果不再需要，請到Gitea的設定中移除。已經取得權杖的代理仍可繼續使用，直到你在Gitea中移除為止。",
  disconnect: "中斷連接",
});
