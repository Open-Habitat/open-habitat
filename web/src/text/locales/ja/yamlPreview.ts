import { locale } from "../../../i18n";
import { yamlPreviewText } from "../../yamlPreview";

export default locale("ja", yamlPreviewText, {
  empty: "空",
  noItems: "項目なし",
  label: "YAMLのプレビュー",
  jsonLabel: "JSONのプレビュー",
  invalidJson: "JSONが正しくありません。ソースを表示しています。",
  invalid: (line) =>
    line
      ? `YAMLの${line}行目が正しくありません。ソースを表示しています。`
      : "YAMLが正しくありません。ソースを表示しています。",
  unsupported: "この構造はプレビューできません。ソースを表示しています。",
});
