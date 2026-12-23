import { locale } from "../../../i18n";
import { accountProfileOnboardingText } from "../../accountProfileOnboarding";

export default locale("zh-TW", accountProfileOnboardingText, {
  title: "補全帳號資訊",
  intro:
    "GitHub沒有提供全部資訊。此電子電子郵件也會作為你的Git提交作者資訊的建議值。",
  name: "姓名",
  email: "電子電子郵件",
  saveFailed: "無法儲存資訊。請檢查後重試。",
  saving: "正在儲存…",
  continue: "繼續",
  skip: "不填寫，繼續",
});
