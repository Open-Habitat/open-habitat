import { locale } from "../../../i18n";
import { claudeSignInText } from "../../claudeSignIn";

export default locale("ja", claudeSignInText, {
  label: "Claudeのサインイン",
  connected: "Claudeサブスクリプションに接続済み",
  unavailableShort: "Claudeのサインインは利用できません",
  preparing: "サインインを準備しています",
  accessOnFirst: "モデルを使えるかどうかは、最初のメッセージで分かります。",
  cannot:
    "現在、このサーバーではClaudeにサインインできません。別の方法を選ぶか、管理者にサーバーの確認を依頼してください。",
  step1: "Claudeのページでサインイン",
  openNewTab: "Claudeのサインインを開く（新しいタブ）",
  step2: "Claudeに表示されたコードを貼り付け",
  codeLabel: "Claudeに表示されたコード",
  confirmCode: "コードを確認",
  waitStep: "確認を待つ",
  waiting: "Claudeの確認を待っています",
  notResent: "コードは再送信されません。",
  cancelAttempt: "サインインをキャンセル",
  signInAgainClaude: "Claudeにもう一度サインイン",
  start: "サインインを開始",
  checkState: "状態を確認",
  checkFailed:
    "Claudeの接続を確認できませんでした。状態をもう一度確認しますが、コードは再送信しません。",
  ownPage:
    "サインインはClaudeのページで行います。ここにパスワードは入力しません。",
  subscription: "Claudeサブスクリプション",
  signedInModels: (models) =>
    `サインイン済み。${models}モデルを使えるかどうかは、最初のメッセージで分かります。`,
  unavailableLong:
    "Claudeのサインインは利用できません。サーバーのランタイムと、自分の~/.claudeディレクトリの権限を確認してください。",
  pending: "Claudeのサインインが進行中です。",
  signedOut:
    "Claudeのサブスクリプションでサインインすると、そのモデルを選べるようになります。サインイン情報は、このサーバーの自分のユーザーだけに保存されます。",
  signedIn: "サインイン済み",
  notAvailable: "利用できません",
  interrupt: "Claudeのサインインを中止",
  signInAgain: "もう一度サインイン",
  signIn: "Claudeにサインイン",
  check: "Claudeのサインインを確認",
  settingsStep1:
    "1. Claudeのページを開いてサインインします。ここにパスワードは入力しません。",
  open: "Claudeのサインインを開く",
  settingsStep2: "2. Claudeに表示されたコード",
  confirmClaudeCode: "Claudeのコードを確認",
  waitingLong: "Claudeの確認を待っています。コードは再送信されません。",
  cancel: "キャンセル",
  ended: "Claudeへのサインインの有効期限が切れました。",
  refusedRow:
    "Claudeが保存済みのサインインを拒否しました。サーバー側では更新できません。もう一度サインインしてください。",
});
