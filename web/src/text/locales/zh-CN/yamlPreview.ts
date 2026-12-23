import { locale } from "../../../i18n";
import { yamlPreviewText } from "../../yamlPreview";

export default locale("zh-CN", yamlPreviewText, {
  empty: "空",
  noItems: "没有项目",
  label: "YAML预览",
  jsonLabel: "JSON预览",
  invalidJson: "JSON无效。显示源代码。",
  invalid: (line) =>
    line ? `第${line}行的YAML无效。显示源代码。` : "YAML无效。显示源代码。",
  unsupported: "无法预览此结构。显示源代码。",
});
