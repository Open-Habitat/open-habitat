import { locale } from "../../../i18n";
import { conversationWeightText } from "../../conversationWeight";

export default locale("zh-TW", conversationWeightText, {
  nearTitle: "此對話的資料量正在變大",
  near: (size) =>
    `此對話已有${size}，主要來自圖片。超過512 MB後，較早的訊息會載入緩慢，代理也需要更長時間才能喚醒。`,
  nearShort: (size) => `此對話已有${size}。超過512 MB後會變慢。`,
  heavyTitle: "此對話的資料量非常大",
  heavy: (size) =>
    `此對話有${size}，因此開啟時先顯示最新訊息，較早的訊息載入緩慢，代理也需要更長時間才能喚醒。請在新對話中繼續；此對話仍可閱讀，也可以封存。`,
  heavyShort: (size) => `${size}：較早的訊息載入緩慢。請在新對話中繼續。`,
  newConversation: "新對話",
  dismiss: "知道了",
});
