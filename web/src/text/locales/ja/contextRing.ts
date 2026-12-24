import { locale } from "../../../i18n";
import { contextRingText } from "../../contextRing";

export default locale("ja", contextRingText, {
  percent: (p) => `${p}%`,
  compacting:
    "Piが古い履歴を要約して圧縮しています。圧縮が終わると会話が続きます。",
  edited:
    "Piが会話のコンテキストを編集しました。新しい数値は、Piの次の返信で分かります。",
  after: "履歴を圧縮しました。新しい数値は、Piの次の返信で分かります。",
  noWindow: (tokens) =>
    `${tokens}トークンを使用中です。モデルのコンテキストの大きさが不明なため、割合を計算できません。`,
  compactsAt: (percent) =>
    `使用率が約${percent}になると、Piが古い履歴を圧縮します。`,
  autoOff: "自動圧縮はオフです。",
  usage: (percent, tokens, window) =>
    `コンテキスト ${percent}：${tokens} / ${window}トークン。`,
  compactingValue: "圧縮中",
  back: "会話に戻ります。",
  open: "コンテキストの内訳を開きます。",
});
