import { locale } from "../../../i18n";
import { trelloText } from "../../trello";

export default locale("zh-TW", trelloText, {
  approval: "需要管理員核准？",
  help: "複製請求並交給你的管理員。Habitat不會傳送任何內容。",
  request:
    "我想通過Open Habitat的代理，使用自己的Atlassian帳號和Trello自己的MCP伺服器（https://mcp.trello.com/v1）來使用Trello。請檢查Connectors → Atlassian MCP server中的設定：是否允許Trello，是否授予Read權限以及必要時的Write權限，還有我對Workspace和看板的權限。登入使用原生迴環重定向地址http://127.0.0.1:<分配的埠>/callback/…。請先檢查受支援的域名是否已允許該地址；如有需要，Atlassian文件中給出的規則是http://127.0.0.1:*/**。該規則也會允許其他原生迴環客戶端，而不僅限於Habitat。如果設有IP允許列表，則必須允許Habitat伺服器的出站IP地址。當我選擇唯讀時，Habitat只會請求讀取權限，但無法阻止授予更大的權限：如果代理只應讀取，請在這些設定中將Trello限制為唯讀。使用前，讓我們一起核對所請求的權限和實際授予的權限。",
  copy: "複製請求",
  workspaces:
    "登入Trello時，你需要選擇一個Workspace。如需存取其他Workspace，請另外新增一個Trello連線。",
  reauthorize:
    "請求新的授權之前，會先移除此連線先前的登入資訊。你的其他Trello連線會保留。如果未完成登入，此連線將保持未登入狀態。",
  refused: "Trello登入被拒絕。可能是你拒絕了請求，也可能是策略阻止了登入。",
});
