import { formatNumber, locale } from "../../../i18n";
import { attachmentRefusalText } from "../../attachmentRefusal";

export default locale("ja", attachmentRefusalText, {
  size: (bytes) =>
    `${formatNumber(Math.ceil(bytes / 104857.6) / 10, { maximumFractionDigits: 1 })} MB`,
  title: {
    large: (name) => `「${name}」は大きすぎます`,
    imageLarge: (name) => `「${name}」は大きすぎます`,
    imageType: (name) => `「${name}」は添付されませんでした`,
    imageCount: (name) => `「${name}」はメッセージに入りませんでした`,
    empty: (name) => `「${name}」は空です`,
    count: (name) => `「${name}」はメッセージに入りませんでした`,
    total: (name) => `「${name}」はメッセージに入りませんでした`,
    quota: (name) => `「${name}」は添付されませんでした`,
    disk: (name) => `「${name}」は添付されませんでした`,
    failed: (name) => `「${name}」は保存されませんでした`,
  },
  many: (n) => `${formatNumber(n)}個のファイルは添付されませんでした`,
  why: {
    large: (size) =>
      `ファイルのサイズは${size}です。添付できるのは1個20 MBまでです。`,
    imageLarge: "画像は2 MBまでです。",
    imageType: "使えるのはPNG、JPEG、GIF、WebPの画像だけです。",
    imageCount: "1件のメッセージに添付できる画像は1枚です。",
    empty: "ファイルに内容がありません。",
    count: "1件のメッセージに添付できるファイルは30個までです。",
    total: (used) =>
      `1件のメッセージの添付ファイルは合計100 MBまでで、すでに${used}あります。`,
    quota: "自分の添付ファイル用の容量1 GBがいっぱいです。",
    disk: "サーバーのディスクがいっぱいです。",
    failed: "保存が中断しました。",
  },
  todo: {
    large: "ファイルを小さくするか、圧縮または分割してください。",
    imageLarge: "画像を小さくするか、圧縮してください。",
    imageType: "画像を選んでください。",
    imageCount:
      "このメッセージを送信してから、次の画像を新しいメッセージに添付してください。",
    empty: "正しいファイルを選んだか確認してください。",
    count:
      "このメッセージを送信してから、残りを次のメッセージに添付してください。",
    total:
      "このメッセージを送信してから、残りを次のメッセージに添付してください。",
    quota: "不要になった古い添付ファイルの削除をエージェントに頼んでください。",
    disk: "サーバーの管理者に連絡してください。",
    failed: "もう一度お試しください。",
  },
  short: {
    large: "20 MB超",
    imageLarge: "2 MB超",
    imageType: "対応していない画像",
    imageCount: "画像は1枚まで",
    empty: "空",
    count: "30個超",
    total: "合計100 MB超",
    quota: "添付用の容量がいっぱい",
    disk: "ディスクがいっぱい",
    failed: "保存されませんでした",
  },
  progress: (sent: string, total: string, waiting: number) =>
    `${sent} / ${total}を送信済み。${formatNumber(waiting)}個のファイルが待機中です。メッセージは送信していません。`,
  retry: "再試行",
  dismiss: "閉じる",
});
