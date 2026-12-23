import { locale } from "../../../i18n";
import { replyQuoteText } from "../../replyQuote";

type OfferKind = "view" | "file" | "files";

export default locale("zh-CN", replyQuoteText, {
  reply: (time?: string) => (time ? `回复此消息（${time}）` : "回复此消息"),
  replying: "正在回复智能体的消息",
  repliedTo: "智能体的消息",
  remove: "移除引用",
  jump: (time?: string) =>
    time ? `前往智能体在${time}发送的消息` : "前往智能体的消息",
  missing: "此消息已不在当前的后续对话中。",
  replyOffer: (title: string) => `回复：${title}`,
  replyingOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "正在回复视图"
      : kind === "files"
        ? "正在回复文件包"
        : "正在回复文件",
  repliedToOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "智能体的视图"
      : kind === "files"
        ? "智能体的文件包"
        : "智能体的文件",
  jumpOffer: (title: string) => `前往卡片：${title}`,
});
