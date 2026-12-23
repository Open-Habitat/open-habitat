import { formatNumber, locale } from "../../../i18n";
import { largeContentText } from "../../largeContent";

const megabytes = (bytes: number) => {
  const n = bytes / 1024 / 1024;
  return formatNumber(n, { maximumFractionDigits: n < 10 ? 1 : 0 });
};

export default locale("zh-CN", largeContentText, {
  size: (bytes) =>
    bytes < 1024 * 1024
      ? `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`
      : `${megabytes(bytes)} MB`,
  notSent: "消息未发送",
  overCount: (count) =>
    `共有${count}个附件，而一条消息最多可包含30个文件，总计100 MB。草稿和附件已保留：请移除一部分，或分两条消息发送。`,
  overBytes: (count, size) =>
    `${count}个附件总计${size}，而一条消息最多可包含100 MB。草稿和附件已保留：请移除一部分，或分两条消息发送。`,
  hostTooMany:
    "消息未发送：附件超过30个。排队消息的附件也计算在内，因为智能体会一并接收。草稿和附件已保留：请移除一部分，或稍后发送。",
  hostTooLarge:
    "消息未发送：附件总计超过100 MB。排队消息的附件也计算在内，因为智能体会一并接收。草稿和附件已保留：请移除一部分，或稍后发送。",
  hostMissing:
    "消息未发送：其中一个附件已不在存储中。请将其移除，然后重新添加该文件。",
  hostTooLong:
    "消息未发送：与排队的消息合在一起过长。请缩短消息，或等待智能体接收队列中的消息。",
});
