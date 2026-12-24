import { locale } from "../../../i18n";
import { workspaceEditorText } from "../../workspaceEditor";

export default locale("zh-CN", workspaceEditorText, {
  waitingForYou: "等待你回应",
  phoneTitle: "窗口太窄，无法使用VS Code。",
  phoneBody: "如果VS Code中有更改，请先保存（Ctrl+S）。",
  phoneStay: "留在VS Code",
  phoneSwitch: "切换到手机编辑器",
  fileNotFound: (path) => `在工作区中找不到${path}。`,
  notYetReceived: "VS Code尚未接收此文件。请稍后重试。",
  sessionEnded: "你的登录会话已结束。请重新登录。",
  noOpenReply: "打开文件的请求没有得到响应。",
  vscodeFailed: "未能打开VS Code",
  vscodeFailedDetail: "编辑器没有启动，或登录会话未能传递给编辑器。",
  retry: "重试",
  loadingInterface: "正在加载编辑器界面",
  startingVSCode: "正在启动VS Code",
  firstOpenSlow:
    "首次打开可能需要半分钟。编辑器会一直运行，直到连续半小时无人使用。",
  loadingEditor: "正在加载编辑器",
  loadingViewer: "正在打开文件…",
  workspaceGone:
    "此工作区已不再选中或不可用。未保存的文字会保留，直到你将其关闭。",
  vscodeFrame: "VS Code：工作区编辑器",
  linkedWorkspace: (name) => `正在通过链接显示${name}的文件。`,
  closeEditor: "关闭编辑器",
  site_off:
    "管理员已关闭工作区的VS Code；已保存的文件和扩展会保留，你可以在编辑器设置中选择CodeMirror 6。",
  rules_unavailable:
    "无法检查VS Code的使用限制。你可以在编辑器设置中选择CodeMirror 6。",
  disconnectedTitle: "VS Code已断开连接",
  disconnectedBody: "如果仍能看到未保存的文本，请先复制，再重启VS Code。",
  restartDisconnected: "重新启动VS Code",
  editor: "编辑器",
  openEditor: "打开编辑器",
});
