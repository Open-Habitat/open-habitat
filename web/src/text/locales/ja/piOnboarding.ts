import { locale } from "../../../i18n";
import { piOnboardingText } from "../../piOnboarding";

export default locale("ja", piOnboardingText, {
  eyebrow: "初期設定",
  title: "AIサービスにサインイン",
  fetching: "選択肢を取得しています…",
  paused:
    "管理者がこのサインインに使えるAIサービスを一時停止しています。いずれかの利用を許可するよう管理者に相談してください。",
  noChoices:
    "このサインインに使えるAIサービスが設定されていません。管理者に設定の確認を依頼してください。",
  rulesUnavailable:
    "AIサービスの利用制限を確認できませんでした。もう一度試すか、管理者に相談してください。",
  back: "戻る",
  backToRepos: "リポジトリの選択に戻る",
  abort: "初期設定を中止してサインアウト",
});
