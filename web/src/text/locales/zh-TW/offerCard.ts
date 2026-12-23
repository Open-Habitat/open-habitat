import { locale } from "../../../i18n";
import { offerCardText } from "../../offerCard";

export default locale("zh-TW", offerCardText, {
  open: (title) => `在旁邊開啟：${title}`,
  close: (title) => `關閉：${title}`,
  openHint: "在旁邊開啟",
  closeHint: "關閉窗格",
  actions: (title) => `操作：${title}`,
  public: "公開",
  publicHint: (date) => `公開至${date}。按一下就只有你看得到。`,
  privateHint: (length) =>
    `只有你看得到。按一下就會公開${length}：任何收到連結的人都能開啟。`,
  unknownHint: "目前無法得知狀態。系統會再次檢查。",
  until: (date) => `到${date}`,
  untilHint: (date) => `公開至${date}。按一下即可變更。`,
  duration: "公開期限",
  durationHead: (date) => `目前公開至${date}。新的期限從現在開始計算。`,
  openTab: "在新分頁中開啟",
  download: "下載",
  downloadZip: "下載（.zip）",
  downloadAll: "全部下載（.zip）",
  onlyYou: "只有你看得到",
  publicUntil: (date) => `公開至${date}`,
  view: "檢視畫面",
  folder: (name) => `資料夾${name}/`,
  failed: "無法開啟這個項目。它可能已被移除，或連線已中斷。",
  removed: "已移除。這個檔案無法再下載。",
  unavailable: "目前無法取得檔案的詳細資訊。請重新載入頁面。",
});
