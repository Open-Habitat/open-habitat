import { locale } from "../../../i18n";
import { startHereText } from "../../startHere";

export default locale("ja", startHereText, {
  unreadable: "スタートページを読み込めませんでした。",
  retry: "再試行",
  needsUpdateTitle: "スタートページの更新が必要です",
  needsUpdate:
    "エージェントにスタートページの更新を頼むか、自分の言葉で続けてください。",
  whatToDo: "何をしますか？",
  goalHint:
    "目標を選ぶと、依頼文がメッセージ欄に入ります。エージェントに直接書くこともできます。",
  create: "このワークスペースのスタートページの作成をエージェントに頼みます。",
  introNeedsUpdate:
    "ワークスペースの紹介と、ここでできることの提案を更新してください。",
  introAbsent:
    "ワークスペースを紹介し、始めやすくするスタートページをここに作成できます。",
  updatePage: "スタートページを更新",
  createPage: "スタートページを作成",
  pageLabel: "スタートページ",
  showLess: "表示を減らす",
  showAll: "紹介をすべて表示",
  introGoalHint: (newHint) =>
    `目標を選ぶと、依頼文が入った状態で新しい会話が始まります。${newHint}`,
  newHint: "空の会話を始めるには+を使います。",
});
