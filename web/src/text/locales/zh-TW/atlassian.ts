import { locale } from "../../../i18n";
import { atlassianText } from "../../atlassian";

export default locale("zh-TW", atlassianText, {
  approval: "需要管理員核准？",
  help: "複製請求並交給你的管理員。Habitat不會傳送任何內容。",
  request:
    "我想通過Open Habitat的代理，使用自己的Atlassian帳號存取Jira和Confluence。請檢查Connectors → Atlassian MCP server設定、Read/Search權限和（如有需要）Write權限、Rovo使用權限，以及我的專案和頁面權限。登入使用原生本地迴環重定向地址http://127.0.0.1:<分配的埠>/callback/…。請先檢查支援的域名是否已允許此地址；如有需要，Atlassian文件中給出的規則是http://127.0.0.1:*/**。此規則也會允許其他原生本地迴環客戶端，而不僅限於Habitat。如果設有IP允許列表，則必須允許Habitat伺服器的出站IP地址。使用前，請與我一起核對所請求的權限和實際授予的權限。",
  copy: "複製請求",
  reauthorize:
    "請求新授權之前，會先移除之前的登入。如果你未完成登入，此連線將保持未登入狀態。",
  refused: "Atlassian登入被拒絕。可能是你拒絕了授權，也可能是策略阻止了登入。",
});
