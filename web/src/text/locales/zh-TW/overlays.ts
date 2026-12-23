import { locale } from "../../../i18n";
import { overlaysText } from "../../overlays";

export default locale("zh-TW", overlaysText, {
  close: "關閉",
  cancel: "取消",
  menuEnd: (label) => `${label}：末尾部分`,
  slow: "正在等待伺服器確認，耗時較長…",
  uncertain: "回覆在傳輸途中丟失。正在檢查變更是否已儲存。",
  nameNotSaved: "無法儲存名稱。請重試或按Esc。",
  nameEscape: "按Esc保留原來的名稱。",
});
