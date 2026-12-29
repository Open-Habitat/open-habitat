import { locale } from "../../../i18n";
import { workspaceSubscriptionsText } from "../../workspaceSubscriptions";

export default locale("zh-CN", workspaceSubscriptionsText, {
  title: "订阅",
  personal: "个人登录",
  name: "订阅名称",
  add: "添加 ChatGPT 登录",
  connect: "重新连接",
  openDevice: "打开 ChatGPT 并输入代码",
  waiting: "正在等待登录…",
  cancel: "取消",
  empty: "没有工作区",
  change: (workspace: string) => `为 ${workspace} 选择登录`,
  choose: "选择工作区的登录",
  chooseHint: "选择登录后即可开始对话。",
  usage: "用量：未知",
  busy: "更改登录前，请先停止此工作区的对话和其他任务。",
  changed: "工作区的登录已更改。请确认当前选择后重试。",
  mismatch: "你登录了另一个 ChatGPT 账号。原有登录未更改。",
  duplicate: "此 ChatGPT 账号已在使用中。",
  blocked: "请在设置中检查此工作区的登录。",
  readOnly: "此对话属于之前的登录。你可以阅读它，也可以开始新对话。",
  unavailable: "无法确认工作区的登录。未发送任何内容。",
  restricted: "使用单独登录时无法执行此操作。",
  transfer: "这两个对话使用不同的登录。文本未转移。",
  expired: "代码已过期。请重新开始登录。",
  reconnectRequired: "需要重新登录",
});
