import { locale } from "../../../i18n";
import { namingText } from "../../naming";

export default locale("zh-CN", namingText, {
  writerElsewhere: "另一个Pi正在写入此对话，例如在终端中。请等它结束后再重试。",
  notNow:
    "对话当时正在启动或停止，或其状态在此期间发生了变化。没有更改任何内容。请稍候再重试。",
  nameRefused: (reason) => `名称未更改。${reason}`,
  nativeNameFailed: "无法保存名称。请重试。",
  differentSavedName: "已保存的名称与你输入的不同。",
  waitingForName: "正在等待名称确认",
  checkingName: "正在检查名称是否已保存",
  nameWarning: (name) => `名称“${name}”未得到确认`,
  nameRejected: "保存名称",
  savedName: (name) => `已保存的名称：${name}`,
  retryName: "重试",
  editName: "编辑名称",
  keepCurrentName: "显示当前名称",
  undoName: "撤销重命名",
  undoToName: (name) => `恢复名称“${name}”`,
});
