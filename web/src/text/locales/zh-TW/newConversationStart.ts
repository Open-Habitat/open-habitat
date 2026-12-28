import { locale } from "../../../i18n";
import { newConversationStartText } from "../../newConversationStart";

export default locale("zh-TW", newConversationStartText, {
  unreadable: "無法讀取起始頁。",
  retry: "重試",
  folded: "起始頁",
  close: "關閉",
  starts: (n) => `${n} 種開始方式`,
  goalHint: "選擇目標後，請求內容會填入訊息輸入框，可在傳送前編輯。",
  addGroup: "加到草稿",
  addTitle: "要加到訊息結尾嗎？",
  add: "加到結尾",
  cancel: "取消",
});
