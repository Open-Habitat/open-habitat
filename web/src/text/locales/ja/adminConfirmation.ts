import { locale } from "../../../i18n";
import { adminConfirmationText } from "../../adminConfirmation";

export default locale("ja", adminConfirmationText, {
  eyebrow: "管理者による変更",
  title: "もう一度サインイン",
  waiting: "サインインすると、次の変更が実行されます：",
  passkey: "パスキーでサインイン",
  github: "GitHubでサインイン",
  organisation: "組織のアカウントでサインイン",
  cancelledOrganisation: "サインインせずに戻りました。",
  githubReturn:
    "GitHubに移動し、サインイン後にここへ戻ります。そのあとボタンを1回押すと、変更が実行されます。",
  back: "戻る",
  nothing: "何も変更していません。",
  cancelledPasskey: "パスキーの使用がキャンセルされました。",
  cancelledGitHub: "サインインせずにGitHubから戻りました。",
  noPasskey: "このデバイスには自分のパスキーがありません。",
  noPasskeyDetail:
    "何も変更していません。パスキーを作成したデバイスを使ってください。",
  wrongAccount: (other?: string) =>
    other
      ? `別のGitHubアカウント（@${other}）でサインインしました。`
      : "別のGitHubアカウントでサインインしました。",
  wrongAccountDetail:
    "確認できるのは自分のアカウントだけです。何も変更しておらず、セッションも元のままです。",
  expired: "サインインの途中で有効期限が切れました。",
  expiredDetail:
    "何も変更していません。もう一度サインインしてください。すぐに終わります。",
  failed: "サインインできませんでした。",
  failedDetail:
    "何も変更していません。しばらくしてからもう一度お試しください。",
  returned: "GitHubでサインインしました。",
  make: "変更を実行",
  cancel: "キャンセル",
  reopen:
    "キーはブラウザに保存されないため、変更の画面をもう一度開いて実行してください。これから10分間は、確認なしで変更できます。",
  done: "了解",
  replayFailed: "変更は実行されませんでした。",
  replayFailedDetail:
    "サーバーが変更を受け付けませんでした。もう一度開くと理由を確認できます。",
  replayUncertain: "変更の結果を確認できません。",
  replayUncertainDetail:
    "変更のすべてまたは一部が実行された可能性があります。ページを読み込み直すので、現在の状態を確認してからやり直してください。",
  change: "管理者による変更",
  changes: {
    "/api/v1/server/administration": "サーバー設定の変更",
    "/api/v1/server/ai-settings": "AI設定の変更",
    "/api/v1/server/onboarding": "初期設定の変更",
    "/api/v1/server/onboarding/ai-key/set": "サイトのAIキーの設定",
    "/api/v1/server/onboarding/ai-key/delete": "サイトのAIキーの削除",
    "/api/v1/server/onboarding/ai-key/seed": "ユーザーへのサイトのAIキーの付与",
    "/api/v1/server/speech-key/set": "音声入力のキーの設定",
    "/api/v1/server/speech-key/delete": "音声入力のキーの削除",
    "/api/v1/server/search-key/set": "検索キーの設定",
    "/api/v1/server/search-key/delete": "検索キーの削除",
    "/api/v1/server/integrations/set": "連携サービスのアプリの登録",
    "/api/v1/server/integrations/clear": "連携サービスのアプリの削除",
    "/api/v1/server/integrations/tenants/set": "組織の追加",
    "/api/v1/server/integrations/tenants/remove": "組織の削除",
    "/api/v1/server/storage": "ストレージの上限の変更",
    "/api/v1/server/conversations": "会話の上限の変更",
    "/api/v1/server/view-publications/delete": "公開したビューの削除",
    "/api/v1/server/access/add": "アクセス権の付与",
    "/api/v1/server/access/restore": "アクセス権の復元",
    "/api/v1/server/access/remove": "アクセス権の削除",
    "/api/v1/server/access/remove-person": "ユーザーの削除",
    "/api/v1/server/access/cancel-removal": "削除の取り消し",
    "/api/v1/server/access/role": "管理者の指定または解除",
    "/api/v1/server/access/forget": "お知らせの確認済み処理",
    "/api/v1/server/access/teams/add": "チームの追加",
    "/api/v1/server/access/teams/remove": "チームの削除",
    "/api/v1/server/access/invites/mint": "招待の作成",
    "/api/v1/server/access/invites/revoke": "招待の取り消し",
  },
});
