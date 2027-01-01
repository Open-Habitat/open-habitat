import { locale } from "../../../i18n";
import { zoomText } from "../../zoom";

export default locale("zh-CN", zoomText, {
  ownAccount: "你的 Zoom 账户",
  experiment: "实验功能",
  revoke: "Habitat 也会尝试在 Zoom 中撤销访问权限。已有会议仍保留在 Zoom 中。",
  revokeFailed:
    "已从 Habitat 移除连接，但 Zoom 未确认撤销。请在 Zoom 中移除该应用的访问权限。",
  setup:
    "创建一个由用户授权的私有 Zoom General App。启用 Public Client OAuth，为公开客户端注册重定向网址，并选择下方的权限范围。这里只粘贴公开客户端 ID。",
  siteOff:
    "Zoom 会从用户设置中消失，智能体将无法使用它。这不会删除会议或撤销 Zoom 中的访问权限。",
  invalidID: "请检查公开客户端 ID。",
  replace: "如果 ID 有变，每位用户都需要重新登录 Zoom。",
});
