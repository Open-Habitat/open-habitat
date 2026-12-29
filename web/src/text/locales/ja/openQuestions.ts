import { formatNumber, locale } from "../../../i18n";
import { openQuestionsText } from "../../openQuestions";

export default locale("ja", openQuestionsText, {
  title: "未回答の質問",
  count: (n) => `未回答の質問${formatNumber(n)}件`,
  blocked: (question) => `Piが待っています：${question}`,
  show: "表示",
  close: "閉じる",
  answer: "回答",
  jump: "質問に移動",
  worker: "ワーカーからの質問",
  waiting: "Piが回答を待っています",
  empty: "未回答の質問はありません。",
  asked: "エージェントからの質問",
  moved: "質問は新しい会話に移動しました",
  replying: "質問に回答中",
  details: "詳細",
  list: "一覧",
  recommended: "推奨",
  prepared: "エージェントがあらかじめ答えた項目",
  clarifications: "エージェントへの確認",
  askClarification: "詳しく質問",
  clarificationMeaning:
    "エージェントに質問しています。元の質問は未回答のままです。",
  clarificationTooLong: "質問が長すぎます。",
  clarificationSlash: "コマンドではなく、質問を入力してください。",
  ask: "質問する",
  clarificationQueued:
    "キューに入っています。エージェントはまだほかの作業をしています。",
  clarificationWorking: "エージェントが質問を受け取りました。",
  clarificationUnanswered:
    "エージェントは返信せずに作業を終えました。もう一度質問できます。",
  clarificationReplied: "エージェントから説明が届きました",
  recommendationChanged: "おすすめが変わりました。",
  recommendationWas: (prior) =>
    `おすすめが変わりました。以前のおすすめ：${prior}`,
  withdrawn: "エージェントが質問を取り下げました。",
  yourAnswer: "自分の回答",
  ownerAnswers: "会話の所有者だけが回答できます",
  ownAnswer: "自分の言葉で回答",
  continueOwn: "自分の回答を続ける",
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
