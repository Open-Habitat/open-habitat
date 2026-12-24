import { locale } from "../../../i18n";
import { githubOnboardingText } from "../../githubOnboarding";

export default locale("ja", githubOnboardingText, {
  errors: {
    login: "サインインの有効期限が切れました。もう一度サインインしてください。",
    auth: "GitHubの認可を確認できませんでした。",
    denied:
      "取得がブロックされました。サインインの状態と権限を確認してください。",
    conflict:
      "保存先に別のリポジトリがあります。サーバー上で確認してください。",
    storage:
      "ストレージがいっぱいです。管理者にストレージの上限の引き上げを依頼してください。",
    busy: "別のクローンを実行中です。終わるまでお待ちください。",
  },
  unconfirmed:
    "状態を確認できませんでした。接続を確認して、もう一度お試しください。",
  sessionFailed:
    "サインインの状態を確認できませんでした。ページを再読み込みしてください。",
  cannotStart:
    "現在、リポジトリの取得を開始できません。リポジトリなしで続けるか、ページを再読み込みしてください。",
  siteFetchingPercent: (n) => `サイトが取得中 · ${n}%`,
  siteFetching: "サイトが取得中",
  siteQueued: "サイトが取得中 · 順番待ち",
  siteFailed: "サイトによる取得に失敗",
  fetched: "取得済み",
  notConfirmed: "状態を確認できず",
  checking: "状態を確認中",
  signedIn: "サインイン済み",
  siteFetchingN: (n) => `サイトがリポジトリ${n}個を取得中`,
  fetchFailed: "取得に失敗",
  noRepos: "リポジトリなし",
  inProgress: (n) => `リポジトリ${n}個を取得中`,
  connected: "接続済み",
  skipped: "スキップ済み",
  abort: "初期設定を中止してサインアウト",
  finishing: "初期設定を完了しています…",
  sessionUnconfirmed: "サインインの状態を確認できていません。",
  identityTitle: "Gitの作成者情報",
  identityText:
    "リポジトリを選ぶ前に、名前とメールアドレスを確認してください。既存のGitの設定は変更しません。",
  backToRepos: "リポジトリに戻る",
  back: "戻る",
  checkingIntegrations: "外部サービス連携を確認しています…",
  confirmingSession: "サインインの状態を確認しています…",
  noticeTitle: "取得の状態を確認してください",
  recheckRepos: "リポジトリをもう一度確認",
  reload: "ページを再読み込み",
});
