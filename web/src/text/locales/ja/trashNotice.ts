import { locale } from "../../../i18n";
import { trashNoticeText } from "../../trashNotice";

export default locale("ja", trashNoticeText, {
  kept: {
    changed_after_check: "確認のあとに変更されたため、ゴミ箱に残っています。",
    process_inside: "プロセスが使っていたため、ゴミ箱に残っています。",
    fetch_failed:
      "リモートをフェッチできませんでした。ワークスペースはゴミ箱に残っています。",
  },
  deleted: "完全に削除しました",
  cloneBack: (remote) => `${remote}をクローンすると、元に戻せます。`,
  partial: "一部がゴミ箱に残っています。ゴミ箱でもう一度削除してください。",
  replaced: (entry) =>
    `別のディレクトリ（${entry}）がゴミ箱に移動しました。ゴミ箱から復元してください。`,
  replacedUnrecorded: (entry) =>
    `別のディレクトリ（${entry}）がゴミ箱に移動しました。ストレージがいっぱいだったため、ここからは復元できません。`,
  stillInside: (process) =>
    `${process}が、まだこのディレクトリの中で動作しています。`,
  unrecorded:
    "ストレージがいっぱいだったため、ゴミ箱に移動を記録できませんでした。ここからは復元できません。ゴミ箱から削除すると、空き容量が増えます。",
  trashed: "ゴミ箱に移動しました",
  notDeleted: "完全には削除できませんでした：",
});
