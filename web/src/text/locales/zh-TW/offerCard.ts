import { locale } from "../../../i18n";
import { offerCardText } from "../../offerCard";

export default locale("zh-TW", offerCardText, {
  open: (title) => `在旁邊開啟：${title}`,
  close: (title) => `關閉：${title}`,
  openHint: "在旁邊開啟",
  closeHint: "關閉窗格",
  actions: (title) => `操作：${title}`,
  public: "公開",
  publicHint: (date) => `公開至${date}。點選後將僅你可見。`,
  privateHint: (length) =>
    `僅你可見。點選後將公開${length}：任何收到連結的人都可以開啟。`,
  unknownHint: "目前不清楚狀態。稍後會再次檢查。",
  until: (date) => `至${date}`,
  untilHint: (date) => `公開至${date}。點選可變更。`,
  duration: "公開時長",
  durationHead: (date) => `目前公開至${date}。新的時長從現在開始計算。`,
  openTab: "在新分頁中開啟",
  download: "下載",
  downloadZip: "下載（.zip）",
  downloadAll: "全部下載（.zip）",
  onlyYou: "僅你可見",
  publicUntil: (date) => `公開至${date}`,
  view: "檢視",
  folder: (name) => `資料夾${name}/`,
  failed: "未能開啟此專案。它可能已被移除，或者連線已斷開。",
  removed: "已移除。此檔案無法再下載。",
  unavailable: "目前無法獲取檔案詳情。請重新載入頁面。",
});
