import { locale } from "../../../i18n";
import { iprallyText } from "../../iprally";

export default locale("zh-TW", iprallyText, {
  scope:
    "代理可以檢索專利，並讀取你在IPRally中儲存的內容。它們無法變更IPRally中的任何內容。",
  signIn: "登入IPRally",
  approve: "在新分頁中登入並核准請求。",
  expected: "最後一個頁面可能無法載入，這是正常現象。",
  paste: "從瀏覽器位址列複製最後一個頁面的完整地址，並貼上到這裡。",
  correctAddress: "請從瀏覽器位址列貼上最後一個頁面的完整地址。",
  expired: "此IPRally登入已失效。",
  trouble: "登入遇到問題？",
  cancelled: "我取消了登入",
  reopen: "重新開啟IPRally並核准請求。",
  retryHelp: "選擇「重試」，登入IPRally，然後核准請求。",
  retry: "重試",
  access: "我需要存取權限",
  accessHelp:
    "你需要IPRally的Professional或Lite許可證，以及公司授予的存取權限。",
  company: "公司登入無法使用",
  companyHelp:
    "如果你的公司使用單點登入，請讓IPRally管理員檢查公司的登入設定。",
  show: "顯示請求",
  copied: "請求已複製。",
  help: "複製請求並交給你公司的IPRally管理員。Habitat不會傳送任何內容。",
  request:
    "我想通過Open Habitat的代理，使用自己的IPRally帳號和IPRally的MCP伺服器（https://mcp.iprally.com/mcp）來使用IPRally。請檢查我的帳號是否具有Professional或Lite許可證以及MCP存取權限（IPRally Settings › Company › Users & Roles › Permissions）。登入使用原生迴環重定向地址http://127.0.0.1:<分配的埠>/callback/…，應用以Pi客戶端的身分，通過Client ID Metadata Document（https://pi.dev/oauth/…/client.json）表明身分。如果公司使用單點登入，請一併確認我們的域名已在IPRally中設定。",
  copy: "複製請求",
  reauthorize:
    "續期時會先使用已儲存的登入資訊。如果IPRally不再接受，你需要在IPRally的頁面上重新登入。",
  refused: "未能完成IPRally登入。",
});
