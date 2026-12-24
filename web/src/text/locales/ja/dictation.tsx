import { locale } from "../../../i18n";
import { dictationText } from "../../dictation";

export default locale("ja", dictationText, {
  or: (first, last) => `${first}または${last}`,
  ceilingTitle: "2時間に達しました · テキストは残っています",
  ceilingText: "マイクはオフです。テキストの続きから音声入力を再開できます。",
  minuteWarning:
    "あと1分で音声入力が終了します。話した内容はすべてメッセージ欄に残ります。",
  secondsWarning: "あと10秒で音声入力が終了します。",
  limitWarning:
    "2時間に達しました。マイクはオフです。テキストはメッセージ欄に残ります。",
  remaining: (time) => `残り${time}`,
  droppedKey: "音声入力が中断しました：Sonioxがキーを受け付けなくなりました",
  droppedLimit: "音声入力が中断しました：Sonioxのキーが使用上限に達しました",
  droppedCredit:
    "音声入力が中断しました：Sonioxアカウントの残高がなくなりました",
  droppedConnection:
    "音声入力が中断しました：Sonioxとの接続が回復しませんでした",
  droppedText: (time) =>
    `${time}までのテキストはメッセージ欄にあります。最後の数語は不正確な場合があります。`,
  keyMissing: "音声入力にはSonioxのキーが必要です",
  micDenied: "ブラウザがマイクの使用を許可しませんでした",
  micDeniedText:
    "アドレスバーの鍵アイコンからマイクを許可して、もう一度お試しください。",
  keyRejected: "Sonioxがキーを受け付けません",
  keyRejectedText:
    "キーが間違っているか、取り消されています。「設定」で新しいキーを保存してください。",
  limitReached: "Sonioxのキーが使用上限に達しています",
  limitReachedText:
    "しばらくしてからもう一度試すか、「設定」で自分のキーを追加してください。",
  outOfCredit: "Sonioxアカウントの残高がありません",
  outOfCreditText:
    "Sonioxコンソールで残高を追加するか、月間予算を引き上げてから、もう一度お試しください。",
  unsupported: "このブラウザでは音声入力を使えません",
  unsupportedText: "別のブラウザをお試しください。",
  unavailable: "Sonioxで音声入力を開始できませんでした。",
  unavailableText:
    "もう一度試しても音声入力が始まらない場合は、Sonioxコンソールでアカウントの残高を確認してください。",
  dictate: "音声入力",
  opening: "マイクを準備しています…",
  openingShort: "準備中…",
  listening: "聞き取り中",
  reconnecting: "再接続しています…",
  reconnectingStream:
    "Sonioxとの音声入力の接続が切れました。Habitatが再接続しています。",
  finishing: "仕上げています…",
  letGo: "離すと終了",
  pause: (time) => `無音 ${time}`,
  stopAt: (time) => `音声入力を終了、${time}`,
  stopTip: (keys) =>
    `音声入力を終了（${keys}）。テキストはメッセージ欄に残ります。Escでキャンセルします。`,
  done: "完了",
  doneKey: "完了",
  dictationAt: (time) => `音声入力、${time}`,
  cancel: "音声入力をキャンセル：メッセージ欄は元の状態に戻ります",
  cancelTip: "音声入力をキャンセル（Esc）：メッセージ欄は元の状態に戻ります",
  finish: "完了：音声入力を終了し、テキストはメッセージ欄に残ります",
  finishTip: (keys) => `完了：テキストはメッセージ欄に残ります（${keys}）`,
  dictation: "音声入力",
  speak: "話すと、ここにテキストが表示されます…",
  endsIn: (time) => `あと${time}で音声入力が終了します`,
  allStays: "話した内容はすべてメッセージ欄に残ります。",
  actions: {
    settings: "設定を開く",
    retry: "再試行",
    resume: "音声入力を続ける",
    console: "Sonioxコンソールを開く",
  },
  closeNotice: "お知らせを閉じる",
});
