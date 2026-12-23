import { locale } from "../../../i18n";
import { trelloText } from "../../trello";

export default locale("zh-CN", trelloText, {
  approval: "需要管理员批准？",
  help: "复制请求并交给你的管理员。Habitat不会发送任何内容。",
  request:
    "我想通过Open Habitat的智能体，使用自己的Atlassian账号和Trello自己的MCP服务器（https://mcp.trello.com/v1）来使用Trello。请检查Connectors → Atlassian MCP server中的设置：是否允许Trello，是否授予Read权限以及必要时的Write权限，还有我对Workspace和看板的权限。登录使用原生回环重定向地址http://127.0.0.1:<分配的端口>/callback/…。请先检查受支持的域名是否已允许该地址；如有需要，Atlassian文档中给出的规则是http://127.0.0.1:*/**。该规则也会允许其他原生回环客户端，而不仅限于Habitat。如果设有IP允许列表，则必须允许Habitat服务器的出站IP地址。当我选择只读时，Habitat只会请求读取权限，但无法阻止授予更大的权限：如果智能体只应读取，请在这些设置中将Trello限制为只读。使用前，让我们一起核对所请求的权限和实际授予的权限。",
  copy: "复制请求",
  workspaces:
    "登录Trello时，你需要选择一个Workspace。如需访问其他Workspace，请另外添加一个Trello连接。",
  reauthorize:
    "请求新的授权之前，会先移除此连接先前的登录信息。你的其他Trello连接会保留。如果未完成登录，此连接将保持未登录状态。",
  refused: "Trello登录被拒绝。可能是你拒绝了请求，也可能是策略阻止了登录。",
});
