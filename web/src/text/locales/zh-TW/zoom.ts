import { locale } from "../../../i18n";
import { zoomText } from "../../zoom";

export default locale("zh-TW", zoomText, {
  ownAccount: "你的 Zoom 帳號",
  experiment: "實驗功能",
  revoke: "Habitat 也會嘗試在 Zoom 中撤銷存取權限。既有會議仍保留在 Zoom 中。",
  revokeFailed:
    "已從 Habitat 移除連線，但 Zoom 未確認撤銷。請在 Zoom 中移除該應用程式的存取權限。",
  setup:
    "建立由使用者授權的私人 Zoom General App。啟用 Public Client OAuth，為公開用戶端註冊重新導向網址，再選取下方的存取範圍。這裡只貼上公開用戶端 ID。",
  siteOff:
    "Zoom 會從使用者設定中消失，代理將無法使用它。這不會刪除會議或撤銷 Zoom 中的存取權限。",
  invalidID: "請檢查公開用戶端 ID。",
  replace: "如果 ID 有變，每位使用者都需要重新登入 Zoom。",
});
