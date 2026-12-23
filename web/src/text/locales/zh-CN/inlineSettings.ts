import { locale } from "../../../i18n";
import { inlineSettingsText } from "../../inlineSettings";

export default locale("zh-CN", inlineSettingsText, {
  unconfirmed: "无法确认更改。",
  saving: "正在保存…",
  saved: "已保存",
  failed: (reason) => `未保存：${reason}文本已保留；请按Enter重试。`,
  invalid: (reason) => `未保存：${reason}`,
  reauth: "请先使用GitHub登录进行确认。之后你会回到此对话框。",
  stateUnknown: "无法确认本地授权的状态。",
  disconnected: "已与此服务器断开连接。授权仍保留在你的GitHub账号中。",
  uncertain:
    "断开连接的结果不确定或仅部分完成。请重新检查情况，不要自动重复操作。",
  note: "Open Habitat的授权仍保留在你的GitHub账号中。你可以在GitHub的设置中移除。",
  grantSettings: "GitHub设置",
  verify: "使用GitHub确认",
  verified: "你刚刚使用GitHub登录。现在可以断开连接。",
  checking: "正在检查…",
  retry: "重新检查",
  check: "断开连接…",
  question: "断开GitHub连接？",
  effect:
    "服务器会移除你的GitHub授权。之后智能体无法推送，gh也无法使用。工作区和对话会保留，使用GitHub登录即可恢复连接。",
  cancel: "取消",
  confirm: "断开连接",
});
