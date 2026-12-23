import { locale } from "../../../i18n";
import { viewOfferText } from "../../viewOffer";

export default locale("zh-CN", viewOfferText, {
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  label: (title) => `智能体提供的视图：${title}`,
  failed: "无法打开视图。它可能已被移除，或连接已中断。",
});
