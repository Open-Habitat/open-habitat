import { locale } from "../../../i18n";
import { attachmentsText } from "../../attachments";

export default locale("ja", attachmentsText, {
  empty: (name) => `「${name}」は空のため、添付されませんでした。`,
  overLimit: (name, size) =>
    `「${name}」のサイズは${size}です。添付できるのは1個20 MBまでのため、添付されませんでした。`,
  quota:
    "添付ファイルは保存されませんでした。自分の添付ファイル用の容量1 GBがいっぱいです。不要になった古い添付ファイルの削除をエージェントに頼んでください。",
  refused:
    "添付ファイルは保存されませんでした。サイズと空き容量を確認してください。",
  uncertain:
    "添付ファイルを保存できたか確認できませんでした。確認するまで、メッセージを送信しないでください。",
  badReply: "添付ファイルに対するサーバーの応答が正しくありません。",
  unnamed: "添付ファイル",
  invalid: "添付ファイルが正しくありません。",
  unread: "添付ファイルを読み込めませんでした。",
  tooLarge: "添付ファイルが大きすぎます。",
});
