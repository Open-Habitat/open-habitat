import {
  terminalCopyKey,
  terminalPasteKey,
} from "../../../components/terminalKeyboard";
import { terminalShortcutHint } from "../../../components/terminalShortcut";
import { locale } from "../../../i18n";
import { terminalPanelText } from "../../terminalPanel";

export default locale("ja", terminalPanelText, {
  keys: { left: "左", up: "上", down: "下", right: "右" },
  toggle: (n) => (n ? `ターミナル（${n}）` : "ターミナル"),
  toggleTitle: `ターミナル（${terminalShortcutHint}）`,
  running: (command) => `実行中：${command ?? "プログラム"}`,
  taskfleetTip: (session) => `Taskfleet ${session} · 読み取り専用`,
  atPrompt: "コマンドの入力待ち",
  panel: "ターミナルパネル",
  height: "パネルの高さ",
  back: "会話に戻る",
  conversation: "会話",
  tabs: (workspace) => `ターミナル：${workspace}`,
  readOnly: "読み取り専用",
  detach: (name) => `${name}を切り離す`,
  end: (name) => `${name}を終了`,
  detachTitle: "切り離す：Taskfleetのウィンドウは動き続けます",
  endTitle: "ターミナルを終了",
  newIn: (workspace) => `${workspace}に新しいターミナルを作成`,
  new: "新しいターミナル",
  windows: "Taskfleetのtmuxウィンドウ",
  attach: (n) => `Taskfleetのウィンドウに接続（${n}）`,
  windowsHeading: "Taskfleetのウィンドウ（読み取り専用）",
  runs: (command) => ` · ${command}を実行中`,
  restore: "元のサイズに戻す",
  maximize: "最大化",
  hide: "パネルを隠す（ターミナルは動き続けます）",
  empty: (workspace) => (
    <>ワークスペース{workspace}にはターミナルがありません。</>
  ),
  emptySub: (volatile) =>
    `ターミナルは、ワークスペースのフォルダで動く通常のbashです。ブラウザを閉じてもサーバーで動き続けます${volatile ? "が、サーバーを再起動すると終了します。" : "。"}`,
  open: "ターミナルを開く",
  offline: "接続が戻るまで読み取り専用",
  copy: "コピー",
  urlOffer: "ターミナルからのアドレス",
  urlQuestion: (host) => `${host}を開きますか？`,
  urlWhy:
    "ターミナルのプログラムが、このアドレスをブラウザで開くよう求めています。",
  urlOpen: "新しいタブで開く",
  urlDismiss: "閉じる",
  toConversation: "メッセージ欄に追加",
  paste: "複数行の貼り付け",
  pasteQuestion: (n) => `${n}行を貼り付けますか？`,
  pasteWhy:
    "ターミナルにはキーボードで入力したのと同じように渡されるため、シェルがすぐに実行することがあります。",
  pasteMore: (n) => `…ほか${n}行`,
  cancel: "キャンセル",
  pasteConfirm: "貼り付け",
  keyRow: "ターミナルのキー",
  pasteClipboard: "クリップボードから貼り付け",
  hint: (volatile) => (
    <>
      <kbd>{terminalShortcutHint}</kbd>でタブとの間を移動 · <kbd>Tab</kbd>と
      <kbd>Esc</kbd>はターミナルに入力 · <kbd>Shift</kbd>
      +ドラッグで選択 · <kbd>{terminalCopyKey}</kbd>でコピー、
      <kbd>{terminalPasteKey}</kbd>で貼り付け
      {volatile ? " · サーバーを再起動するとターミナルは終了" : ""}
    </>
  ),
});
