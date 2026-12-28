import { locale } from "../../../i18n";
import { newConversationStartText } from "../../newConversationStart";

export default locale("ja", newConversationStartText, {
  unreadable: "スタートページを読み込めませんでした。",
  retry: "再試行",
  folded: "スタートページ",
  close: "閉じる",
  starts: (n) => (n === 1 ? "1通りの始め方" : `${n}通りの始め方`),
  goalHint: "目標を選ぶと、依頼文がメッセージ欄に入り、送信前に編集できます。",
  addGroup: "下書きに追加",
  addTitle: "メッセージの末尾に追加しますか？",
  add: "末尾に追加",
  cancel: "キャンセル",
});
