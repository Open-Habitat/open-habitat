import { locale } from "../../../i18n";
import { switcherText } from "../../switcher";

export default locale("ja", switcherText, {
  dialog: "会話を検索",
  placeholder: "会話を検索",
  door: "会話を検索",
  recent: "最近開いた会話",
  previous: "直前",
  archived: "アーカイブ済み",
  continueSearch: (q) => `検索を続ける：「${q}」`,
  more: (n) => `ほか${n}件`,
  moreLabel: (n, open) =>
    open ? "ほかの検索結果を隠す" : `ほかの検索結果${n}件を表示`,
  empty: (q) =>
    `名前にもメッセージにも「${q}」は見つかりません。短い言葉か、言葉の先頭部分で検索してみてください。`,
  building: (indexed, total) =>
    `メッセージ検索を準備しています：会話${total}件中${indexed}件を読み込み済み。名前はすべて検索できます。`,
  unavailable:
    "現在、メッセージ検索が応答しません。名前は検索できます。次にキーを押すと、メッセージ検索をもう一度試します。",
  who: { user: "自分", assistant: "エージェント" },
  ago: (days) => (days <= 0 ? "今日" : days === 1 ? "昨日" : `${days}日前`),
  foot: (enter) =>
    `↑↓ 選択 · → ほかの結果 · ← 隠す · ${enter} 該当箇所を開く · Esc 閉じる`,
  jump: (q, who, ago) => `検索結果「${q}」 · ${who}、${ago}`,
  jumpSearching: (q) => `会話をさかのぼって「${q}」を探しています…`,
  jumpMissing: (q) =>
    `会話の中に「${q}」が見つかりませんでした。会話の別の分岐にある可能性があります。`,
  jumpBack: (mod) => `${mod}で検索を続ける`,
  close: "閉じる",
});
