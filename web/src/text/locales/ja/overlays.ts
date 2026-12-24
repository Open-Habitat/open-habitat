import { locale } from "../../../i18n";
import { overlaysText } from "../../overlays";

export default locale("ja", overlaysText, {
  close: "閉じる",
  cancel: "キャンセル",
  menuEnd: (label) => `${label}：後半`,
  slow: "サーバーの確認に時間がかかっています…",
  uncertain: "応答が途中で失われました。変更が保存されたか確認しています。",
  nameNotSaved:
    "名前を保存できませんでした。もう一度試すか、Escを押してください。",
  nameEscape: "Escで前の名前に戻します。",
});
