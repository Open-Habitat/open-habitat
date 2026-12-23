import { locale } from "../../../i18n";
import { localGitHubText } from "../../localGitHub";

export default locale("zh-TW", localGitHubText, {
  connect: "連線GitHub",
  disconnected: "未連線",
  connected: (login: string) => `已連線為${login}`,
  lead: "伺服器上的gh會使用你的帳號登入GitHub，並將登入資訊儲存在你的伺服器帳號中，而不是儲存在Habitat中。",
  risk: "在此帳號下執行的代理可以讀取和寫入你的GitHub帳號有權存取的程式碼儲存庫，包括私有程式碼儲存庫和組織的程式碼儲存庫。",
  scopes:
    "GitHub會請求程式碼儲存庫權限、組織資訊的唯讀權限和gist權限。這些權限無法限制為僅適用於一個程式碼儲存庫。",
  keeps: "你的Habitat登入不會改變。",
  proceed: "繼續",
  cancel: "取消",
  close: "關閉",
  retry: "重試",
  loading: "正在檢查GitHub連線…",
  preparing: "正在獲取程式碼…",
  waiting: "正在等待你在GitHub上核准…",
  instructions:
    "開啟GitHub，輸入程式碼，並核准GitHub CLI。如果你的組織使用SSO，還需在該頁面上為組織選擇Authorize選項。",
  open: "開啟github.com/login/device",
  copy: "複製程式碼",
  copied: "程式碼已複製。",
  error: "GitHub操作失敗。請重試。",
  disconnect: "斷開連線",
  disconnectTitle: "斷開GitHub連線？",
  disconnectDetail:
    "這會在此伺服器上退出GitHub登入。你在GitHub中的授權和你的Habitat登入都會保留。",
  confirm: "確認並斷開連線",
  disconnecting: "請使用通行金鑰確認斷開連線。",
});
