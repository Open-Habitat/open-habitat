import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("zh-TW", openQuestionsText, {
  details: "更多詳情",
  list: "清單",
  recommended: "推薦",
  prepared: "代理已事先回答這些問題",
  yourAnswer: "你的回答",
  ownAnswer: "用自己的話回答",
  answerMeaning: "你正在作答。送出後會關閉這個待答問題。",
  sendAnswer: "送出回答",
  checkQuestion: "你是想向代理提問嗎？當作回答送出會關閉這個待答問題。",
  sendAnyway: "當作回答送出",
  offline: "目前離線，暫時無法送出回答。",
  answerPending: "已回答。如果改變主意，請傳一則訊息。",
  offerTab: (title) => `在新分頁中開啟：${title}`,
  offerStatus: {
    loading: "正在檢查產出…",
    missing: "找不到這項產出，或它已移除。",
    unavailable: "無法檢查這項產出。",
  },
  title: "待回答的問題",
  count: (n) => `${formatNumber(n)}個待回答的問題`,
  blocked: (question) => `Pi正在等待：${question}`,
  show: "顯示",
  close: "關閉",
  answer: "回答",
  jump: "前往問題",
  waiting: "Pi正在等待你的回答",
  empty: "沒有待回答的問題。",
  asked: "代理的問題",
  replying: "正在回答問題",
});
