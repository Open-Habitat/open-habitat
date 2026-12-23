import { locale } from "../../../i18n";
import { iprallyText } from "../../iprally";

export default locale("zh-TW", iprallyText, {
  scope:
    "代理可以搜尋專利，並讀取你在IPRally儲存的內容。它們無法變更IPRally中的任何內容。",
  signIn: "登入IPRally",
  approve: "在新分頁登入，並核准請求。",
  expected: "最後一頁可能無法載入，這是正常的。",
  paste: "從瀏覽器的網址列複製最後一頁的完整網址，然後貼到這裡。",
  correctAddress: "請貼上瀏覽器網址列中最後一頁的完整網址。",
  expired: "這次IPRally登入已過期。",
  trouble: "遇到問題嗎？",
  cancelled: "我取消了登入",
  reopen: "再次開啟IPRally並核准請求。",
  retryHelp: "選擇「重試」，登入IPRally，然後核准請求。",
  retry: "重試",
  access: "我需要存取權",
  accessHelp: "你需要IPRally的Professional或Lite授權，以及公司授予的存取權。",
  company: "無法使用公司登入",
  companyHelp:
    "如果你的公司使用單一登入，請要求IPRally管理員檢查公司的登入設定。",
  show: "顯示申請內容",
  copied: "已複製申請內容。",
  help: "複製這份申請內容，交給公司的IPRally管理員。Habitat不會送出任何內容。",
  request:
    "我想用自己的IPRally帳號，透過Open Habitat的代理和IPRally的MCP伺服器（https://mcp.iprally.com/mcp）使用IPRally。請協助確認我的帳號具有Professional或Lite授權，以及MCP存取權（IPRally Settings › Company › Users & Roles › Permissions）。登入時會使用原生的本機回送（loopback）重新導向網址http://127.0.0.1:<分配的連接埠>/callback/…，應用程式則透過Client ID Metadata Document（https://pi.dev/oauth/…/client.json）表明自己是Pi用戶端。如果公司使用單一登入，請一併確認IPRally已經設定我們的網域。",
  copy: "複製申請內容",
  reauthorize:
    "續期時會先使用已儲存的登入。如果IPRally不再接受，你需要到IPRally的頁面重新登入。",
  refused: "無法完成IPRally登入。",
});
