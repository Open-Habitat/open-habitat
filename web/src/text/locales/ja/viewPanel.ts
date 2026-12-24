import { locale } from "../../../i18n";
import { viewPanelText } from "../../viewPanel";

export default locale("ja", viewPanelText, {
  frame: (title) => `エージェントのビュー：${title}`,
  restoreSplit: "並べて表示に戻す",
  restoreSplitHint: "会話をビューの横に戻します",
  expand: "ビューをウィンドウ全体に表示",
  close: "ビューを閉じる",
  panel: (title) => `ビュー：${title}`,
  failed:
    "ビューを開けませんでした。削除されたか、接続が切れた可能性があります。",
  opening: "ビューを開いています…",
  navigationBlocked: "ビューが別のページを開こうとしました",
  embedBlocked: "ビューが、表示できないページを埋め込もうとしました",
  reopen: "ビューを開き直す",
  showConversation: "会話を表示",
  showConversationState: (label) => `会話を表示：${label}`,
  newReply: "新しい返信",
  showConversationHint: "会話をビューの横に表示します",
  conversation: "会話",
  backTo: (title) => `戻る：${title}`,
  editor: "エディター",
  browser: "ブラウザ",
  width: "パネルの幅",
  pixels: (n) => `${n}ピクセル`,
  dragHint:
    "ドラッグで幅を変更できます。矢印キーで調整、ダブルクリックで元の幅に戻ります。",
});
