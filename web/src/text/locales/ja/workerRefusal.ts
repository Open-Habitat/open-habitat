import { locale } from "../../../i18n";
import { workerRefusalText } from "../../workerRefusal";

export default locale("ja", workerRefusalText, {
  create: (title) => `ワーカーが起動しませんでした：${title}`,
  resume: (title, round) =>
    `「${title}」のラウンド${round}が開始されませんでした`,
  chatOnly: (model) =>
    `${model}はチャットのみに対応しています。すでに実行中の作業は、それぞれのモデルのまま続きます。`,
  helperBlocked: (model) =>
    `${model}はチャットのみに対応しています。このヘルパーは、このサブスクリプションでは続けられません。以前の報告は残っています。`,
  other: "別のモデルを選ぶ",
  sendChoice: "選択を送信",
  cancel: "キャンセル",
  launchArgs: (model, key) =>
    `モデルを固定していないPiプロファイルを使い、\`--model-fallback ${model}\` と \`--idempotency-key ${key}\` を指定してください。`,
  selected: (model) => `${model}を選びました。`,
  noModel:
    "ワーカーに使えるモデルがありません。設定でバックグラウンド作業に対応するモデルを接続してください。",
  catalogUnavailable:
    "ワーカーに使えるモデルを確認できませんでした。設定で接続を確認してください。",
  settings: "AI設定",
  retryReply: (run, model) =>
    `ワーカー${run}の止まっているタスクにだけ${model}を使ってください。新しい冪等性キーでTaskfleetの起動をリクエストしてください。古いキーでは前回の拒否が返ります。既定は変更しないでください。`,
  newWorkerReply: (run, round, model) =>
    `ヘルパー${run}の止まっているラウンド${round}のタスクを、${model}を使って新しいワーカーに頼んでください。新しいTaskfleet起動リクエストには新しい冪等性キーを使ってください。ヘルパーや既定は変更しないでください。`,
  seeRefusal: "理由を会話で確認",
});
