import { locale } from "../../../i18n";
import { inlineSettingsText } from "../../inlineSettings";

export default locale("ja", inlineSettingsText, {
  unconfirmed: "変更を確認できませんでした。",
  saving: "保存しています…",
  saved: "保存しました",
  failed: (reason) =>
    `保存していません：${reason}入力した内容は残っています。Enterでもう一度お試しください。`,
  invalid: (reason) => `保存していません：${reason}`,
  reauth:
    "先にGitHubでサインインして本人確認をしてください。そのあと、この画面に戻ります。",
  stateUnknown: "ローカルの認可の状態を確認できませんでした。",
  disconnected:
    "このサーバーでの接続を解除しました。GitHubアカウント側の許可は残っています。",
  uncertain:
    "接続の解除の結果が不明か、一部しか完了していません。状況をもう一度確認してください。確認せずに繰り返さないでください。",
  note: "Open Habitatへの許可はGitHubアカウントに残ります。GitHubの設定で取り消せます。",
  grantSettings: "GitHubの設定",
  verify: "GitHubで確認",
  verified: "GitHubでサインインしました。接続を解除できます。",
  checking: "確認しています…",
  retry: "もう一度確認",
  check: "接続を解除…",
  question: "GitHubとの接続を解除しますか？",
  effect:
    "サーバーが、保存しているあなたのGitHubの認可を削除します。そのあと、エージェントはプッシュできなくなり、ghも使えなくなります。ワークスペースと会話は残ります。GitHubでサインインすると、接続は元に戻ります。",
  cancel: "キャンセル",
  confirm: "接続を解除",
});
