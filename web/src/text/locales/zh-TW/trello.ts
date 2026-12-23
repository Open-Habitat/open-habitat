import { locale } from "../../../i18n";
import { trelloText } from "../../trello";

export default locale("zh-TW", trelloText, {
  approval: "需要管理員核准嗎？",
  help: "複製這份申請內容，交給你的管理員。Habitat不會送出任何內容。",
  request:
    "我想用自己的Atlassian帳號，透過Open Habitat的代理和Trello自己的MCP伺服器（https://mcp.trello.com/v1）使用Trello。請協助檢查Connectors → Atlassian MCP server設定：是否允許Trello、Read權限以及必要時的Write權限，還有我的Workspace和看板權限。登入時會使用原生的本機回送（loopback）重新導向網址http://127.0.0.1:<分配的連接埠>/callback/…。請先確認支援的網域是否已經允許這個網址；如有需要，Atlassian文件記載的規則是http://127.0.0.1:*/**。這條規則也會允許其他原生的本機回送用戶端，不只Habitat。如果設有IP允許清單，必須允許Habitat伺服器的對外IP位址。我選擇唯讀時，Habitat只會要求讀取權限，但無法防止授予更大的權限：如果代理只應該讀取，請在這些設定中將Trello限制為讀取。開始使用前，讓我們一起確認申請的權限和實際授予的權限。",
  copy: "複製申請內容",
  workspaces:
    "登入Trello時要選擇一個Workspace。若要使用另一個Workspace，請另外新增一個Trello連線。",
  reauthorize:
    "申請新的授權之前，會先移除此連線先前的登入。你的其他Trello連線會保留。如果沒有完成登入，此連線會維持未登入狀態。",
  refused:
    "Trello登入遭到拒絕。可能是你選擇了拒絕，也可能是組織政策封鎖了登入。",
});
