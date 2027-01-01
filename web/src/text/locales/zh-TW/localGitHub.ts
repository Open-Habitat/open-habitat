import { locale } from "../../../i18n";
import { localGitHubText } from "../../localGitHub";

export default locale("zh-TW", localGitHubText, {
  connect: "連接GitHub",
  disconnected: "未連接",
  connected: (login: string) => `已使用${login}連接`,
  lead: "伺服器上的gh會使用你的帳號登入GitHub，登入資訊會儲存在你的伺服器帳號，而不是Habitat。",
  risk: "在此帳號下執行的代理，可以讀取和寫入你的GitHub帳號有權存取的儲存庫，包括私人儲存庫和組織的儲存庫。",
  scopes:
    "GitHub會要求儲存庫、組織（唯讀）和gist的權限。這些權限無法只限定於單一儲存庫。",
  keeps: "你的Habitat登入不受影響。",
  proceed: "繼續",
  cancel: "取消",
  close: "關閉",
  retry: "重試",
  loading: "正在檢查GitHub連線…",
  preparing: "正在取得驗證碼…",
  noCode: "未能及時收到驗證碼。請重試或關閉此視窗。",
  waiting: "正在等待你在GitHub上核准…",
  checking: "正在確認是否已連線至GitHub…",
  cancelling: "正在取消連線…",
  instructions:
    "開啟GitHub，輸入驗證碼並核准GitHub CLI。如果你的組織使用SSO，也請在該頁面選擇組織的Authorize。",
  open: "開啟github.com/login/device",
  copy: "複製驗證碼",
  copied: "已複製驗證碼。",
  copyError: "無法複製驗證碼。請選取畫面上的驗證碼並手動複製。",
  error: "GitHub操作失敗。請再試一次。",
  disconnect: "中斷連線",
  disconnectTitle: "要中斷GitHub連線嗎？",
  disconnectDetail:
    "這會在此伺服器上登出GitHub。你在GitHub的授權和Habitat登入都會保留。",
  confirm: "確認並中斷連線",
  disconnecting: "請使用通行金鑰確認中斷連線。",
});
