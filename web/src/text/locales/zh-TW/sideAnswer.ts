import { locale } from "../../../i18n";
import { sideAnswerText } from "../../sideAnswer";

export default locale("zh-TW", sideAnswerText, {
  label: "旁路回答",
  private: "代理看不到這個",
  close: "關閉旁路回答",
  region: "問題和回答",
  ask: "在旁邊提問",
  askMore: "在旁邊再問一個",
  hint: "旁路問題。回答會顯示在這個輸入框上方，不會打斷工作。",
  cancel: "取消",
  working: "正在尋找回答",
  failedTitle: "沒有收到回答",
  failedBody: "模型伺服器沒有回答。你的問題已保留，原來的工作沒有被打斷。",
  retry: "重試",
  sees: "能看到對話最近的部分直到最後一個已完成的回答，看不到正在執行的工作。只讀取檔案，不做修改。",
  limited: "回答根據對話最近的部分。",
  gone: "關閉後就會消失",
  toDraft: "放入訊息輸入框",
  toDraftLine: (line: string) => `請考慮：「${line}」`,
  closed: "旁路回答已關閉。",
  reopen: "重新開啟",
  command: "aside",
  commandAlt: "sivu",
  commandDescription: "在工作旁邊問一個問題。",
  unavailable: "代理工作時才能使用「在旁邊提問」。",
  busy: "回答還在路上。",
});
