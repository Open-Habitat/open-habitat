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
  retry: (model) => `返信：${model}を使う`,
  newWorker: (model) => `返信：${model}で新しいワーカーを起動`,
  retryReply: (run, model) =>
    `ワーカー${run}の止まっているタスクにだけ${model}を使ってください。既定は変更しないでください。`,
  newWorkerReply: (run, round, model) =>
    `ヘルパー${run}の止まっているラウンド${round}のタスクを、${model}を使って新しいワーカーに頼んでください。ヘルパーや既定は変更しないでください。`,
  seeRefusal: "理由を会話で確認",
});
