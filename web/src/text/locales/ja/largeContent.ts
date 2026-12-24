import { formatNumber, locale } from "../../../i18n";
import { largeContentText } from "../../largeContent";

const megabytes = (bytes: number) => {
  const n = bytes / 1024 / 1024;
  return formatNumber(n, { maximumFractionDigits: n < 10 ? 1 : 0 });
};

export default locale("ja", largeContentText, {
  size: (bytes) =>
    bytes < 1024 * 1024
      ? `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`
      : `${megabytes(bytes)} MB`,
  notSent: "メッセージは送信していません",
  overCount: (count) =>
    `添付ファイルが${count}個あります。1件のメッセージに添付できるのは30個、合計100 MBまでです。下書きと添付ファイルは残っています。数を減らすか、2件のメッセージに分けて送信してください。`,
  overBytes: (count, size) =>
    `添付ファイル${count}個の合計は${size}です。1件のメッセージに添付できるのは合計100 MBまでです。下書きと添付ファイルは残っています。数を減らすか、2件のメッセージに分けて送信してください。`,
  hostTooMany:
    "メッセージは送信していません。添付ファイルが30個を超えています。エージェントはキューのメッセージもまとめて受け取るため、その添付ファイルも数に入ります。下書きと添付ファイルは残っています。数を減らすか、あとで送信してください。",
  hostTooLarge:
    "メッセージは送信していません。添付ファイルの合計が100 MBを超えています。エージェントはキューのメッセージもまとめて受け取るため、その添付ファイルも合計に入ります。下書きと添付ファイルは残っています。数を減らすか、あとで送信してください。",
  hostMissing:
    "メッセージは送信していません。添付ファイルの1つがもう保存されていません。それを外して、ファイルを添付し直してください。",
  hostTooLong:
    "メッセージは送信していません。キューのメッセージと合わせると長すぎます。短くするか、エージェントがキューを受け取るまで待ってください。",
});
