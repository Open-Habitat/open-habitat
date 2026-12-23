import { locale } from "../../../i18n";
import { browserShellText } from "../../browserShell";

export default locale("zh-CN", browserShellText, {
  taskfleetWindowClosed: "Taskfleet窗口已关闭。",
  shellEnded: "终端已结束。其tmux会话已关闭。",
  lostBeforeOpen:
    "连接在终端打开之前断开。终端仍可能已经打开；请重新打开面板进行确认。",
  ended: "终端已结束。",
  detachedNamed: (name) =>
    `已与${name}分离。该窗口仍在Taskfleet中继续运行；可从tmux菜单重新接入。`,
  stopped: (name) => `已停止${name}。`,
  stopUncertain: "无法确认终端是否已停止。将重新读取终端列表。",
  listFailed: "无法读取终端列表。请重试。",
  opening: "正在打开终端…",
  connecting: "正在连接终端…",
  detachedElsewhere: "终端已在别处被分离。它仍在tmux中继续运行。",
  rejoin: "重新接入",
  noClipboard: "浏览器不允许访问剪贴板。请按Ctrl+V或长按进行粘贴。",
  copyRefused: "浏览器不允许复制。",
  terminalLabel: (name, readOnly) => `终端${name}${readOnly ? "（只读）" : ""}`,
  stopQuestion: (name) => `要停止${name}吗？`,
  program: "一个程序",
  running: (command) => (
    <>其中正在运行{command}。停止会结束它，并关闭该终端的tmux会话。</>
  ),
  hideInstead: "如果只是不想看到终端，请隐藏面板：终端会继续运行。",
  dismissNotice: "关闭通知",
  cancel: "取消",
  stop: "停止终端",
});
