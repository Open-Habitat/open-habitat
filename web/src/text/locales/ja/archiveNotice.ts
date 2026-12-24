import { locale } from "../../../i18n";
import { archiveNoticeText } from "../../archiveNotice";

export default locale("ja", archiveNoticeText, {
  archived: "アーカイブしました",
  restore: "復元",
  hideOthers: "ほかのお知らせを隠す",
  showOthers: (n) => `ほかのお知らせを表示（${n}件）`,
  hide: "隠す",
  close: "お知らせを閉じる",
  helpersWorking: (names) =>
    `まだ進行中のラウンドがあります（${names}）。その報告が届いても、アーカイブした会話は再開しません。`,
  helpersWent: (names) => `ヘルパー（${names}）も一緒にアーカイブしました`,
  readingHelpers: "ヘルパーを確認しています…",
  helpersUnread: "ヘルパーの状態を読み取れませんでした",
  helpersPartial: "一部のヘルパーの状態を読み取れませんでした",
  checking: "応答の前に接続が切れました。確認しています…",
  restoredElsewhere: "別のタブで復元されました",
});
