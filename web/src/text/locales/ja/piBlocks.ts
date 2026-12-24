import { locale } from "../../../i18n";
import { piBlocksText } from "../../piBlocks";

export default locale("ja", piBlocksText, {
  states: {
    forming: "呼び出しを準備しています…",
    called: "実行待ち",
    running: "実行中",
    succeeded: "完了",
    failed: "失敗",
    cancelled: "中断",
    unknown: "状態不明",
  },
  failed: "エージェントがツールのエラーを報告しました。",
  announcement: (name, state, duration) =>
    `${name}：${state}。所要時間${duration}。`,
});
