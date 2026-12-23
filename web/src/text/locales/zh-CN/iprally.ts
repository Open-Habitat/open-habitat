import { locale } from "../../../i18n";
import { iprallyText } from "../../iprally";

export default locale("zh-CN", iprallyText, {
  scope:
    "智能体可以检索专利，并读取你在IPRally中保存的内容。它们无法更改IPRally中的任何内容。",
  signIn: "登录IPRally",
  approve: "在新标签页中登录并批准请求。",
  expected: "最后一个页面可能无法加载，这是正常现象。",
  paste: "从浏览器地址栏复制最后一个页面的完整地址，并粘贴到这里。",
  correctAddress: "请从浏览器地址栏粘贴最后一个页面的完整地址。",
  expired: "此IPRally登录已失效。",
  trouble: "登录遇到问题？",
  cancelled: "我取消了登录",
  reopen: "重新打开IPRally并批准请求。",
  retryHelp: "选择“重试”，登录IPRally，然后批准请求。",
  retry: "重试",
  access: "我需要访问权限",
  accessHelp:
    "你需要IPRally的Professional或Lite许可证，以及公司授予的访问权限。",
  company: "公司登录无法使用",
  companyHelp:
    "如果你的公司使用单点登录，请让IPRally管理员检查公司的登录设置。",
  show: "显示请求",
  copied: "请求已复制。",
  help: "复制请求并交给你公司的IPRally管理员。Habitat不会发送任何内容。",
  request:
    "我想通过Open Habitat的智能体，使用自己的IPRally账号和IPRally的MCP服务器（https://mcp.iprally.com/mcp）来使用IPRally。请检查我的账号是否具有Professional或Lite许可证以及MCP访问权限（IPRally Settings › Company › Users & Roles › Permissions）。登录使用原生回环重定向地址http://127.0.0.1:<分配的端口>/callback/…，应用以Pi客户端的身份，通过Client ID Metadata Document（https://pi.dev/oauth/…/client.json）表明身份。如果公司使用单点登录，请一并确认我们的域名已在IPRally中设置。",
  copy: "复制请求",
  reauthorize:
    "续期时会先使用已保存的登录信息。如果IPRally不再接受，你需要在IPRally的页面上重新登录。",
  refused: "未能完成IPRally登录。",
});
