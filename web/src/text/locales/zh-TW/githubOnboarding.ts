import { locale } from "../../../i18n";
import { githubOnboardingText } from "../../githubOnboarding";

export default locale("zh-TW", githubOnboardingText, {
  errors: {
    login: "登入工作階段已結束。請重新登入。",
    auth: "無法確認GitHub授權。",
    denied: "獲取被阻止。請檢查登入工作階段和權限。",
    conflict: "目標位置已有另一個程式碼儲存庫。請在該機器上檢查。",
    storage: "儲存空間已滿。請聯絡管理員提高儲存上限。",
    busy: "另一個複製正在進行。請等待其完成。",
  },
  unconfirmed: "無法確認狀態。請檢查連線後重試。",
  sessionFailed: "無法確認登入工作階段。請重新載入頁面。",
  cannotStart:
    "暫時無法開始獲取程式碼儲存庫。請先跳過程式碼儲存庫繼續，或重新載入頁面。",
  siteFetchingPercent: (n) => `伺服器正在獲取 · ${n}%`,
  siteFetching: "伺服器正在獲取",
  siteQueued: "伺服器正在獲取 · 排隊中",
  siteFailed: "伺服器獲取失敗",
  fetched: "已獲取",
  notConfirmed: "狀態未確認",
  checking: "正在檢查狀態",
  signedIn: "已登入",
  siteFetchingN: (n) => `伺服器正在獲取${n}個程式碼儲存庫`,
  fetchFailed: "獲取失敗",
  noRepos: "沒有程式碼儲存庫",
  inProgress: (n) => `正在獲取${n}個程式碼儲存庫`,
  connected: "已連線",
  skipped: "已跳過",
  abort: "中止初始設定並登出",
  finishing: "正在完成初始設定…",
  sessionUnconfirmed: "尚未確認登入工作階段。",
  identityTitle: "Git身分",
  identityText:
    "請先確認你的姓名和電子郵件，再處理程式碼儲存庫。現有的Git設定不會變更。",
  backToRepos: "返回程式碼儲存庫",
  back: "返回",
  checkingIntegrations: "正在檢查整合…",
  confirmingSession: "正在確認登入工作階段…",
  noticeTitle: "需要檢查獲取狀態",
  recheckRepos: "重新檢查程式碼儲存庫",
  reload: "重新載入頁面",
});
