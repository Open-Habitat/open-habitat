import { locale } from "../../../i18n";
import { fileToolCardText } from "../../fileToolCard";

export default locale("zh-CN", fileToolCardText, {
  change: (n) => `⋯ 更改${n}`,
  failed: "工具运行失败。",
  copyContent: "复制内容",
  removed: "已删除：",
  added: "已添加：",
  copyNewText: "复制新文本",
  copyNewTexts: "复制所有新文本",
  copyDiff: "复制差异",
  lines: (n) => `${n}行`,
  newFile: (n) => `新文件 · ${n}行`,
});
