import { locale } from "../../../i18n";
import { replyQuoteText } from "../../replyQuote";

type OfferKind = "view" | "file" | "files";

export default locale("zh-TW", replyQuoteText, {
  reply: (time?: string) => (time ? `回覆此訊息（${time}）` : "回覆此訊息"),
  replying: "正在回覆代理的訊息",
  repliedTo: "代理的訊息",
  remove: "移除引用",
  jump: (time?: string) =>
    time ? `前往代理在${time}傳送的訊息` : "前往代理的訊息",
  missing: "此訊息已不在目前的後續對話中。",
  replyOffer: (title: string) => `回覆：${title}`,
  replyingOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "正在回覆檢視"
      : kind === "files"
        ? "正在回覆檔案包"
        : "正在回覆檔案",
  repliedToOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "代理的檢視"
      : kind === "files"
        ? "代理的檔案包"
        : "代理的檔案",
  jumpOffer: (title: string) => `前往卡片：${title}`,
});
