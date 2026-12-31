import {
  terminalCopyKey,
  terminalPasteKey,
} from "../../../components/terminalKeyboard";
import { terminalShortcutHint } from "../../../components/terminalShortcut";
import { locale } from "../../../i18n";
import { terminalPanelText } from "../../terminalPanel";

export default locale("zh-TW", terminalPanelText, {
  keys: { left: "左", up: "上", down: "下", right: "右" },
  toggle: (n) => (n ? `終端機（${n}）` : "終端機"),
  toggleTitle: `終端機（${terminalShortcutHint}）`,
  running: (command) => `執行中：${command ?? "某個程式"}`,
  taskfleetTip: (session) => `Taskfleet ${session} · 唯讀`,
  atPrompt: "等待輸入指令",
  panel: "終端機窗格",
  height: "窗格高度",
  back: "返回對話",
  conversation: "對話",
  tabs: (workspace) => `終端機：${workspace}`,
  readOnly: "唯讀",
  detach: (name) => `與${name}分離`,
  end: (name) => `結束${name}`,
  detachTitle: "分離：Taskfleet視窗會繼續執行",
  endTitle: "結束終端機",
  newIn: (workspace) => `在${workspace}新增終端機`,
  new: "新增終端機",
  windows: "Taskfleet的tmux視窗",
  attach: (n) => `接上Taskfleet視窗（${n}）`,
  windowsHeading: "Taskfleet的視窗（唯讀）",
  runs: (command) => ` · 正在執行${command}`,
  restore: "還原大小",
  maximize: "最大化",
  hide: "隱藏窗格（終端機會繼續執行）",
  empty: (workspace) => <>工作區{workspace}還沒有終端機。</>,
  emptySub: (volatile) =>
    `終端機就是在工作區資料夾中執行的一般bash。關閉瀏覽器後，它會繼續在伺服器上執行${volatile ? "，但伺服器重新啟動時會結束。" : "。"}`,
  open: "開啟終端機",
  offline: "連線恢復之前只能讀取",
  copy: "複製",
  urlOffer: "來自終端機的網址",
  urlQuestion: (host) => `要開啟${host}嗎？`,
  urlWhy: "終端機中的程式要求在瀏覽器中開啟這個網址。",
  urlOpen: "在新分頁中開啟",
  urlDismiss: "略過",
  toConversation: "傳送到對話",
  paste: "貼上多行文字",
  pasteQuestion: (n) => `要貼上${n}行嗎？`,
  pasteWhy: "終端機會把這些內容當成鍵盤輸入，Shell可能會立即執行。",
  pasteMore: (n) => `…還有${n}行`,
  cancel: "取消",
  pasteConfirm: "貼上",
  keyRow: "終端機按鍵",
  pasteClipboard: "從剪貼簿貼上",
  hint: (volatile) => (
    <>
      <kbd>{terminalShortcutHint}</kbd>
      可在分頁和終端機之間切換焦點 · <kbd>Tab</kbd>和<kbd>Esc</kbd>
      會傳到終端機 · 按住<kbd>Shift</kbd>並拖曳可選取文字 ·{" "}
      <kbd>{terminalCopyKey}</kbd>複製，<kbd>{terminalPasteKey}</kbd>貼上
      {volatile ? " · 伺服器重新啟動時，終端機會結束" : ""}
    </>
  ),
});
