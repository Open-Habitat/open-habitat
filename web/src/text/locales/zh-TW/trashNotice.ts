import { locale } from "../../../i18n";
import { trashNoticeText } from "../../trashNotice";

export default locale("zh-TW", trashNoticeText, {
  kept: {
    changed_after_check: "檢查後內容發生了變化，因此仍留在垃圾桶中",
    process_inside: "有處理程序正在使用，因此仍留在垃圾桶中",
    fetch_failed: "無法獲取遠端儲存庫的內容。工作區仍留在垃圾桶中。",
  },
  deleted: "已永久刪除",
  cloneBack: (remote) => `你可以通過複製${remote}找回。`,
  partial: "部分內容仍留在垃圾桶中；請在垃圾桶中再次刪除",
  replaced: (entry) => `移入垃圾桶的是另一個目錄（${entry}）；請從垃圾桶中恢復`,
  replacedUnrecorded: (entry) =>
    `移入垃圾桶的是另一個目錄（${entry}），且由於儲存空間已滿，無法從此處恢復`,
  stillInside: (process) => `${process}仍在其目錄中`,
  unrecorded:
    "儲存空間已滿，垃圾桶無法記錄此次移動，因此無法從此處恢復。從垃圾桶中刪除後，空間才會釋放。",
  trashed: "已移入垃圾桶",
  notDeleted: "未完全刪除：",
});
