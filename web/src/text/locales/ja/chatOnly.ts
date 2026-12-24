import { locale } from "../../../i18n";
import { chatOnlyText } from "../../chatOnly";

export default locale("ja", chatOnlyText, {
  mark: "チャットのみ",
  showLimit: (plan) => `制限を表示：${plan}`,
  limit:
    "スケジュール実行、ワーカー、自動で作られるアイコンと要約には使えません。",
  uses: "このプランで使えるもの",
  chat: "自分でメッセージを書く会話",
  schedules: "スケジュール実行には使えません（「今すぐ実行」も含む）",
  workers: "ワーカーと、ヘルパーの自動ラウンドには使えません",
  helpers: "自動で作られるアイコンと要約には使えません",
  next: (model) =>
    `この会話の次のメッセージには${model}が返信します。既定のモデル、スケジュール、実行中の作業は変わりません。`,
  modelWithMark: (label) => `${label} · チャットのみ`,
});
