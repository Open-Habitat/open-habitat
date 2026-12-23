import { locale } from "../../../i18n";
import { editorPathText } from "../../editorPath";

export default locale("zh-CN", editorPathText, {
  root: "文件",
  path: "路径",
  lastOpened: "最近通过Habitat打开的文件的路径",
  lastOpenedHint: (path) => `最近通过Habitat打开：${path}`,
  browse: (folder) => `浏览文件夹：${folder}`,
  up: "转到上级文件夹",
  loading: "正在打开文件夹…",
  failed: "无法读取文件夹。请检查文件夹是否存在，以及你是否有读取权限。",
  retry: "重试",
  truncated: "此列表无法显示全部内容。",
  unavailable: "无法打开此项目。",
  linkUnavailable: {
    outside_workspace: "目标位于工作区之外或另一个卷上。",
    broken_link: "找不到链接的目标。",
    symlink_loop: "链接形成循环或层数过多。",
    file_unavailable: "无法打开链接的目标。",
  },
  newFile: "在此文件夹中新建文件",
  filename: "文件名",
  create: "创建并打开",
  cancel: "取消",
  invalid: "请输入文件名，不要包含文件夹路径或首尾空格。",
  nameInUse: "此文件夹中已有同名项目。",
  cannotCreate: "未能创建文件。",
  unknown: "无法确认文件是否已创建。请先检查文件夹，再重试。",
});
