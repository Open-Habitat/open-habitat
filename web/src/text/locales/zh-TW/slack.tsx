import { locale } from "../../../i18n";
import { slackText } from "../../slack";

export default locale("zh-TW", slackText, {
  title: "Slack",
  setup: (manifest, apps) => (
    <>
      使用{manifest}建立並安裝一個內部應用。從{apps}
      頁面複製它的User OAuth Token，然後貼上到這裡。
    </>
  ),
  manifest: "應用清單",
  apps: "OAuth & Permissions",
  token: "Slack的User OAuth Token",
  verify: "驗證權杖",
  verified: (team, user) => `已驗證：工作區${team}，使用者${user}。`,
  workspace: (team, user) => `工作區${team} · 使用者${user}`,
  save: "連線工作區",
  remove: "斷開連線",
  retryRemove: "再次嘗試斷開連線",
  pending: "尚未確認是否已斷開連線。",
  saved: "工作區已連線，可供讀取。請在新對話中使用Slack工具。",
  removed: "已在Habitat中斷開連線。",
  revoke: (apps) => <>要在Slack中撤銷權杖，請開啟該應用的{apps}頁面。</>,
  loading: "正在讀取Slack連線…",
  unavailable: "Slack目前不可用。",
  denied: "Slack不接受此權杖。請檢查你複製的是否為User OAuth Token。",
  excess:
    "權杖的權限超出了允許的讀取範圍。請在Slack中移除多餘的權限，然後重新安裝應用。",
  missing: "權杖沒有Slack讀取權限。請檢查應用的權限範圍。",
  changed: "工作區或使用者發生了變化。請重新驗證權杖。",
  different:
    "此工作區已用另一個Slack使用者連線。請先斷開原有連線，再切換使用者。",
  limit: "請先斷開一個Slack工作區，再連線其他工作區。",
  saveUncertain: "Habitat無法確認是否已連線。請檢查狀態，必要時重新連線。",
});
