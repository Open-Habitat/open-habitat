import { locale } from "../../../i18n";
import { workingProgressText } from "../../workingProgress";

export default locale("ja", workingProgressText, {
  usingTool: (tool) => `ツール${tool}を使用中`,
  usingAnyTool: "ツールを使用中",
  toolResult: "ツールの結果が届きました",
  preparingNext: "次のステップを準備しています",
  starting: "作業を始めています",
  waitingNext: "エージェントの次のステップを待っています",
  stopping: "停止するのを待っています",
  uncertain:
    "エージェントの作業が中断されたか、接続が切れました。履歴は読めますが、作業が終わったかどうかは確認できません。",
  progress: "エージェントの作業の進行状況",
});
