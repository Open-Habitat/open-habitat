import { locale } from "../../../i18n";
import { yamlPreviewText } from "../../yamlPreview";

export default locale("zh-TW", yamlPreviewText, {
  empty: "空",
  noItems: "沒有專案",
  label: "YAML預覽",
  jsonLabel: "JSON預覽",
  invalidJson: "JSON無效。顯示原始碼。",
  invalid: (line) =>
    line ? `第${line}行的YAML無效。顯示原始碼。` : "YAML無效。顯示原始碼。",
  unsupported: "無法預覽此結構。顯示原始碼。",
});
