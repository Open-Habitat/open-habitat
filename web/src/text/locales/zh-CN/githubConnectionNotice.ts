import { locale } from "../../../i18n";
import { githubConnectionNoticeText } from "../../githubConnectionNotice";

export default locale("zh-CN", githubConnectionNoticeText, {
  reconnected: (login) =>
    `GitHub已连接${login ? `，账号为${login}` : ""}。请让智能体重试。`,
  returned: "GitHub连接已恢复。",
  verifying: "GitHub拒绝了一次你的授权。Habitat会重新检查。",
  retrying: (attempt, attempts) =>
    `GitHub没有响应。Habitat正在重新检查连接（${attempt}/${attempts}）。`,
  placeTitle: "无法使用GitHub连接",
  placeText:
    "服务器刚才使用你的凭据访问GitHub时没有收到响应。它会自动重新检查连接；请稍后重试。",
});
