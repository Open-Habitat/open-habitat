import { locale } from "../../../i18n";
import { scheduleMemoryText } from "../../scheduleMemory";

export default locale("ja", scheduleMemoryText, {
  title: "以前の会話のメモ",
  lead: "エージェントが覚えている内容です。元のメッセージは会話に残っています。",
  empty: "メモに項目はありません。",
  shortTail:
    "原文のまま残ったのは3日分未満です。それより前のメッセージは要約しました。",
  noRoom: "通常の実行に必要な空きを確保できませんでした。",
  limit: {
    cost: () =>
      "以前のメッセージで次回以降の費用が増えすぎないよう、記憶を短くしました。",
    route_headroom: (model) =>
      model
        ? `次の実行のために ${model} に空きが必要です。`
        : "次の実行のためにモデルに空きが必要です。",
    run_forecast: (model) =>
      model
        ? `次の実行のために ${model} に空きを残しました。`
        : "次の実行のために空きを残しました。",
  },
  source: (number, date) => (date ? `原文（${date}）` : `元の項目 ${number}`),
  entryMissing: "元の項目を開けません。",
  corrected: "あなたが修正済み",
  correct: "修正",
  remove: "削除",
  correctPrompt: "エージェントが覚えている内容を修正",
  removePrompt: "この項目をメモから削除しますか？元のメッセージは残ります。",
  save: "修正を保存",
  saving: "保存中…",
  cancel: "キャンセル",
  result: {
    saved: "修正を保存しました。",
    stale: "メモが変わりました。最新のメモを開いてから修正してください。",
    busy: "エージェントは使用中です。空いてからもう一度試してください。",
    failed: "メモを変更できませんでした。",
    uncertain:
      "変更を確認できませんでした。再試行の前にメモを確認してください。",
  },
  share:
    "招待した人は以前のスケジュール実行の報告を読めるようになります。次の実行は新しい非公開の会話で始まります。",
  ownerModelUnavailable: (model) =>
    `${model} は利用できません。メッセージは送信されていません。`,
});
