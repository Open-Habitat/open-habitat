import { locale } from "../../../i18n";
import { gitIdentityText } from "../../gitIdentity";

export default locale("ja", gitIdentityText, {
  readError: "Gitの作成者情報を確認できませんでした。もう一度お試しください。",
  uncertain:
    "保存できたか確認できませんでした。Gitの設定を読み込み直しました。",
  retry: "再試行",
  label: "Gitの作成者情報",
  desc: (file) => (
    <>コミットの作成者。グローバルの{file}ファイルに保存します。</>
  ),
  nameMissing: "名前が未設定",
  emailMissing: "メールアドレスが未設定",
  edit: "Gitの作成者情報を編集",
  checking: "Gitの設定を確認しています…",
  nameField: "Gitに表示される名前",
  emailField: "Gitに表示されるメールアドレス",
  cancel: "キャンセル",
  save: "Gitの作成者情報を保存",
  noSuggestions:
    "GitHubから候補を取得できませんでした。もう一度お試しください。",
  source: (where) => <>取得元：{where}</>,
  continue: "リポジトリへ進む",
  saving: "保存しています…",
  confirm: "Gitの作成者情報を確定",
  globalSetting: "Gitのグローバル設定",
  nameInGit: "Gitに表示される名前",
  emailInGit: "Gitに表示されるメールアドレス",
});
