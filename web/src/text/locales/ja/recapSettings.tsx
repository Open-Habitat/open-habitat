import { locale } from "../../../i18n";
import { recapSettingsText } from "../../recapSettings";

export default locale("ja", recapSettingsText, {
  automatic: "自動要約",
  on: "オン",
  levels: {
    short: "短い",
    standard: "標準",
    thorough: "詳しい",
    custom: "カスタム",
    off: "オフ",
  },
  levelNotes: {
    short: "最近のメッセージを数文でまとめます。",
    standard: "現在の要約です。",
    thorough: "より多くの履歴を読む、長めの要約です。",
    custom:
      "数値を自分で決めます。数値を変えると、用意された範囲から外れます。",
    off: "自動要約はオフです。ホームに表示される会話の説明は要約から作られるため、更新されなくなります。すでにある要約は、そのカードから引き続き更新できます。",
  },
  rows: {
    messages: {
      label: "読むメッセージ",
      note: "自分の最近のメッセージとエージェントの返信。ツールの出力は読みません。",
      unit: "件",
    },
    history_tokens: {
      label: "読む履歴の上限",
      note: "上限に達すると、古いメッセージから除外します。",
      unit: "トークン",
    },
    message_tokens: {
      label: "メッセージ1件あたりの上限",
      note: "長いメッセージは先頭部分だけを読みます。",
      unit: "トークン",
    },
    first_after_turns: {
      label: "最初の要約の時期",
      note: "会話の質問と回答がこの回数に達してから作成します。自分で頼んだ要約はすぐに作成します。",
      unit: "ターン",
    },
    words: {
      label: "要約の長さ",
      note: "行ったことを1文または数文でまとめます。",
      unit: "語",
    },
    next_words: {
      label: "「次」の行",
      note: "次のステップまたは妨げになっていることを1つ。",
      unit: "語",
    },
    response_tokens: {
      label: "応答の上限",
      note: "モデルの応答はここで打ち切られます。",
      unit: "トークン",
    },
  },
  sample:
    "影の長さの計算が夏時間と冬時間に対応しました。太陽の高度を現地時刻からUTCを経て求めるため、タイムゾーンが変わっても影が1時間分ずれることはなくなりました。18件のテストはすべて成功し、READMEにはヘルシンキの冬至の例を追加しました。計算の精度は3つの緯度でも確認し、結果は表の値と1%未満の差で一致しました。変更履歴を更新してバージョンを上げたら、次はリリースです。",
  sampleNext:
    "バージョン1.4をリリースし、変更履歴を更新して、夏時間の扱いの変更と新しい例をユーザーに知らせます。",
  intro:
    "会話に戻ったときに、どこまで進んでいるかを短くまとめます。会話の履歴には保存されますが、エージェントの記憶には入りません。",
  preview: "プレビュー",
  delay: "要約までの時間",
  delayDesc:
    "会話に動きがないままこの時間が過ぎると、会話の上に要約カードが自動で表示されます。",
  scope: "範囲",
  level: "要約の範囲",
  reads: "読む量",
  readsMessages: (n) => <>最近のメッセージ{n}件</>,
  readsTokens: (history, message) => (
    <>
      約{history}トークン、1件あたり最大{message}トークン
    </>
  ),
  readsAfter: (turns) => <>早くても{turns}ターン目のあと</>,
  turn: (n) => `${n}`,
  writes: "書く量",
  writesWords: (n) => <>要約は最大{n}語</>,
  writesNext: (n) => <>「次」の行は最大{n}語</>,
  writesTokens: (n) => <>応答は最大{n}トークン</>,
  failed: "変更は保存されませんでした。もう一度お試しください。",
  saving: "保存しています…",
  loading: "設定を読み込んでいます…",
  readFailed:
    "要約の設定を読み取れませんでした。ページを再読み込みしてください。",
  model: "モデル",
  modelDesc: "FableとOpusはバックグラウンド処理には使いません。",
  conversationModel: "会話のモデル",
  less: (label) => `${label}を減らす`,
  more: (label) => `${label}を増やす`,
  responseTooLow: (floor) =>
    `この上限では要約が途中で切れることがあります。${floor}トークン以上にしてください。`,
});
