import { locale } from "../../../i18n";
import { replyQuoteText } from "../../replyQuote";

export default locale("ja", replyQuoteText, {
  reply: (time) =>
    time ? `このメッセージに返信（${time}）` : "このメッセージに返信",
  replying: "エージェントのメッセージに返信",
  repliedTo: "エージェントのメッセージ",
  remove: "引用を外す",
  jump: (time) =>
    time
      ? `エージェントのメッセージ（${time}）に移動`
      : "エージェントのメッセージに移動",
  missing: "このメッセージは、現在の会話の続きにはもうありません。",
  replyOffer: (title) => `返信：${title}`,
  replyingOffer: (kind) =>
    kind === "view"
      ? "ビューに返信"
      : kind === "files"
        ? "ファイルのまとまりに返信"
        : "ファイルに返信",
  repliedToOffer: (kind) =>
    kind === "view"
      ? "エージェントのビュー"
      : kind === "files"
        ? "エージェントのファイルのまとまり"
        : "エージェントのファイル",
  jumpOffer: (title) => `カードに移動：${title}`,
});
