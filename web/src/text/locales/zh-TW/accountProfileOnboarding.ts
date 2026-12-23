import { locale } from "../../../i18n";
import { accountProfileOnboardingText } from "../../accountProfileOnboarding";

export default locale("zh-TW", accountProfileOnboardingText, {
  title: "補齊帳號資料",
  intro:
    "GitHub沒有提供完整資料。這個電子郵件地址也會作為Git提交作者的建議值。",
  name: "姓名",
  email: "電子郵件",
  saveFailed: "無法儲存資料。請檢查後再試一次。",
  saving: "正在儲存…",
  continue: "繼續",
  skip: "不填寫，直接繼續",
});
