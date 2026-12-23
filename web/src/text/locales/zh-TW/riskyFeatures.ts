import { locale } from "../../../i18n";
import { riskyFeaturesText } from "../../riskyFeatures";

export default locale("zh-TW", riskyFeaturesText, {
  intro:
    "這些功能預設關閉。每一項都會讓Habitat以外的內容影響代理的行為，因此請只允許你會用到的功能。關閉功能一定是安全的，而且會立即生效。",
  allowed: "已允許",
  notAllowed: "未允許",
  allow: "允許…",
  disable: "關閉",
  allowsLabel: "允許的內容：",
  since: (date, time) =>
    `你在${date} ${time}允許了這項功能。套用於你的帳號，所有裝置都適用。`,
  whenOn: "開啟期間：",
  scope: "這項設定套用於你的帳號，所有裝置都適用。你可以隨時在這裡關閉。",
  cancel: "取消",
  readError: "無法讀取設定。",
  writeError: "無法儲存變更。",
  reload: "重新讀取",
  features: {
    "conversation-links": {
      name: "對話連結",
      desc: "連結會在你的工作區開啟新對話，並在輸入框填入預先準備好的訊息。",
      allows:
        "任何人只要讓你點選連結，就能撰寫你交給代理的訊息。訊息可以要求代理做任何它有權限做的事。",
      warning:
        "別人的連結可以在新對話中預先填入提示。提示可以要求代理做任何它有權限做的事。",
      sendNote:
        "除非你按下「傳送」，否則不會傳送任何內容。你必須登入自己的Habitat，連結才有作用。",
      ask: "要允許對話連結嗎？",
      confirm: "允許對話連結",
    },
  },
});
