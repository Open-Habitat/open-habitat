import { locale } from "../../../i18n";
import { terminalPanelText } from "../../terminalPanel";

export default locale("zh-TW", terminalPanelText, {
  keys: { left: "左", up: "上", down: "下", right: "右" },
  toggle: (n) => (n ? `終端機（${n}）` : "終端機"),
  toggleTitle: "終端機（Ctrl+Alt+T / ⌃⌥T）",
  running: (command) => `正在執行：${command ?? "某個程式"}`,
  taskfleetTip: (session) => `Taskfleet ${session} · 唯讀`,
  atPrompt: "等待輸入指令",
  panel: "終端機窗格",
  height: "窗格高度",
  back: "返回對話",
  conversation: "對話",
  tabs: (workspace) => `終端機：${workspace}`,
  readOnly: "唯讀",
  detach: (name) => `分離${name}`,
  end: (name) => `結束${name}`,
  detachTitle: "分離：Taskfleet視窗會繼續執行",
  endTitle: "結束終端機",
  newIn: (workspace) => `在${workspace}中新增終端機`,
  new: "新增終端機",
  windows: "Taskfleet的tmux視窗",
  attach: (n) => `連線到Taskfleet視窗（${n}）`,
  windowsHeading: "Taskfleet的視窗（唯讀）",
  runs: (command) => ` · 正在執行${command}`,
  restore: "恢復大小",
  maximize: "最大化",
  hide: "隱藏窗格（終端機會繼續執行）",
  empty: (workspace) => <>工作區{workspace}還沒有終端機。</>,
  emptySub: (volatile) =>
    `終端機是在工作區資料夾中執行的普通bash。關閉瀏覽器後，它會繼續在伺服器上執行${volatile ? "，但伺服器重啟時會結束。" : "。"}`,
  open: "開啟終端機",
  offline: "連線恢復前為唯讀",
  copy: "複製",
  urlOffer: "來自終端機的地址",
  urlQuestion: (host) => `開啟${host}？`,
  urlWhy: "終端機中的程式請求在瀏覽器中開啟此地址。",
  urlOpen: "在新分頁中開啟",
  urlDismiss: "忽略",
  toConversation: "傳送到對話",
  paste: "多行貼上",
  pasteQuestion: (n) => `貼上${n}行？`,
  pasteWhy: "終端機會將這些內容視為鍵盤輸入，Shell可能會立即執行它們。",
  pasteMore: (n) => `…以及另外${n}行`,
  cancel: "取消",
  pasteConfirm: "貼上",
  keyRow: "終端機按鍵",
  pasteClipboard: "從剪貼簿貼上",
  hint: (volatile) => (
    <>
      <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>T</kbd>
      將焦點移到分頁，再按一次返回 · <kbd>Tab</kbd>和<kbd>Esc</kbd>
      由終端機處理 · 按住<kbd>Shift</kbd>並拖動可選擇文本 · <kbd>Ctrl</kbd>+
      <kbd>C</kbd>複製，<kbd>Ctrl</kbd>+<kbd>V</kbd>貼上
      {volatile ? " · 伺服器重啟時，終端機會結束" : ""}
    </>
  ),
});
