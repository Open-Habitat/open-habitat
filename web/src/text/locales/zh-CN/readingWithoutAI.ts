import { formatNumber, locale } from "../../../i18n";
import { readingWithoutAIText } from "../../readingWithoutAI";

export default locale("zh-CN", readingWithoutAIText, {
  sharedOne: (owner: string, title: string) => `${owner}与你共享了：${title}`,
  sharedMany: (count: number) => `有${formatNumber(count)}项产出与你共享`,
  offer:
    "无需完成入门设置即可打开与你共享的内容。要与智能体对话，需要先完成设置。",
  openOne: "打开共享的产出",
  openMany: "查看共享内容",
  openPlace: "打开“产出”",
  purpose: "要与智能体对话，需要先完成入门设置。",
  start: "前往入门设置",
});
