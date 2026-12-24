import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("ja", openQuestionsText, {
  title: "未回答の質問",
  count: (n) => `未回答の質問${formatNumber(n)}件`,
  blocked: (question) => `Piが待っています：${question}`,
  show: "表示",
  close: "閉じる",
  answer: "回答",
  jump: "質問へ移動",
  waiting: "Piが回答を待っています",
  empty: "未回答の質問はありません。",
  asked: "エージェントからの質問",
  replying: "質問に回答中",
  details: "詳細",
  list: "一覧",
  recommended: "推奨",
  prepared: "エージェントがあらかじめ答えた項目",
  yourAnswer: "自分の回答",
  ownAnswer: "自分の言葉で回答",
  answerMeaning: "回答として送信します。この質問は回答済みになります。",
  sendAnswer: "回答を送信",
  checkQuestion:
    "エージェントへの質問ではありませんか？回答として送信すると、この質問は回答済みになります。",
  sendAnyway: "回答として送信",
  offline: "オフラインです。回答を送信できません。",
  answerPending:
    "回答しました。考えが変わった場合は、メッセージを送信してください。",
  offerTab: (title) => `新しいタブで開く：${title}`,
  offerStatus: {
    loading: "成果物を確認しています…",
    missing: "成果物が見つからないか、削除されています。",
    unavailable: "成果物を確認できませんでした。",
  },
});
