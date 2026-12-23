import { formatNumber, locale } from "../../../i18n";
import { largeContentText } from "../../largeContent";

const megabytes = (bytes: number) => {
  const n = bytes / 1024 / 1024;
  return formatNumber(n, { maximumFractionDigits: n < 10 ? 1 : 0 });
};

export default locale("zh-TW", largeContentText, {
  size: (bytes) =>
    bytes < 1024 * 1024
      ? `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`
      : `${megabytes(bytes)} MB`,
  notSent: "訊息未傳送",
  overCount: (count) =>
    `共有${count}個附件，而一則訊息最多可包含30個檔案，總計100 MB。草稿和附件已保留：請移除一部分，或分兩則訊息傳送。`,
  overBytes: (count, size) =>
    `${count}個附件總計${size}，而一則訊息最多可包含100 MB。草稿和附件已保留：請移除一部分，或分兩則訊息傳送。`,
  hostTooMany:
    "訊息未傳送：附件超過30個。排隊訊息的附件也計算在內，因為代理會一併接收。草稿和附件已保留：請移除一部分，或稍後傳送。",
  hostTooLarge:
    "訊息未傳送：附件總計超過100 MB。排隊訊息的附件也計算在內，因為代理會一併接收。草稿和附件已保留：請移除一部分，或稍後傳送。",
  hostMissing:
    "訊息未傳送：其中一個附件已不在儲存中。請將其移除，然後重新新增該檔案。",
  hostTooLong:
    "訊息未傳送：與排隊的訊息合在一起過長。請縮短訊息，或等待代理接收佇列中的訊息。",
});
