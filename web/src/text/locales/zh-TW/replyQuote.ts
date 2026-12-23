import { locale } from "../../../i18n";
import { replyQuoteText } from "../../replyQuote";

type OfferKind = "view" | "file" | "files";

export default locale("zh-TW", replyQuoteText, {
  reply: (time?: string) => (time ? `回覆這則訊息（${time}）` : "回覆這則訊息"),
  replying: "正在回覆代理的訊息",
  repliedTo: "代理的訊息",
  remove: "移除引用",
  jump: (time?: string) =>
    time ? `前往代理在${time}的訊息` : "前往代理的訊息",
  missing: "這則訊息已不在目前的對話分支中。",
  replyOffer: (title: string) => `回覆：${title}`,
  replyingOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "正在回覆檢視畫面"
      : kind === "files"
        ? "正在回覆這組檔案"
        : "正在回覆檔案",
  repliedToOffer: (kind: OfferKind): string =>
    kind === "view"
      ? "代理的檢視畫面"
      : kind === "files"
        ? "代理的一組檔案"
        : "代理的檔案",
  jumpOffer: (title: string) => `前往卡片：${title}`,
});
