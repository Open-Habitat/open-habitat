import { locale } from "../../../i18n";
import { serverIntegrationsText } from "../../serverIntegrations";

const em = (text: string) => <em>{text}</em>;

export default locale("ja", serverIntegrationsText, {
  dropboxLimit:
    "開発モード：接続したユーザーが50人になったら、2週間以内に本番環境への移行を申請してください。",
  offered: "提供中",
  notOffered: "提供なし",
  ruled: "提供なし · サイトのルール",
  openRule: "ルールを開く",
  toolMissing: (tools) =>
    tools
      ? `提供なし · ${tools}が見つかりません`
      : "提供なし · ツールが見つかりません",
  waiting: "サーバーの応答を待っています",
  uncertain: "状態を確認できません",
  unknown: "状態不明",
  invalidAudience: (tenant) =>
    `サインインの対象が${tenant}に設定されていますが、アプリは現在、単一組織用です。組織のDirectory (tenant) IDを入力してください。`,
  invalidTenant: "Directory (tenant) IDがないか、形式が正しくありません。",
  invalidClient: "client idがないか、形式が正しくありません。",
  invalidValues: "サーバーに書き込まれた値の形式が正しくありません。",
  setOnServer: "サーバーで設定",
  setOnServerOn: (day) => `${day}にサーバーで設定`,
  githubId: (id) => `GitHub ID ${id}`,
  copy: (label) => `${label}をコピー`,
  openPage: "ページを開く",
  apis: "API",
  chooseProject:
    "組織のGoogle Cloudプロジェクトを選び、次のAPIを有効にしてください：",
  enableInGoogle: "Google Cloudで有効にする",
  audience: "対象ユーザー",
  internal:
    "InternalにはGoogle Workspaceが必要です。接続できるのは組織のアカウントだけで、Googleによる確認は必要ありません。",
  scopes: "権限",
  scopesLabel: "権限",
  client: "クライアントと認証情報",
  inGoogle: "Google Cloudでの操作",
  selected: "選択",
  agentClient:
    "このクライアントを使うのはエージェントだけです。選択しても権限は増えませんが、GoogleのMCPサービスには、エージェント用と指定されたクライアントしか受け付けないものがあります。",
  noRedirect: (address) => (
    <>リダイレクト先のアドレスは不要です。サーバーは{address}を使います。</>
  ),
  chooseFinally: (button) => <>最後に{em(button)}を選んでください。</>,
  googleShows: (window) => <>Googleに{em(window)}ウィンドウが表示されます：</>,
  chooseAppTab: (tab) => <>アプリを選び、{em(tab)}タブを開いてください。</>,
  create: "アプリを作成",
  openDropbox: "Dropbox App Consoleを開く",
  appFolder:
    "このアクセスレベルでは、ユーザーが同期するのはアプリ専用のフォルダ（Apps/<アプリの名前>）だけです。Dropboxのほかの部分はエージェントには見えません。",
  fullDropbox:
    "ユーザーはDropbox全体を同期するため、App folderでは足りません。",
  dropboxNameFolder: "Open Habitat <組織名> app folder",
  dropboxName: "Open Habitat <組織名>",
  uniqueName: (button) => (
    <>
      名前はほかと重複せず、「Dropbox」という語を含まないものにしてください。
      {em(button)}を選んでください。
    </>
  ),
  dropboxOwner:
    "アプリは、作成に使ったアカウントのものになります。組織で共有しているDropboxアカウントを使ってください。",
  dropboxScopes: (button) => (
    <>
      account_info.readは最初から選ばれています。ほかの項目は、ブラウザの検索（Ctrl+Fまたは⌘F）で探せます。最後に
      {em(button)}を選んでください。
    </>
  ),
  laterChange:
    "あとから変更しても、すでに接続しているアカウントには反映されません。",
  settingsStep: "設定と認証情報",
  inDropbox: "Dropbox App Consoleでの操作",
  exactAddress: (button) => (
    <>
      {em(button)}
      を選んでください。アドレスは、スラッシュも含めてこのとおりでなければなりません。
    </>
  ),
  additionalUsers:
    "新しいアプリは開発モード（Development）です。この操作をしないと、接続できるのはアプリの所有者だけです。",
  sameSettings: "同じSettingsページの上のほう：",
  chooseClient: (client) => <>クライアント{em(client)}を選んでください。</>,
  newSecret:
    "Googleは以前のシークレットを再表示しません。クライアントに新しいシークレットを追加し、ウィンドウからコピーしてください。",
  levelOf: (provider, level) => `${provider}（${level}）`,
  sharedLevelOf: (provider, level) =>
    `${provider}（${level}、複数組織用アプリ）`,
  haveClient: "クライアントは作成済み",
  haveApp: "アプリは作成済み",
  newSecretTitle: "新しいシークレット",
  credentials: "認証情報",
  replaceEffect:
    "接続済みのアカウントは、Googleで以前のシークレットを削除するまで、そのシークレットを使い続けます。削除したあとは、もう一度サインインする必要があります。",
  secretOnce:
    "Googleがシークレットを表示するのは、このウィンドウだけです。ウィンドウを閉じる前に貼り付けてください。",
  setupTitle: (section, replace) =>
    `${section}：${replace ? "認証情報を変更" : "認証情報を設定"}`,
  stepOf: (n, total) => `ステップ${n}/${total}`,
  here: "ここに入力",
  back: "戻る",
  cancel: "キャンセル",
  savingWait: "サーバーの応答を待っています…",
  save: "保存",
  next: "次へ",
  removeLevelTitle: (section) =>
    `${section}：このアクセスレベルの認証情報を削除しますか？`,
  levelGone: "接続するときに、このアクセスレベルを選べなくなります。",
  levelRelogin:
    "このアクセスレベルで接続しているアカウントは、再サインインできなくなります。",
  sharedGone:
    "リストにある組織のうち、このアクセスレベル用の独自のアプリを持たないすべての組織に影響します。",
  removeCredentials: "認証情報を削除",
  removeTitle: (provider) => `${provider}の認証情報を削除しますか？`,
  noNew: "新しいアカウントを接続できなくなります。",
  noRelogin: "接続済みのアカウントは、再サインインできなくなります。",
  syncStops: "接続済みのアカウントの同期が停止します。",
  stepHidden: "初期設定のステップが非表示になります。",
  otherLater: "削除したあとで、別のアプリを設定できます。",
  fixTitle: (provider, tools) =>
    `${provider}：${tools || "ツール"}が見つかりません`,
  runOnServer: "サーバーで実行してください：",
  command: "コマンド",
  close: "閉じる",
  service: "サービス",
  state: "状態",
  connectNote:
    "提供中のサービスは、各ユーザーが「設定 › エージェント用データ」で自分で接続します。",
  setupOff:
    "ブラウザからの認証情報の設定は、サーバーの設定でオフになっています。",
  onboardingStep: (provider, hidden) =>
    hidden
      ? `まだ提供していません：サービスの準備ができるまで、${provider}のステップはユーザーの初期設定に表示されません。初期設定を開きます。`
      : `提供中：ユーザーは「設定 › エージェント用データ」で${provider}を自分で接続します。ユーザーの初期設定にもステップとして表示されます。初期設定を開きます。`,
  inOnboardingHidden: "提供なし · ステップは非表示",
  inOnboarding: "提供中",
  invalid: "認証情報が正しくありません：",
  refresh: "更新",
  fix: "修正…",
  setCredentials: "認証情報を設定…",
  credentialsOf: (name) => `${name}：認証情報`,
  credentialsMenu: "認証情報",
  enableApis: "Google CloudでAPIを有効にする",
  replaceCredentials: "認証情報を変更…",
  setupDisabled: "ブラウザからの設定はオフです",
  removeCredentialsMenu: "認証情報を削除…",
  level: (level) => `アクセスレベル：${level}`,
  notInUse: "未使用",
  errors: {
    googleId:
      "Client IDを確認してください。末尾は.apps.googleusercontent.comです。",
    googleSecret: "Client secretを確認してください。",
    dropboxKey: "App keyを確認してください。",
    dropboxSecret: "App secretを確認してください。",
    microsoftClient:
      "Application (client) IDを確認してください。形式は8-4-4-4-12です。",
    microsoftTenant:
      "Directory (tenant) IDを確認してください。形式は8-4-4-4-12です。",
    sameGoogle: "Client IDと同じ値です。",
    sameMicrosoft: "client idと同じ値です。",
    sameDropbox: "App keyと同じ値です。",
  },
  refusals: {
    browser_setup_disabled:
      "ブラウザからの認証情報の設定は、サーバーの設定でオフになっています。",
    host_busy:
      "サーバーは現在メンテナンス中です。何も変更していません。しばらくしてからもう一度お試しください。",
    integrations_file_invalid:
      "サーバーの外部サービス連携ファイルを、コマンドラインで修正する必要があります。何も変更していません。",
    login: "サインインの有効期限が切れました。もう一度サインインしてください。",
    admin_required: "認証情報を設定できるのは管理者だけです。",
    invalid_request:
      "サーバーが認証情報を受け付けませんでした。入力欄を確認してください。",
    integration_tenants_full:
      "リストにはすでに32件の組織があり、これ以上追加できません。何も変更していません。",
  },
  refused: "サーバーは何も変更しませんでした。",
  sessionEnded:
    "サインインの有効期限が切れました。もう一度サインインしてください。",
  loadFailed: "外部サービス連携の設定を読み込めませんでした。",
  reload: "再読み込み",
  loading: "外部サービス連携を読み込んでいます…",
  refreshFailed: "情報を更新できませんでした。",
  catalogFailed: "サービスの状態を読み取れませんでした。",
});
