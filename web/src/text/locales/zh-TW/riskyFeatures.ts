import { locale } from "../../../i18n";
import { riskyFeaturesText } from "../../riskyFeatures";

export default locale("zh-TW", riskyFeaturesText, {
  intro:
    "這些功能預設關閉。每項功能都會讓Habitat之外的內容影響代理的行為，因此請只允許你會用到的功能。關閉功能始終是安全的，並會立即生效。",
  allowed: "已允許",
  notAllowed: "未允許",
  allow: "允許…",
  disable: "關閉",
  allowsLabel: "允許的內容：",
  since: (date, time) =>
    `你已於${date} ${time}允許此功能。適用於你的帳號在所有裝置上的使用。`,
  whenOn: "開啟期間：",
  scope: "此設定適用於你的帳號在所有裝置上的使用。你可以隨時在此關閉。",
  cancel: "取消",
  readError: "無法讀取設定。",
  writeError: "無法儲存變更。",
  reload: "重新讀取",
  features: {
    "conversation-links": {
      name: "對話連結",
      desc: "連結會在你的工作區中開啟一個新對話，並在輸入框中填入預先準備的訊息。",
      allows:
        "任何能讓你點選連結的人，都可以編寫你交給代理的訊息。該訊息可以要求執行代理有權執行的任何操作。",
      warning:
        "他人的連結可以在新對話中預先填入訊息。該訊息可以要求代理執行其有權執行的任何操作。",
      sendNote:
        "除非你按下「傳送」，否則不會傳送任何內容。只有登入你自己的Habitat後，連結才有效。",
      ask: "允許對話連結？",
      confirm: "允許對話連結",
    },
  },
});
