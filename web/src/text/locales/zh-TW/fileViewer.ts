import { locale } from "../../../i18n";
import { fileViewerText } from "../../fileViewer";

export default locale("zh-TW", fileViewerText, {
  readOnly: "唯讀",
  lines: (from, to) => `第${from}–${to}行`,
  line: (n) => `第${n}行`,
  loading: "正在開啟…",
  back: "回到編輯器",
  notReadable: "你沒有讀取這個檔案的權限。",
  missing: "找不到檔案。",
  tooLarge: "檔案太大，無法顯示。",
  unsupported: "這個檔案無法以文字或圖片顯示。",
  unavailable: "無法開啟檔案。請稍後再試。",
  folderNotReadable: "你沒有讀取這個資料夾的權限。",
  folderMissing: "找不到資料夾。",
  folderUnsupported: "這個項目無法以資料夾顯示。",
  folderUnavailable: "無法讀取資料夾。請稍後再試。",
  folderEmpty: "資料夾是空的。",
  folderIncomplete: "這個資料夾有部分項目未顯示。",
});
