import { locale } from "../../../i18n";
import { defaultModelConsequencesText } from "../../defaultModelConsequences";

export default locale("ja", defaultModelConsequencesText, {
  title: (model) => `${model}を既定にした場合`,
  lead: "ワークスペースに独自のモデルがない限り、新しい会話ではこのモデルを使います。",
  schedules: "自分のスケジュール",
  unavailable:
    "スケジュールを確認できませんでした。この既定を引き継ぐスケジュールは、次回の実行がブロックされます。",
  loading: "スケジュールを確認しています…",
  none: "スケジュールはありません。",
  own: (model) => `独自のモデル：${model} · この変更の影響なし`,
  workspace: (model) => `ワークスペースのモデル：${model} · この変更の影響なし`,
  next: (time) =>
    `この既定を引き継ぐ場合、次回（${time}）は実行されずに一時停止します`,
  inherited: "この既定を引き継ぐ場合、適したモデルを選ぶまで実行されません",
  blocked: "適したモデルの選択を待っています",
  already: "すでに一時停止中",
  workers:
    "新しいワーカーとヘルパーのラウンドには、バックグラウンド処理に対応したモデルが必要です。すでに進行中の作業は、元のモデルのまま続きます。",
  helpers:
    "このモデルは、アイコンや要約のバックグラウンドでの作成には使われません。要約用に別に選んだ適切なモデルは、引き続き使えます。",
  open: "スケジュールを開く",
  confirm: "既定にする",
  cancel: "キャンセル",
});
