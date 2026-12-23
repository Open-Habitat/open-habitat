import { locale } from "../../../i18n";
import { fileViewerText } from "../../fileViewer";

export default locale("zh-CN", fileViewerText, {
  readOnly: "只读",
  lines: (from, to) => `第${from}–${to}行`,
  line: (n) => `第${n}行`,
  loading: "正在打开…",
  back: "返回编辑器",
  notReadable: "你没有读取此文件的权限。",
  missing: "找不到此文件。",
  tooLarge: "文件太大，无法显示。",
  unsupported: "此文件无法以文本或图片形式显示。",
  unavailable: "未能打开文件。请稍后重试。",
  folderNotReadable: "你没有读取此文件夹的权限。",
  folderMissing: "找不到此文件夹。",
  folderUnsupported: "此项目无法作为文件夹显示。",
  folderUnavailable: "未能读取文件夹。请稍后重试。",
  folderEmpty: "文件夹是空的。",
  folderIncomplete: "此文件夹中的部分项目未显示。",
});
