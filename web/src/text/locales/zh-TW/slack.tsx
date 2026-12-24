import { locale } from "../../../i18n";
import { slackText } from "../../slack";

export default locale("zh-TW", slackText, {
  title: "Slack",
  setup: (manifest, apps) => (
    <>
      使用{manifest}建立並安裝內部應用程式。從{apps}複製User OAuth
      Token，然後貼到這裡。
    </>
  ),
  manifest: "應用程式資訊清單",
  apps: "OAuth & Permissions",
  token: "Slack的User OAuth Token",
  verify: "驗證權杖",
  verified: (team, user) => `已驗證：工作區${team}，使用者${user}。`,
  workspace: (team, user) => `工作區${team} · 使用者${user}`,
  save: "連接工作區",
  remove: "中斷連線",
  retryRemove: "再次嘗試中斷連線",
  pending: "尚未確認是否已中斷連線。",
  saved: "工作區已連接，可供讀取。請在新對話中使用Slack工具。",
  removed: "已從Habitat中斷連線。",
  revoke: (apps) => <>若要在Slack撤銷權杖，請開啟該應用程式的{apps}頁面。</>,
  loading: "正在讀取Slack連線…",
  unavailable: "目前無法使用Slack。",
  denied: "Slack不接受這個權杖。請確認你複製的是User OAuth Token。",
  excess:
    "權杖的權限超出允許的讀取範圍。請在Slack移除多餘的權限範圍，並重新安裝應用程式。",
  excessNames: (scopes) => `多餘的權限範圍包括：${scopes}。`,
  missing: "權杖沒有Slack的讀取權限。請檢查應用程式的權限範圍。",
  changed: "工作區或使用者已變更。請重新驗證權杖。",
  different:
    "這個工作區已用另一位Slack使用者的身分連接。請先中斷連線，再切換使用者。",
  limit: "請先中斷連線一個Slack工作區，再連接另一個。",
  saveUncertain: "Habitat無法確認是否已連接。請檢查狀態，必要時重新連接。",
});
