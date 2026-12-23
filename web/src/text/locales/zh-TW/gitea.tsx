import { locale } from "../../../i18n";
import { giteaText } from "../../gitea";

export default locale("zh-TW", giteaText, {
  api: {
    ok: "權杖可用",
    token_rejected: "Gitea拒絕了此權杖",
    insufficient_scope: "權杖缺少讀取權限",
    account_mismatch: "權杖屬於另一個帳號",
    unreachable: "無法連線到Gitea伺服器。",
    tls_untrusted: "無法驗證伺服器的證書",
    redirect_refused: "伺服器重定向到了另一個地址",
    forbidden_destination: "不能連線到此地址",
    not_gitea: "此地址沒有Gitea回應",
  },
  readOnly:
    "唯讀：權杖缺少程式碼儲存庫的寫入權限（write:repository），因此無法推送。請換用具有此權限的權杖。",
  teaLogin: "tea登入",
  check: "檢查",
  replace: "更換權杖…",
  disconnectOpen: "斷開連線…",
  ambiguous:
    "tea的設定中有兩個此帳號的登入項。請用tea刪除其中一個，在此之前兩個都不會使用。",
  noToken:
    "此tea登入不使用存取權杖，因此Habitat不會使用它。你仍然可以通過tea使用。",
  repos: "Git程式碼儲存庫",
  gitPush: "複製、獲取和推送都使用此權杖。你的代理也可以使用它。",
  gitFetch: "複製和獲取使用此權杖。你的代理也可以使用它。",
  gitForeign:
    "你的Git設定為此伺服器配置了另一個憑證助理，因此Habitat不會在Git中使用此權杖。",
  gitNotYet: "Git尚未使用此權杖。Git設定恢復正常之前無法複製。",
  repair: "修復Git設定",
  pushUnknown:
    "無法檢查推送是否可用：此帳號沒有可以推送的程式碼儲存庫，或者Gitea沒有回應。",
  addressHint: "請輸入伺服器的HTTPS地址，例如https://git.example.org。",
  tokenMissing: "請輸入存取權杖。",
  replaced: "已更換權杖",
  connected: "已連線帳號",
  replaceTitle: "更換Gitea存取權杖",
  connectTitle: "連線Gitea",
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。頁面會重新讀取目前情況；請先檢視，再決定是否重試。",
  close: "關閉",
  readOnlyClone: "使用此權杖也可以複製和獲取。",
  canChoose: "現在可以選擇Gitea程式碼儲存庫作為新工作區。",
  pushWorks: "在Git中也可以用同一權杖推送。",
  savedNotGit:
    "權杖已儲存，但Git尚未使用它，因此Git設定恢復正常之前無法複製程式碼儲存庫。",
  done: "完成",
  replaceFor: (user, server) => (
    <>
      請輸入帳號{user}在伺服器{server}
      上的新權杖。如果Gitea不接受新權杖，舊權杖會繼續有效。
    </>
  ),
  address: "Gitea伺服器地址",
  token: "個人存取權杖",
  tokenPlaceholder: "貼上在Gitea中建立的權杖",
  hideToken: "隱藏權杖",
  showToken: "顯示權杖",
  hide: "隱藏",
  show: "顯示",
  whereToken: (open) => `從哪裡獲取權杖？${open ? "−" : "+"}`,
  inGitea: "在Gitea中：設定 → 應用",
  scopes: (code) => (
    <>
      建立新的存取權杖，並授予使用者資料的讀取權限和程式碼儲存庫的寫入權限（
      {code("read:user")}、{code("write:repository")}
      ）。有了寫入權限，你和你的代理就可以用Git推送；Gitea中的受保護分支和你的帳號權限仍會像以前一樣加以限制。如果只有讀取權限（
      {code("read:repository")}），可以複製和獲取，但不能推送。
    </>
  ),
  copyHere: "將權杖複製到這裡。具體的權限選項取決於Gitea的版本。",
  agentNote: "你的代理也可以使用你連線的Gitea帳號。",
  connect: "連線",
  cancel: "取消",
  checking: "正在檢查…",
  replaceToken: "更換權杖",
  connectAccount: "連線帳號",
  disconnectTitle: "斷開Gitea帳號",
  disconnectEffect:
    "權杖會從此伺服器上你的tea設定中移除。已複製的工作區會保留，但獲取更新時不再使用此權杖。權杖不會在Gitea中撤銷：如果不再需要，請在Gitea的設定中刪除它。已經取得此權杖的代理可以繼續使用它，直到你在Gitea中將其刪除。",
  disconnect: "斷開連線",
});
