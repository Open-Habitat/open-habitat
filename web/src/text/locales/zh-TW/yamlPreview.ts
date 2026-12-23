import { locale } from "../../../i18n";
import { yamlPreviewText } from "../../yamlPreview";

export default locale("zh-TW", yamlPreviewText, {
  empty: "空白",
  noItems: "沒有項目",
  label: "YAML預覽",
  jsonLabel: "JSON預覽",
  invalidJson: "JSON無效。改為顯示原始碼。",
  invalid: (line) =>
    line
      ? `第${line}行的YAML無效。改為顯示原始碼。`
      : "YAML無效。改為顯示原始碼。",
  unsupported: "無法預覽這個結構。改為顯示原始碼。",
});
