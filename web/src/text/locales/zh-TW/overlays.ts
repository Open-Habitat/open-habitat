import { locale } from "../../../i18n";
import { overlaysText } from "../../overlays";

export default locale("zh-TW", overlaysText, {
  close: "關閉",
  cancel: "取消",
  menuEnd: (label) => `${label}：結尾`,
  slow: "等待伺服器確認的時間較長…",
  uncertain: "回應在傳送途中遺失。正在檢查變更是否已儲存。",
  nameNotSaved: "無法儲存名稱。請再試一次，或按Esc鍵。",
  nameEscape: "按Esc鍵會保留原本的名稱。",
});
