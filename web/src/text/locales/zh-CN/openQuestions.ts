import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("zh-CN", openQuestionsText, {
  details: "更多详情",
  list: "列表",
  recommended: "推荐",
  prepared: "智能体提前回答了这些问题",
  yourAnswer: "你的回答",
  ownAnswer: "用自己的话回答",
  answerMeaning: "你正在作答。发送后将关闭这个待答问题。",
  sendAnswer: "发送回答",
  checkQuestion: "你是想向智能体提问吗？作为回答发送会关闭这个待答问题。",
  sendAnyway: "作为回答发送",
  offline: "当前离线，暂时无法发送回答。",
  waitForTurn: "等智能体完成当前回合后，你就可以发送回答。",
  offerTab: (title) => `在新标签页中打开：${title}`,
  offerStatus: {
    loading: "正在检查产出…",
    missing: "该产出不存在或已被移除。",
    unavailable: "无法检查该产出。",
  },
  title: "待回答的问题",
  count: (n) => `${formatNumber(n)}个待回答的问题`,
  blocked: (question) => `Pi正在等待：${question}`,
  show: "显示",
  close: "关闭",
  answer: "回答",
  jump: "前往问题",
  waiting: "Pi正在等待你回答",
  empty: "没有待回答的问题。",
  asked: "智能体的问题",
  replying: "正在回答问题",
});
