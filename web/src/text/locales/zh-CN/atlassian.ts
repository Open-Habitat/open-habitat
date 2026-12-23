import { locale } from "../../../i18n";
import { atlassianText } from "../../atlassian";

export default locale("zh-CN", atlassianText, {
  approval: "需要管理员批准？",
  help: "复制请求并交给你的管理员。Habitat不会发送任何内容。",
  request:
    "我想通过Open Habitat的智能体，使用自己的Atlassian账号访问Jira和Confluence。请检查Connectors → Atlassian MCP server设置、Read/Search权限和（如有需要）Write权限、Rovo使用权限，以及我的项目和页面权限。登录使用原生本地回环重定向地址http://127.0.0.1:<分配的端口>/callback/…。请先检查支持的域名是否已允许此地址；如有需要，Atlassian文档中给出的规则是http://127.0.0.1:*/**。此规则也会允许其他原生本地回环客户端，而不仅限于Habitat。如果设有IP允许列表，则必须允许Habitat服务器的出站IP地址。使用前，请与我一起核对所请求的权限和实际授予的权限。",
  copy: "复制请求",
  reauthorize:
    "请求新授权之前，会先移除之前的登录。如果你未完成登录，此连接将保持未登录状态。",
  refused: "Atlassian登录被拒绝。可能是你拒绝了授权，也可能是策略阻止了登录。",
});
