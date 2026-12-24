import { locale } from "../../../i18n";
import { browserShellText } from "../../browserShell";

export default locale("ja", browserShellText, {
  taskfleetWindowClosed: "Taskfleetのウィンドウが閉じました。",
  shellEnded: "ターミナルが終了し、そのtmuxセッションも閉じました。",
  lostBeforeOpen:
    "ターミナルが開く前に接続が切れました。開いている可能性もあるため、パネルを開き直して確認してください。",
  ended: "ターミナルは終了しました。",
  detachedNamed: (name) =>
    `${name}を切り離しました。ウィンドウはTaskfleetで動き続けます。tmuxメニューから再接続できます。`,
  stopped: (name) => `${name}を終了しました。`,
  stopUncertain:
    "ターミナルが終了したか確認できません。ターミナルの一覧を読み込み直します。",
  listFailed:
    "ターミナルの一覧を読み込めませんでした。もう一度お試しください。",
  opening: "ターミナルを開いています…",
  connecting: "ターミナルに接続しています…",
  detachedElsewhere:
    "ターミナルは別の場所で切り離されました。tmuxで動き続けています。",
  rejoin: "再接続",
  noClipboard:
    "ブラウザがクリップボードの使用を許可しませんでした。Ctrl+Vまたは長押しで貼り付けてください。",
  copyRefused: "ブラウザがコピーを許可しませんでした。",
  terminalLabel: (name, readOnly) =>
    `ターミナル ${name}${readOnly ? "（読み取り専用）" : ""}`,
  stopQuestion: (name) => `${name}を終了しますか？`,
  program: "プログラム",
  running: (command) => (
    <>
      このターミナルでは{command}
      が実行中です。ターミナルを終了すると、実行中の処理も終了し、tmuxセッションが閉じます。
    </>
  ),
  hideInstead:
    "表示を消したいだけなら、パネルを隠してください。ターミナルは動き続けます。",
  dismissNotice: "お知らせを閉じる",
  cancel: "キャンセル",
  stop: "ターミナルを終了",
});
