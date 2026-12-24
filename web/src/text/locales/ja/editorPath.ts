import { locale } from "../../../i18n";
import { editorPathText } from "../../editorPath";

export default locale("ja", editorPathText, {
  root: "ファイル",
  path: "パス",
  lastOpened: "Habitatで最後に開いたファイルのパス",
  lastOpenedHint: (path) => `Habitatで最後に開いたファイル：${path}`,
  browse: (folder) => `フォルダを表示：${folder}`,
  up: "上のフォルダへ",
  loading: "フォルダを開いています…",
  failed:
    "フォルダを読み込めませんでした。フォルダが存在し、読み取り権限があることを確認してください。",
  retry: "再試行",
  truncated: "項目が多いため、一部は表示されていません。",
  unavailable: "この項目は開けません。",
  linkUnavailable: {
    outside_workspace:
      "リンク先がワークスペースの外か、別のボリュームにあります。",
    broken_link: "リンク先が見つかりません。",
    symlink_loop: "リンクが循環しているか、たどる数が多すぎます。",
    file_unavailable: "リンク先を開けません。",
  },
  newFile: "このフォルダに新しいファイルを作成",
  filename: "ファイル名",
  create: "作成して開く",
  cancel: "キャンセル",
  invalid:
    "フォルダのパスを含めず、前後に空白のないファイル名を入力してください。",
  nameInUse: "このフォルダには、同じ名前の項目がすでにあります。",
  cannotCreate: "ファイルを作成できませんでした。",
  unknown:
    "作成できたか確認できませんでした。もう一度試す前に、フォルダの中を確認してください。",
});
