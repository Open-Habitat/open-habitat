import { locale } from "../../../i18n";
import { terminalsText } from "../../terminals";

export default locale("zh-CN", terminalsText, {
  readFailed: "无法读取终端。",
  unverified: "无法验证终端详情。",
  shellEnded: "终端已结束。",
  shellLimit: "此工作区已有16个终端。请先结束一个，再打开新的终端。",
  terminalLimit: "打开的终端过多。请在其他标签页中关闭一个。",
  unavailable: "服务器无法打开终端：tmux缺失或未能启动。",
  workspaceMissing: "找不到工作区。",
  session: "登录会话已失效。请重新加载页面。",
  failed: "终端未能打开。",
});
