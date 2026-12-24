import { formatNumber, locale } from "../../../i18n";
import { readingWithoutAIText } from "../../readingWithoutAI";

export default locale("zh-TW", readingWithoutAIText, {
  sharedOne: (owner: string, title: string) => `${owner}與你共用了：${title}`,
  sharedMany: (count: number) => `有${formatNumber(count)}項產出與你共用`,
  offer:
    "不必完成初始設定，就能開啟與你共用的內容。要與代理對話，需要先完成設定。",
  openOne: "開啟共用的產出",
  openMany: "查看共用內容",
  openPlace: "開啟「產出」",
  purpose: "要與代理對話，需要先完成初始設定。",
  start: "前往初始設定",
});
