import { locale } from "../../../i18n";
import { workspaceEditorText } from "../../workspaceEditor";

export default locale("ja", workspaceEditorText, {
  waitingForYou: "返答待ち",
  phoneTitle: "VS Codeを使うにはウィンドウの幅が足りません。",
  phoneBody: "VS Codeに変更がある場合は、先に保存してください（Ctrl+S）。",
  phoneStay: "VS Codeを使い続ける",
  phoneSwitch: "スマートフォン用エディターに切り替え",
  fileNotFound: (path) => `ワークスペースに${path}が見つかりませんでした。`,
  notYetReceived:
    "VS Codeがまだファイルを受け取っていません。少し待ってから、もう一度お試しください。",
  sessionEnded:
    "サインインの有効期限が切れました。もう一度サインインしてください。",
  noOpenReply: "ファイルを開く操作に応答がありませんでした。",
  vscodeFailed: "VS Codeを開けませんでした",
  vscodeFailedDetail:
    "エディターが起動しなかったか、サインインの情報を引き継げませんでした。",
  retry: "再試行",
  loadingInterface: "エディターの画面を読み込んでいます…",
  startingVSCode: "VS Codeを起動しています…",
  firstOpenSlow:
    "最初に開くときは、30秒ほどかかることがあります。エディターは、30分間使われなくなるまで動き続けます。",
  loadingEditor: "エディターを読み込んでいます…",
  loadingViewer: "ファイルを開いています…",
  workspaceGone:
    "ワークスペースの選択が外れたか、利用できなくなりました。保存していないテキストは、閉じるまで残ります。",
  vscodeFrame: "VS Code：ワークスペースのエディター",
  linkedWorkspace: (name) =>
    `リンクから、ワークスペース「${name}」のファイルを表示しています。`,
  closeEditor: "エディターを閉じる",
  site_off:
    "管理者がワークスペースのVS Codeをオフにしています。保存したファイルと拡張機能はそのまま残り、「設定 › エディター」でCodeMirror 6を選べます。",
  rules_unavailable:
    "VS Codeの利用制限を確認できませんでした。「設定 › エディター」でCodeMirror 6を選べます。",
  disconnectedTitle: "VS Codeとの接続が切れました",
  disconnectedBody:
    "保存していないテキストが見える場合は、再起動する前にコピーしてください。",
  restartDisconnected: "VS Codeを再起動",
  editor: "エディター",
  openEditor: "エディターを開く",
});
