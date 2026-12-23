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
    `共有${count}個附件，但一則訊息最多只能有30個檔案，總計100 MB。草稿和附件都還在：請移除一些，或分成兩則訊息傳送。`,
  overBytes: (count, size) =>
    `${count}個附件共${size}，但一則訊息最多只能有100 MB。草稿和附件都還在：請移除一些，或分成兩則訊息傳送。`,
  hostTooMany:
    "訊息未傳送：附件超過30個。排隊中訊息的附件也會計入，因為代理會一併收到。草稿和附件都還在：請移除一些，或稍後再傳送。",
  hostTooLarge:
    "訊息未傳送：附件總計超過100 MB。排隊中訊息的附件也會計入，因為代理會一併收到。草稿和附件都還在：請移除一些，或稍後再傳送。",
  hostMissing: "訊息未傳送：有一個附件已不在伺服器上。請移除後重新加入該檔案。",
  hostTooLong:
    "訊息未傳送：加上排隊中的訊息後太長。請縮短訊息，或等代理收下佇列中的訊息。",
});
