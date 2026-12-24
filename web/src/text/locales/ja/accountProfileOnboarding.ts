import { locale } from "../../../i18n";
import { accountProfileOnboardingText } from "../../accountProfileOnboarding";

export default locale("ja", accountProfileOnboardingText, {
  title: "アカウント情報を入力",
  intro:
    "GitHubから一部の情報を取得できませんでした。メールアドレスは、Gitのコミットの作成者情報の候補にも使います。",
  name: "名前",
  email: "メールアドレス",
  saveFailed:
    "情報を保存できませんでした。内容を確認して、もう一度お試しください。",
  saving: "保存しています…",
  continue: "続ける",
  skip: "入力せずに続ける",
});
