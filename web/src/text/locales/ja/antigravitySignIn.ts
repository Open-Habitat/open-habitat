import { locale } from "../../../i18n";
import { antigravitySignInText } from "../../antigravitySignIn";

export default locale("ja", antigravitySignInText, {
  title: "Antigravity",
  checking: "サインインを確認しています…",
  signed_in: "サインイン済み",
  signed_out: "サインインしていません",
  pending: "Googleのサインインリンクを待っています…",
  code: "Googleでサインインし、表示された1回限りのコードをここに貼り付けてください。",
  verifying: "Antigravityがコードを確認しています…",
  cancelled: "サインインをキャンセルしました。",
  expired: "サインインの有効期限が切れました。最初からやり直してください。",
  failed:
    "サインインできませんでした。最初からやり直し、新しいコードを使ってください。",
  unavailable:
    "Antigravityのサインインを確認できませんでした。サーバーの運用担当者に、Antigravity CLIのインストール状態の確認を依頼してください。",
  upgrade_required:
    "設定からサインインするには、Antigravity CLI 1.5.28以降が必要です。サーバーの運用担当者にアップデートを依頼してください。",
  busy: "Antigravityの別のサインイン処理が進行中です。",
  sign_out_failed:
    "サインアウトできたか確認できませんでした。状態をもう一度確認してください。",
  unknown:
    "サインインの状態を確認できませんでした。状態をもう一度確認してください。",
  start: "サインイン",
  cancel: "キャンセル",
  check: "状態を確認",
  open: "Googleのサインインを開く",
  codeLabel: "1回限りのコード",
  send: "コードを確認",
  signOut: "サインアウト",
  signOutEffect:
    "サインアウトすると、実行中のAntigravityの会話は中断されます。",
});
