import { locale } from "../../../i18n";
import { trashNoticeText } from "../../trashNotice";

export default locale("zh-CN", trashNoticeText, {
  kept: {
    changed_after_check: "检查后内容发生了变化，因此仍留在回收站中",
    process_inside: "有进程正在使用，因此仍留在回收站中",
    fetch_failed: "无法获取远程仓库的内容。工作区仍留在回收站中。",
  },
  deleted: "已永久删除",
  cloneBack: (remote) => `你可以通过克隆${remote}找回。`,
  partial: "部分内容仍留在回收站中；请在回收站中再次删除",
  replaced: (entry) => `移入回收站的是另一个目录（${entry}）；请从回收站中恢复`,
  replacedUnrecorded: (entry) =>
    `移入回收站的是另一个目录（${entry}），且由于存储空间已满，无法从此处恢复`,
  stillInside: (process) => `${process}仍在其目录中`,
  unrecorded:
    "存储空间已满，回收站无法记录此次移动，因此无法从此处恢复。从回收站中删除后，空间才会释放。",
  trashed: "已移入回收站",
  notDeleted: "未完全删除：",
});
