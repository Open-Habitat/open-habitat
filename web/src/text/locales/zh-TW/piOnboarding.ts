import { locale } from "../../../i18n";
import { piOnboardingText } from "../../piOnboarding";

export default locale("zh-TW", piOnboardingText, {
  eyebrow: "初始設定",
  title: "登入AI服務",
  fetching: "正在取得選項…",
  paused: "管理員已暫停這次登入可用的所有AI服務。請聯絡管理員開放其中一項。",
  noChoices: "這次登入沒有適用的AI服務。請聯絡管理員檢查服務設定。",
  rulesUnavailable: "無法檢查AI服務的使用限制。請重試或聯絡管理員。",
  back: "返回",
  backToRepos: "返回選擇儲存庫",
  abort: "停止初始設定並登出",
});
