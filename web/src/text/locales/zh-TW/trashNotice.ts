import { locale } from "../../../i18n";
import { trashNoticeText } from "../../trashNotice";

export default locale("zh-TW", trashNoticeText, {
  kept: {
    changed_after_check: "檢查之後又有變更，因此留在垃圾桶中",
    process_inside: "有處理程序正在使用，因此留在垃圾桶中",
    fetch_failed: "無法擷取遠端。工作區留在垃圾桶中。",
  },
  deleted: "已永久刪除",
  cloneBack: (remote) => `你可以複製（clone）${remote}來取回。`,
  partial: "部分內容留在垃圾桶中；請到垃圾桶再刪除一次",
  replaced: (entry) => `移到垃圾桶的是另一個目錄（${entry}）；請從垃圾桶還原`,
  replacedUnrecorded: (entry) =>
    `移到垃圾桶的是另一個目錄（${entry}），而且因為儲存空間已滿，無法從這裡還原`,
  stillInside: (process) => `${process}仍在其目錄中`,
  unrecorded:
    "儲存空間已滿，垃圾桶無法記錄這次移動，因此無法從這裡還原。從垃圾桶中刪除後，空間才會釋出。",
  trashed: "已移到垃圾桶",
  notDeleted: "沒有完全刪除：",
});
