import { formatNumber, locale } from "../../../i18n";
import { readingWithoutAIText } from "../../readingWithoutAI";

export default locale("ja", readingWithoutAIText, {
  sharedOne: (owner, title) => `${owner}さんからの共有：${title}`,
  sharedMany: (count) => `${formatNumber(count)}件の成果物が共有されています`,
  offer:
    "共有されたものは、初期設定をしなくても開けます。初期設定が必要なのは、エージェントと会話するときです。",
  openOne: "共有された成果物を開く",
  openMany: "共有されたものを表示",
  openPlace: "「成果物」を開く",
  purpose: "エージェントと会話するには初期設定が必要です。",
  start: "初期設定へ進む",
});
