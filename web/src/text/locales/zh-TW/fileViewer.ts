import { locale } from "../../../i18n";
import { fileViewerText } from "../../fileViewer";

export default locale("zh-TW", fileViewerText, {
  readOnly: "唯讀",
  lines: (from, to) => `第${from}–${to}行`,
  line: (n) => `第${n}行`,
  loading: "正在開啟…",
  back: "返回編輯器",
  notReadable: "你沒有讀取此檔案的權限。",
  missing: "找不到此檔案。",
  tooLarge: "檔案太大，無法顯示。",
  unsupported: "此檔案無法以文本或圖片形式顯示。",
  unavailable: "未能開啟檔案。請稍後重試。",
  folderNotReadable: "你沒有讀取此資料夾的權限。",
  folderMissing: "找不到此資料夾。",
  folderUnsupported: "此專案無法作為資料夾顯示。",
  folderUnavailable: "未能讀取資料夾。請稍後重試。",
  folderEmpty: "資料夾是空的。",
  folderIncomplete: "此資料夾中的部分專案未顯示。",
});
