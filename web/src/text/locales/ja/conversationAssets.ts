import { locale } from "../../../i18n";
import { conversationAssetsText } from "../../conversationAssets";

export default locale("ja", conversationAssetsText, {
  chip: (views, files) => `ビュー${views}個、ファイル${files}個`,
  title: "この会話のビューとファイル",
  list: "ビューとファイル",
  thisConversation: "この会話",
  earlierConversation: (position) =>
    position === 1 ? "前の会話" : `以前の会話 ${position}`,
  openConversation: "会話を開く",
  locateInOrigin:
    "カードは元の会話にあります。グループのリンクから開いてください。",
  close: "閉じる",
  versions: (n) => `${n}個のバージョン`,
  showVersions: "以前のバージョンを表示",
  hideVersions: "以前のバージョンを隠す",
  version: (n) => `バージョン${n}`,
  locate: "会話内で表示",
  notLoaded:
    "カードは会話の以前の部分にあります。会話を上にスクロールすると読み込まれます。",
  unavailable: "現在、ファイルを取得できません。",
  files: (n) => `${n}個のファイル`,
});
