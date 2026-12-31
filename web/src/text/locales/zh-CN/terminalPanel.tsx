import {
  terminalCopyKey,
  terminalPasteKey,
} from "../../../components/terminalKeyboard";
import { terminalShortcutHint } from "../../../components/terminalShortcut";
import { locale } from "../../../i18n";
import { terminalPanelText } from "../../terminalPanel";

export default locale("zh-CN", terminalPanelText, {
  keys: { left: "左", up: "上", down: "下", right: "右" },
  toggle: (n) => (n ? `终端（${n}）` : "终端"),
  toggleTitle: `终端（${terminalShortcutHint}）`,
  running: (command) => `正在运行：${command ?? "某个程序"}`,
  taskfleetTip: (session) => `Taskfleet ${session} · 只读`,
  atPrompt: "等待输入命令",
  panel: "终端面板",
  height: "面板高度",
  back: "返回对话",
  conversation: "对话",
  tabs: (workspace) => `终端：${workspace}`,
  readOnly: "只读",
  detach: (name) => `分离${name}`,
  end: (name) => `结束${name}`,
  detachTitle: "分离：Taskfleet窗口会继续运行",
  endTitle: "结束终端",
  newIn: (workspace) => `在${workspace}中新建终端`,
  new: "新建终端",
  windows: "Taskfleet的tmux窗口",
  attach: (n) => `连接到Taskfleet窗口（${n}）`,
  windowsHeading: "Taskfleet的窗口（只读）",
  runs: (command) => ` · 正在运行${command}`,
  restore: "恢复大小",
  maximize: "最大化",
  hide: "隐藏面板（终端会继续运行）",
  empty: (workspace) => <>工作区{workspace}还没有终端。</>,
  emptySub: (volatile) =>
    `终端是在工作区文件夹中运行的普通bash。关闭浏览器后，它会继续在服务器上运行${volatile ? "，但服务器重启时会结束。" : "。"}`,
  open: "打开终端",
  offline: "连接恢复前为只读",
  copy: "复制",
  urlOffer: "来自终端的地址",
  urlQuestion: (host) => `打开${host}？`,
  urlWhy: "终端中的程序请求在浏览器中打开此地址。",
  urlOpen: "在新标签页中打开",
  urlDismiss: "忽略",
  toConversation: "发送到对话",
  paste: "多行粘贴",
  pasteQuestion: (n) => `粘贴${n}行？`,
  pasteWhy: "终端会将这些内容视为键盘输入，Shell可能会立即运行它们。",
  pasteMore: (n) => `…以及另外${n}行`,
  cancel: "取消",
  pasteConfirm: "粘贴",
  keyRow: "终端按键",
  pasteClipboard: "从剪贴板粘贴",
  hint: (volatile) => (
    <>
      <kbd>{terminalShortcutHint}</kbd>
      将焦点移到标签页，再按一次返回 · <kbd>Tab</kbd>和<kbd>Esc</kbd>
      由终端处理 · 按住<kbd>Shift</kbd>并拖动可选择文本 ·{" "}
      <kbd>{terminalCopyKey}</kbd>复制，<kbd>{terminalPasteKey}</kbd>粘贴
      {volatile ? " · 服务器重启时，终端会结束" : ""}
    </>
  ),
});
