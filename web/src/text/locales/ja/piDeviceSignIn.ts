import { locale } from "../../../i18n";
import { piDeviceSignInText } from "../../piDeviceSignIn";

export default locale("ja", piDeviceSignInText, {
  outcomes: {
    waiting: {
      label: "サインインを準備しています",
      detail: "確認コードを準備しています。しばらくお待ちください。",
    },
    cancelling: {
      label: "サインインをキャンセルしています",
      detail: "しばらくお待ちください。",
    },
    start: {
      label: "ChatGPTへのサインインが必要です",
      detail:
        "ChatGPTアカウントにサインインすると、ワークスペースで作業を始められます。",
    },
    connected: {
      label: "ChatGPTのサインインを確認しました",
      detail: "ワークスペースに進めます。",
    },
    expired: {
      label: "サインインの受付が終了しました",
      detail:
        "このコードはもう使えません。サインインできたかどうかは不明です。新しいコードでやり直せます。",
    },
    interrupted: {
      label: "サインインが中断されました",
      detail: "やり直す前に、サインインの状態を確認してください。",
    },
    failed: {
      label: "サインインできませんでした",
      detail:
        "新しいコードでもう一度お試しください。エラーが続く場合は、管理者に連絡してください。",
    },
    unavailable: {
      label: "サインインが中断されました",
      detail: "状態を確認できませんでした。もう一度確認してみてください。",
    },
  },
  deviceSetting:
    "ChatGPTのセキュリティ設定で、デバイスコードによるサインインをオンにしておく必要があります。",
  disabled: {
    title: "ChatGPTでデバイスコードによるサインインが許可されていません",
    intro: "設定をオンにしてから、もう一度お試しください：",
    open: "ChatGPTの「Security and sign-in」の設定を開き（新しいタブ）、「App security」を探してください。",
    steps: [
      "「Enable device code sign-in for Codex, Excel, PowerPoint, and Word」をオンにします。",
      "ここに戻って「再試行」を押します。",
    ],
    shotAlt:
      "ChatGPT：Settings › Security and sign-inのApp security。デバイスコードによるサインインの設定が強調表示されています",
    workspace:
      "BusinessまたはEnterpriseのワークスペースを使っている場合は、ワークスペースの管理者がこの設定を管理していることがあります。",
    retry: "再試行",
  },
  copied: "コードをクリップボードにコピーしました。",
  copyFailed:
    "コピーできませんでした。コードを選択して手動でコピーしてください。",
  hint: "サインインはOpenAIのページで行います。ここにパスワードは入力しません。",
  label: "ChatGPTのサインイン",
  eyebrow: "初期設定",
  title: "OpenAIアカウントにサインイン",
  checking: "状態を確認しています",
  step1: "コードをコピー",
  copyCode: "コードをコピー",
  step2: "OpenAIのページでコードを入力",
  openPage: "OpenAIの確認ページを開く（新しいタブ）",
  step3: "ここに戻って待つ",
  waiting: "OpenAIの確認を待っています",
  autoRefresh: "サインインすると、このページは自動で更新されます。",
  unsafe:
    "確認ページまたはコードを安全に表示できません。新しくサインインをやり直してください。",
  interrupted: "サインインが中断されました",
  unconfirmed: "状態を確認できませんでした",
  checkingServer: "サーバーの状態を確認しています。",
  check: "状態を確認",
  cancel: "サインインをキャンセル",
  start: "サインインを開始",
  retry: "新しくやり直す",
  back: "GitHubリポジトリの選択に戻る",
});
