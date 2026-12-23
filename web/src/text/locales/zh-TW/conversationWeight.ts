import { locale } from "../../../i18n";
import { conversationWeightText } from "../../conversationWeight";

export default locale("zh-TW", conversationWeightText, {
  nearTitle: "這個對話越來越大",
  near: (size) =>
    `這個對話已有${size}，主要來自圖片。超過512 MB後，較舊的訊息會載入得很慢，代理也要更久才能喚醒。`,
  nearShort: (size) => `這個對話已有${size}。超過512 MB後會變慢。`,
  heavyTitle: "這個對話非常大",
  heavy: (size) =>
    `這個對話有${size}，因此開啟時會從最新的訊息開始顯示，較舊的訊息載入得很慢，代理也要更久才能喚醒。請在新對話中繼續；這個對話仍可閱讀，也可以封存。`,
  heavyShort: (size) => `${size}：較舊的訊息載入得很慢。請在新對話中繼續。`,
  newConversation: "新對話",
  dismiss: "知道了",
});
