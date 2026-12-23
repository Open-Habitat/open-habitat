import { locale } from "../../../i18n";
import { viewOfferText } from "../../viewOffer";

export default locale("zh-TW", viewOfferText, {
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  label: (title) => `代理提供的檢視畫面：${title}`,
  failed: "無法開啟檢視畫面。它可能已被移除，或連線已中斷。",
});
