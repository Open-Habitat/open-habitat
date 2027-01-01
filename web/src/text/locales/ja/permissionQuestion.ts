import { locale } from "../../../i18n";
import { permissionQuestionText } from "../../permissionQuestion";

export default locale("ja", permissionQuestionText, {
  asks: "エージェントが許可を求めています",
  onAccount: (provider, address) => `${provider}アカウント：${address}`,
  allow: "許可",
  deny: "許可しない",
  stop: "エージェントを停止",
  technical: "呼び出しの詳細",
  preview: "確認するテキスト",
  scrollPreview: "続きを読むには、テキストの枠内をスクロールしてください。",
  warnings: {
    format:
      "メッセージの元のテキストです。受信者には書式、リンク、画像が異なる形で表示されることがあります。",
    mentions:
      "メンションが含まれています。このプレビューでは誰に通知されるかは分かりません。",
    attachments:
      "添付ファイルや埋め込まれたコンテンツはここには表示されません。",
    omitted: "一部の内容や詳細はここには表示されません。",
    original: "元の内容や添付ファイルはここには表示されません。",
    draft: "最後に読み取った下書きです。送信前に変更されることがあります。",
    shorter: "テキストが長すぎるため、末尾は表示されません。",
    characters: "見えない文字や読む順序に影響する文字に印を付けています。",
    summary: "タイトル、アカウント情報、または操作の説明を短くしています。",
  },
  waiting: "エージェントが許可を待っています",
  headerWaiting: "許可待ち",
  allowed: "許可しました",
  denied: "許可しませんでした",
  unavailable: "この画面からは回答できません。",
});
