import { locale } from "../../../i18n";
import { workspaceIconWriteText } from "../../workspaceIconWrite";

export default locale("ja", workspaceIconWriteText, {
  refusals: {
    icon_invalid:
      "アイコンを保存しませんでした。この値はアイコンとして使えません。",
    icon_config_unsupported:
      "アイコンを保存しませんでした。.open-habitat.yamlの形式が、このページで行ごとに編集できるものではありません。iconの行を自分で編集してください。",
    workspace_busy:
      "アイコンを保存しませんでした。ワークスペースで別の変更が進行中です。少し待ってから、もう一度お試しください。",
    workspace_changed:
      "アイコンを保存しませんでした。ワークスペースが変更されています。ページを再読み込みして、もう一度お試しください。",
  },
  commitNotes: {
    uncommitted:
      "アイコンは保存しましたが、変更はコミットしていません。エージェントにコミットを頼めます。",
    commit_failed:
      "アイコンは.open-habitat.yamlに保存しましたが、Gitがコミットを受け付けませんでした。ファイルは未コミットのままです。",
  },
  refused: "アイコンを保存しませんでした。",
  uncertain:
    "アイコンを保存できたか確認できませんでした。ページが状態を読み込み直します。",
});
